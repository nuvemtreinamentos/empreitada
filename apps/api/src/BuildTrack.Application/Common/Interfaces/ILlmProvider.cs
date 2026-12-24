namespace BuildTrack.Application.Common.Interfaces;

public record LlmPrompt(
    string SystemPrompt,
    string UserPrompt,
    List<string>? Base64Images = null,
    int? MaxTokens = null
);

/// <summary>Failure whose message is safe and actionable enough to show to the user.</summary>
public class LlmException(string message, Exception? innerException = null) : Exception(message, innerException);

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
    string ModelName { get; }
    Task<string> GenerateTextAsync(LlmPrompt prompt, CancellationToken cancellationToken = default);
    Task<LlmStructuredResponse<T>> GenerateStructuredAsync<T>(LlmPrompt prompt, CancellationToken cancellationToken = default);
}
