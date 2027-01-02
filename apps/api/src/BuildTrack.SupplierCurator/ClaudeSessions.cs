using System.Text.Json;
using Anthropic;
using Anthropic.Models.Beta.Sessions;
using Anthropic.Models.Beta.Sessions.Events;

namespace BuildTrack.SupplierCurator;

public record ToolCall(string Id, string Name, JsonElement Input, bool NeedsConfirmation);

public record SessionState(
    bool Finished, string? StopReason, string? Error, int CostCents,
    IReadOnlyList<ToolCall> Calls, IReadOnlyList<string> BuiltInConfirmations);

public interface IAgentSessions
{
    Task<string> StartAsync(Guid batchId, string instruction, int budgetCents, CancellationToken ct);
    Task<SessionState> ReadAsync(string sessionId, CancellationToken ct);
    Task ConfirmAsync(string sessionId, string toolUseId, bool allow, CancellationToken ct);
    Task ReplyAsync(string sessionId, string toolUseId, ToolResult result, CancellationToken ct);
}

/// <summary>Sessões do Claude Managed Agents com agente, environment e chave exclusivos.</summary>
public class ClaudeSessions(CuratorOptions options, HttpClient http) : IAgentSessions
{
    private AnthropicClient? _client;

    private AnthropicClient Client => _client ??= new AnthropicClient
    {
        // Somente a chave deste agente; nunca a credencial de ambiente usada pelos demais.
        ApiKey = options.ApiKey.Length > 0 ? options.ApiKey
            : throw new InvalidOperationException("Defina CURADOR_FORNECEDORES_API_KEY."),
        HttpClient = http,
        MaxRetries = 1
    };

    public async Task<string> StartAsync(Guid batchId, string instruction, int budgetCents, CancellationToken ct)
    {
        var session = await Client.Beta.Sessions.Create(new SessionCreateParams
        {
            Agent = new BetaManagedAgentsAgentWithOverridesParams
            {
                ID = options.AgentId,
                Type = JsonSerializer.SerializeToElement("agent_with_overrides"),
                Model = new Anthropic.Models.Beta.Agents.BetaManagedAgentsModelConfigParams { ID = CuratorOptions.Model }
            },
            EnvironmentID = options.EnvironmentId,
            Title = "Curadoria de fornecedores",
            Metadata = new Dictionary<string, string> { ["agente"] = CuratorOptions.Agent, ["lote"] = batchId.ToString() },
            Budget = new() { MaxListCost = new() { Amount = budgetCents.ToString(), Currency = Anthropic.Models.Beta.BetaCurrency.Usd } },
            InitialEvents =
            [
                new BetaManagedAgentsUserMessageEventParams
                {
                    Content = [new BetaManagedAgentsTextBlock { Text = instruction }]
                }
            ]
        }, ct);
        return session.ID;
    }

    public async Task<SessionState> ReadAsync(string sessionId, CancellationToken ct)
    {
        var session = await Client.Beta.Sessions.Retrieve(sessionId, cancellationToken: ct);
        if (session.Agent.ID != options.AgentId)
            throw new InvalidOperationException("A sessão pertence a outro agente.");
        var cost = int.TryParse(session.Usage.ListCost?.Amount, out var cents) ? cents : 0;

        var events = new List<IReadOnlyDictionary<string, JsonElement>>();
        var page = await Client.Beta.Sessions.Events.List(sessionId, new EventListParams { Limit = 100 }, ct);
        await foreach (var item in page.Paginate(ct))
            events.Add(item.Json.EnumerateObject().ToDictionary(p => p.Name, p => p.Value.Clone()));
        return Interpret(events, cost);
    }

    /// <summary>Traduz o histórico de eventos no estado atual da sessão.</summary>
    public static SessionState Interpret(IEnumerable<IReadOnlyDictionary<string, JsonElement>> events, int cost)
    {
        var custom = new Dictionary<string, ToolCall>();
        var builtIn = new HashSet<string>();
        List<string> waiting = [];
        string? state = null, stopReason = null, error = null;

        foreach (var item in events)
        {
            var permission = item.TryGetValue("evaluated_permission", out var p) && p.ValueKind == JsonValueKind.String
                ? p.GetString() : null;
            switch (item["type"].GetString())
            {
                case "agent.custom_tool_use" when permission != "deny":
                    var id = item["id"].GetString()!;
                    custom[id] = new ToolCall(id, item["name"].GetString()!, item["input"], permission == "ask");
                    break;
                case "agent.tool_use" or "agent.mcp_tool_use" when permission == "ask":
                    builtIn.Add(item["id"].GetString()!);
                    break;
                case "user.tool_confirmation":
                    var confirmed = item["tool_use_id"].GetString()!;
                    builtIn.Remove(confirmed);
                    if (custom.TryGetValue(confirmed, out var call)) custom[confirmed] = call with { NeedsConfirmation = false };
                    break;
                case "session.status_running" or "session.status_rescheduled":
                    state = "running";
                    break;
                case "session.status_idle":
                    state = "idle";
                    var reason = item["stop_reason"];
                    stopReason = reason.GetProperty("type").GetString();
                    waiting = reason.TryGetProperty("event_ids", out var ids)
                        ? ids.EnumerateArray().Select(v => v.GetString()!).ToList() : [];
                    break;
                case "session.status_terminated":
                    state = "terminated";
                    break;
                case "session.error":
                    error = item.TryGetValue("error", out var detail) && detail.TryGetProperty("message", out var message)
                        ? message.GetString() : "Erro na sessão.";
                    break;
            }
        }

        var blocked = state == "idle" && stopReason == "requires_action";
        var finished = state == "terminated" || state == "idle" && !blocked;
        return new SessionState(
            finished, state == "terminated" ? "terminated" : stopReason, error, cost,
            blocked ? waiting.Where(custom.ContainsKey).Select(id => custom[id]).ToList() : [],
            blocked ? waiting.Where(builtIn.Contains).ToList() : []);
    }

    public Task ConfirmAsync(string sessionId, string toolUseId, bool allow, CancellationToken ct) =>
        Client.Beta.Sessions.Events.Send(sessionId, new EventSendParams
        {
            Events =
            [
                new BetaManagedAgentsUserToolConfirmationEventParams
                {
                    ToolUseID = toolUseId,
                    Result = allow ? "allow" : "deny",
                    DenyMessage = allow ? null : "Chamada não autorizada pelo backend."
                }
            ]
        }, ct);

    public Task ReplyAsync(string sessionId, string toolUseId, ToolResult result, CancellationToken ct) =>
        Client.Beta.Sessions.Events.Send(sessionId, new EventSendParams
        {
            Events =
            [
                new BetaManagedAgentsUserCustomToolResultEventParams
                {
                    CustomToolUseID = toolUseId,
                    IsError = result.IsError,
                    Content = [new BetaManagedAgentsTextBlock { Text = result.Content }]
                }
            ]
        }, ct);
}
