using System.Text.Json;
using Anthropic;
using Anthropic.Models.Beta.Sessions;
using Anthropic.Models.Beta.Sessions.Events;
using BuildTrack.Infrastructure.Services.Llm;
using Microsoft.Extensions.Configuration;

namespace BuildTrack.Infrastructure.Services.Catalog;

public record CuratorToolCall(string Id, string Name, JsonElement Input);
public record CuratorToolResult(string Id, string Content, bool IsError);
public record CuratorTurn(bool Finished, string? Error, string? Answer, IReadOnlyList<CuratorToolCall> Calls);

public interface ICuratorSession
{
    void EnsureConfigured();
    Task<string> StartAsync(string instruction, CancellationToken ct);
    Task<CuratorTurn> ReadAsync(string sessionId, CancellationToken ct);
    Task SendAsync(string sessionId, IReadOnlyList<CuratorToolResult> results, CancellationToken ct);
}

/// <summary>Configuração própria do curador; não compartilha agente nem ambiente com o extrator.</summary>
public class CatalogCuratorOptions
{
    public string AgentId { get; set; } = "";
    public string EnvironmentId { get; set; } = "";
    public string? ApiKey { get; set; }
}

public class ClaudeCuratorSession : ICuratorSession
{
    private readonly HttpClient _httpClient;
    private readonly ClaudeOptions _claude = new();
    private readonly CatalogCuratorOptions _options = new();
    private readonly string? _apiKey;
    private AnthropicClient? _client;

    public ClaudeCuratorSession(HttpClient httpClient, IConfiguration configuration)
    {
        _httpClient = httpClient;
        configuration.GetSection("Claude").Bind(_claude);
        configuration.GetSection("Claude:CatalogCurator").Bind(_options);
        _apiKey = string.IsNullOrWhiteSpace(_options.ApiKey) ? configuration["ANTHROPIC_API_KEY"] : _options.ApiKey;
    }

    private AnthropicClient Client => _client ??= ClaudeClient.Create(
        _apiKey, _httpClient, _claude, () => ClaudeClient.HasAmbientCredential(_httpClient));

    public void EnsureConfigured()
    {
        if (string.IsNullOrWhiteSpace(_options.AgentId) || string.IsNullOrWhiteSpace(_options.EnvironmentId))
            throw new NotSupportedException("Configure Claude:CatalogCurator:AgentId e EnvironmentId.");
    }

    public async Task<string> StartAsync(string instruction, CancellationToken ct)
    {
        var session = await Client.Beta.Sessions.Create(new SessionCreateParams
        {
            // O modelo do agente publicado é substituído: o sistema só usa Haiku.
            Agent = new BetaManagedAgentsAgentWithOverridesParams
            {
                ID = _options.AgentId,
                Type = System.Text.Json.JsonSerializer.SerializeToElement("agent_with_overrides"),
                Model = new Anthropic.Models.Beta.Agents.BetaManagedAgentsModelConfigParams { ID = ClaudeOptions.RequiredModel }
            },
            EnvironmentID = _options.EnvironmentId,
            Title = "Curadoria do catálogo",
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

    public async Task<CuratorTurn> ReadAsync(string sessionId, CancellationToken ct)
    {
        var calls = new Dictionary<string, CuratorToolCall>();
        List<string> waiting = [];
        string? state = null, stopReason = null, answer = null, error = null;
        var page = await Client.Beta.Sessions.Events.List(sessionId, new EventListParams { Limit = 100 }, ct);
        await foreach (var item in page.Paginate(ct))
        {
            var json = item.Json;
            switch (json.GetProperty("type").GetString())
            {
                case "agent.custom_tool_use":
                    var id = json.GetProperty("id").GetString()!;
                    calls[id] = new CuratorToolCall(id, json.GetProperty("name").GetString()!, json.GetProperty("input").Clone());
                    break;
                case "agent.message":
                    answer = string.Concat(json.GetProperty("content").EnumerateArray()
                        .Where(block => block.GetProperty("type").GetString() == "text")
                        .Select(block => block.GetProperty("text").GetString()));
                    break;
                case "session.status_running":
                case "session.status_rescheduled":
                    state = "running";
                    break;
                case "session.status_idle":
                    state = "idle";
                    var reason = json.GetProperty("stop_reason");
                    stopReason = reason.GetProperty("type").GetString();
                    waiting = reason.TryGetProperty("event_ids", out var ids)
                        ? ids.EnumerateArray().Select(value => value.GetString()!).ToList()
                        : [];
                    break;
                case "session.status_terminated":
                    state = "terminated";
                    break;
                case "session.error":
                    error = json.TryGetProperty("error", out var detail) && detail.TryGetProperty("message", out var message)
                        ? message.GetString() : "Erro na sessão.";
                    break;
            }
        }

        if (state == "idle" && stopReason == "requires_action")
            return new CuratorTurn(false, null, answer, waiting.Where(calls.ContainsKey).Select(id => calls[id]).ToList());
        if (state == "idle" && stopReason == "end_turn") return new CuratorTurn(true, null, answer, []);
        if (state is "terminated" or "idle")
            return new CuratorTurn(true, error ?? "A sessão encerrou antes de concluir.", answer, []);
        return new CuratorTurn(false, null, answer, []);
    }

    public async Task SendAsync(string sessionId, IReadOnlyList<CuratorToolResult> results, CancellationToken ct) =>
        await Client.Beta.Sessions.Events.Send(sessionId, new EventSendParams
        {
            Events = results.Select(result => (BetaManagedAgentsEventParams)new BetaManagedAgentsUserCustomToolResultEventParams
            {
                CustomToolUseID = result.Id,
                IsError = result.IsError,
                Content = [new BetaManagedAgentsTextBlock { Text = result.Content }]
            }).ToList()
        }, ct);
}
