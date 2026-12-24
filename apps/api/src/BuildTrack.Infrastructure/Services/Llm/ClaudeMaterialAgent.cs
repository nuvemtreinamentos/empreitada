using System.Text.Json;
using System.Diagnostics;
using Anthropic;
using Anthropic.Exceptions;
using Anthropic.Models.Beta.Sessions;
using Anthropic.Models.Beta.Sessions.Events;
using Anthropic.Models.Files;
using Anthropic.Core;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Procurement;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Infrastructure.Services.Llm;

public class MaterialExtractorOptions
{
    // Values from extrator-de-materiais-de-obra/claude-lock.json.
    public string AgentId { get; set; } = "agent_01TouVJcPc7JmVS1tAMnRHbg";
    public int AgentVersion { get; set; } = 2;
    public string EnvironmentId { get; set; } = "env_01GB44d1D7XEJ4pQVRyc8LWK";
    public int TimeoutSeconds { get; set; } = 900;
    public string Model { get; set; } = "claude-haiku-5-5";
    public string Effort { get; set; } = "low";
}

/// <summary>Runs the Claude Managed Agent that extracts materials, through the Files and Sessions APIs.</summary>
public class ClaudeMaterialAgent : IMaterialAgent
{
    private const string RequiredMaterialModel = "claude-haiku-5-5";
    private readonly HttpClient _httpClient;
    private readonly ILogger<ClaudeMaterialAgent> _logger;
    private readonly ClaudeOptions _claude = new();
    private readonly MaterialExtractorOptions _options = new();
    private readonly string? _apiKey;
    private AnthropicClient? _client;

    public ClaudeMaterialAgent(HttpClient httpClient, IConfiguration configuration, ILogger<ClaudeMaterialAgent> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        configuration.GetSection("Claude").Bind(_claude);
        configuration.GetSection("Claude:MaterialExtractor").Bind(_options);
        _options.Model = RequiredMaterialModel;
        _options.Effort = "medium";
        _apiKey = configuration["ANTHROPIC_API_KEY"];
        _httpClient.Timeout = Timeout.InfiniteTimeSpan;
    }

    TimeSpan IMaterialAgent.Timeout => TimeSpan.FromSeconds(_options.TimeoutSeconds);

    protected virtual bool HasAmbientCredential() => ClaudeClient.HasAmbientCredential(_httpClient);

    private AnthropicClient Client =>
        _client ??= ClaudeClient.Create(_apiKey, _httpClient, _claude, HasAmbientCredential);

    public async Task<AgentSession> StartAsync(IReadOnlyList<AgentInputFile> files, string instruction, CancellationToken ct)
    {
        var started = Stopwatch.StartNew();
        var uploadsStarted = Stopwatch.StartNew();
        var fileIds = new List<string>();
        try
        {
            var uploadTasks = files.Select(async file =>
            {
                using var stream = new MemoryStream(file.Content, writable: false);
                var uploaded = await Client.Files.Upload(new FileUploadParams
                {
                    File = new BinaryContent
                    {
                        Stream = stream, FileName = file.FileName, ContentType = new(file.ContentType)
                    }
                }, ct);
                return (file.FileName, uploaded.ID);
            }).ToArray();

            var uploads = await Task.WhenAll(uploadTasks);
            fileIds.AddRange(uploads.Select(upload => upload.ID));
            _logger.LogInformation(
                "Claude material extraction: uploaded {FileCount} file(s) in {ElapsedMs} ms",
                files.Count, uploadsStarted.ElapsedMilliseconds);

            using var modelJson = JsonDocument.Parse(JsonSerializer.Serialize(new
            {
                id = _options.Model,
                effort = _options.Effort
            }));
            var agentOverride = new BetaManagedAgentsAgentWithOverridesParams
            {
                ID = _options.AgentId,
                Version = _options.AgentVersion,
                Model = new Anthropic.Models.Beta.Sessions.Model(modelJson.RootElement.Clone())
            };

            var sessionStarted = Stopwatch.StartNew();
            var session = await Client.Beta.Sessions.Create(new SessionCreateParams
            {
                Agent = agentOverride,
                EnvironmentID = _options.EnvironmentId,
                Title = "Extração de materiais",
                Resources = files.Select((file, index) => (Resource)new BetaManagedAgentsFileResourceParams
                {
                    FileID = fileIds[index],
                    MountPath = $"/{file.FileName}"
                }).ToList(),
                InitialEvents =
                [
                    new BetaManagedAgentsUserMessageEventParams
                    {
                        Content = [new BetaManagedAgentsTextBlock { Text = instruction }]
                    }
                ]
            }, ct);
            _logger.LogInformation(
                "Claude material extraction: session {SessionId} created in {ElapsedMs} ms; total start elapsed {TotalElapsedMs} ms",
                session.ID, sessionStarted.ElapsedMilliseconds, started.ElapsedMilliseconds);
            return new AgentSession(session.ID, fileIds);
        }
        catch (Exception ex)
        {
            await DeleteFilesAsync(fileIds);
            if (ex is LlmException || ct.IsCancellationRequested) throw;
            throw Failure(ex);
        }
    }

    public async Task<AgentRunStatus> GetStatusAsync(string sessionId, CancellationToken ct)
    {
        var pollStarted = Stopwatch.StartNew();
        string? answer = null, error = null, state = null, stopReason = null;
        var eventCount = 0;
        try
        {
            var page = await Client.Beta.Sessions.Events.List(sessionId, new EventListParams
            {
                Limit = 100,
                Types =
                [
                    BetaManagedAgentsSessionEventType.AgentMessage,
                    BetaManagedAgentsSessionEventType.SessionStatusRunning,
                    BetaManagedAgentsSessionEventType.SessionStatusRescheduled,
                    BetaManagedAgentsSessionEventType.SessionStatusIdle,
                    BetaManagedAgentsSessionEventType.SessionStatusTerminated,
                    BetaManagedAgentsSessionEventType.SessionError
                ]
            }, ct);
            await foreach (var item in page.Paginate(ct))
            {
                eventCount++;
                // Read from the raw JSON so that event types added to the beta API do not break polling.
                var json = item.Json;
                switch (Text(json, "type"))
                {
                    case "agent.message":
                        answer = string.Concat(json.GetProperty("content").EnumerateArray()
                            .Where(block => Text(block, "type") == "text")
                            .Select(block => Text(block, "text")));
                        break;
                    case "session.status_running":
                    case "session.status_rescheduled":
                        state = "running";
                        break;
                    case "session.status_idle":
                        state = "idle";
                        stopReason = json.TryGetProperty("stop_reason", out var reason) ? Text(reason, "type") : null;
                        break;
                    case "session.status_terminated":
                        state = "terminated";
                        break;
                    case "session.error":
                        error = json.TryGetProperty("error", out var detail) ? Text(detail, "message") : null;
                        break;
                }
            }
        }
        catch (Exception ex) when (ex is not LlmException && !ct.IsCancellationRequested)
        {
            throw Failure(ex);
        }

        _logger.LogInformation(
            "Claude material extraction: polled session={SessionId} events={EventCount} state={State} answerChars={AnswerChars} elapsedMs={ElapsedMs}",
            sessionId, eventCount, state ?? "unknown", answer?.Length ?? 0, pollStarted.ElapsedMilliseconds);

        if (state == "idle" && stopReason == "end_turn")
        {
            return string.IsNullOrWhiteSpace(answer)
                ? new AgentRunStatus(AgentRunState.Failed, Error: "O agente terminou sem responder.")
                : new AgentRunStatus(AgentRunState.Completed, answer);
        }
        if (state is "idle" or "terminated")
        {
            _logger.LogWarning("Agent session {SessionId} stopped: {State} {Reason} {Error}", sessionId, state, stopReason, error);
            return new AgentRunStatus(AgentRunState.Failed, Error: stopReason switch
            {
                "requires_action" => "O agente pediu uma confirmação que este sistema não concede. A extração foi interrompida.",
                "budget_reached" => "O agente atingiu o limite de consumo definido na plataforma.",
                "retries_exhausted" => "O agente não conseguiu concluir após várias tentativas. Tente novamente.",
                _ => "A sessão do agente foi encerrada antes de concluir a extração."
            });
        }
        return new AgentRunStatus(AgentRunState.Running);
    }

    public async Task<bool> CleanupAsync(string sessionId, IReadOnlyList<string> fileIds, bool interrupt, CancellationToken ct)
    {
        var cleanupStarted = Stopwatch.StartNew();
        try
        {
            if (interrupt)
            {
                await Client.Beta.Sessions.Events.Send(sessionId, new EventSendParams
                {
                    Events = [new BetaManagedAgentsUserInterruptEventParams()]
                }, ct);
            }
            await Client.Beta.Sessions.Delete(sessionId, cancellationToken: ct);
            _logger.LogInformation(
                "Claude material extraction: cleaned session {SessionId} in {ElapsedMs} ms",
                sessionId, cleanupStarted.ElapsedMilliseconds);
        }
        catch (AnthropicNotFoundException) { }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            _logger.LogWarning(ex, "Could not delete agent session {SessionId}; will retry", sessionId);
            return false;
        }
        return await DeleteFilesAsync(fileIds);
    }

    private async Task<bool> DeleteFilesAsync(IEnumerable<string> fileIds)
    {
        var deleted = true;
        var cleanupStarted = Stopwatch.StartNew();
        foreach (var id in fileIds)
        {
            var fileStarted = Stopwatch.StartNew();
            try { await Client.Files.Delete(id); }
            catch (AnthropicNotFoundException) { }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not delete uploaded file {FileId}", id);
                deleted = false;
            }
            _logger.LogInformation(
                "Claude material extraction: deleted file {FileId} in {ElapsedMs} ms",
                id, fileStarted.ElapsedMilliseconds);
        }
        _logger.LogInformation(
            "Claude material extraction: file cleanup completed in {ElapsedMs} ms",
            cleanupStarted.ElapsedMilliseconds);
        return deleted;
    }

    private static string? Text(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private LlmException Failure(Exception exception)
    {
        _logger.LogError(exception, "Managed Agent request failed for agent {AgentId}", _options.AgentId);
        return new LlmException(exception switch
        {
            AnthropicApiException { StatusCode: System.Net.HttpStatusCode.NotFound } =>
                "Agente, ambiente ou sessão não encontrados na Claude. Revise Claude:MaterialExtractor e o workspace da credencial.",
            _ => ClaudeClient.Describe(exception, _options.AgentId)
        }, exception);
    }
}
