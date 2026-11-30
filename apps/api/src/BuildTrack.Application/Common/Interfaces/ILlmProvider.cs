namespace BuildTrack.Application.Common.Interfaces;

public record LlmPrompt(
    string SystemPrompt,
    string UserPrompt,
    List<string>? Base64Images = null,
    double Temperature = 0.1,
    int? MaxTokens = null,
    string? ModelOverride = null
);

public record LlmStructuredResponse<T>(
    bool Success,
    T? Data,
    string RawText,
    string? ErrorMessage,
    int TotalTokens = 0
);

public interface ILlmProvider
{
    string ProviderName { get; }
    Task<string> GenerateTextAsync(LlmPrompt prompt, CancellationToken cancellationToken = default);
    Task<LlmStructuredResponse<T>> GenerateStructuredAsync<T>(LlmPrompt prompt, CancellationToken cancellationToken = default);
}
