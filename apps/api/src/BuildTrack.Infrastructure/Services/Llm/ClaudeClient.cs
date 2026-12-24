using Anthropic;
using Anthropic.Credentials;
using Anthropic.Exceptions;
using BuildTrack.Application.Common.Interfaces;

namespace BuildTrack.Infrastructure.Services.Llm;

/// <summary>Credential resolution and error messages shared by every Claude API consumer.</summary>
internal static class ClaudeClient
{
    public static bool HasAmbientCredential(HttpClient httpClient) =>
        !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ANTHROPIC_AUTH_TOKEN"))
        || AnthropicCredentials.Resolve(null, null, httpClient) != null;

    public static AnthropicClient Create(
        string? apiKey, HttpClient httpClient, ClaudeOptions options, Func<bool> hasAmbientCredential)
    {
        var timeout = TimeSpan.FromSeconds(options.TimeoutSeconds);
        if (!string.IsNullOrWhiteSpace(apiKey))
        {
            return new AnthropicClient
            {
                ApiKey = apiKey, HttpClient = httpClient, Timeout = timeout, MaxRetries = options.MaxRetries
            };
        }
        // Checked up front so that no document leaves the server without a credential.
        if (!hasAmbientCredential()) throw new LlmException(ClaudeLlmProvider.NotConfiguredMessage);
        // ApiKey is deliberately not assigned: assigning it (even null) disables profile resolution.
        return new AnthropicClient { HttpClient = httpClient, Timeout = timeout, MaxRetries = options.MaxRetries };
    }

    public static string Describe(Exception exception, string model) => exception switch
    {
        AnthropicApiException api => (int)api.StatusCode switch
        {
            401 => "A Claude recusou a credencial. Refaça `ant auth login` ou revise ANTHROPIC_API_KEY e reinicie a API.",
            403 => "A credencial da Claude não tem permissão para este modelo ou workspace.",
            404 => $"Modelo da Claude não encontrado: {model}. Revise a configuração Claude:Model.",
            400 or 413 => "A Claude rejeitou a solicitação. Verifique o tamanho e o formato dos arquivos e o saldo da conta.",
            429 => "Limite de uso da Claude atingido. Aguarde e tente novamente.",
            >= 500 => "A Claude está indisponível ou sobrecarregada. Tente novamente em instantes.",
            _ => $"Erro {(int)api.StatusCode} na API da Claude."
        },
        AnthropicIOException or HttpRequestException or OperationCanceledException =>
            "Não foi possível conectar à API da Claude ou o tempo limite foi excedido.",
        _ => "Falha ao autenticar ou chamar a API da Claude. Verifique o login (`ant auth status`) e os logs da API."
    };
}
