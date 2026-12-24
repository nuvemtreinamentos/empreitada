using System.Text.Json;
using System.Text.Json.Serialization;
using Anthropic;
using Anthropic.Credentials;
using Anthropic.Exceptions;
using Anthropic.Models.Messages;
using BuildTrack.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Infrastructure.Services.Llm;

public class ClaudeOptions
{
    public string Model { get; set; } = "claude-opus-5-5";
    public int MaxTokens { get; set; } = 16000;
    public int TimeoutSeconds { get; set; } = 300;
    public int MaxRetries { get; set; } = 1;
}

public class ClaudeLlmProvider : ILlmProvider
{
    public const string NotConfiguredMessage =
        "A API da Claude não está configurada no servidor. Defina ANTHROPIC_API_KEY no processo da API " +
        "ou faça login com `ant auth login` no mesmo usuário Windows que executa a API e reinicie-a.";

    private readonly HttpClient _httpClient;
    private readonly ILogger<ClaudeLlmProvider> _logger;
    private readonly ClaudeOptions _options = new();
    private readonly string? _apiKey;
    private AnthropicClient? _client;

    public string ProviderName => "Claude";
    public string ModelName => _options.Model;

    public ClaudeLlmProvider(HttpClient httpClient, IConfiguration configuration, ILogger<ClaudeLlmProvider> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        configuration.GetSection("Claude").Bind(_options);
        _apiKey = configuration["ANTHROPIC_API_KEY"];
        // The SDK applies its own per-request timeout.
        _httpClient.Timeout = Timeout.InfiniteTimeSpan;
    }

    /// <summary>True when an environment variable or CLI sign-in profile supplies a credential.</summary>
    protected virtual bool HasAmbientCredential() =>
        !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ANTHROPIC_AUTH_TOKEN"))
        || AnthropicCredentials.Resolve(null, null, _httpClient) != null;

    private AnthropicClient GetClient()
    {
        if (_client != null) return _client;
        var timeout = TimeSpan.FromSeconds(_options.TimeoutSeconds);
        if (!string.IsNullOrWhiteSpace(_apiKey))
        {
            return _client = new AnthropicClient
            {
                ApiKey = _apiKey, HttpClient = _httpClient, Timeout = timeout, MaxRetries = _options.MaxRetries
            };
        }
        // Checked up front so that no document leaves the server without a credential.
        if (!HasAmbientCredential()) throw new LlmException(NotConfiguredMessage);
        // ApiKey is deliberately not assigned: assigning it (even null) disables profile resolution.
        return _client = new AnthropicClient
        {
            HttpClient = _httpClient, Timeout = timeout, MaxRetries = _options.MaxRetries
        };
    }

    public async Task<string> GenerateTextAsync(LlmPrompt prompt, CancellationToken cancellationToken = default) =>
        (await SendAsync(prompt, prompt.UserPrompt, cancellationToken)).Text;

    public async Task<LlmStructuredResponse<T>> GenerateStructuredAsync<T>(LlmPrompt prompt, CancellationToken cancellationToken = default)
    {
        const string jsonInstruction =
            "\nRespond ONLY with valid JSON matching the requested schema, without markdown code fences or conversational text.";
        var rawText = string.Empty;
        try
        {
            var (text, tokens) = await SendAsync(prompt, prompt.UserPrompt + jsonInstruction, cancellationToken);
            rawText = ExtractJson(text);
            var parsed = Deserialize<T>(rawText);
            return parsed == null
                ? new LlmStructuredResponse<T>(false, default, rawText, "A Claude retornou uma resposta vazia.")
                : new LlmStructuredResponse<T>(true, parsed, rawText, null, tokens);
        }
        catch (LlmException ex)
        {
            return new LlmStructuredResponse<T>(false, default, rawText, ex.Message);
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Claude returned output that is not the requested JSON");
            return new LlmStructuredResponse<T>(false, default, rawText, "A Claude retornou um formato inválido. Tente novamente.");
        }
    }

    private async Task<(string Text, int Tokens)> SendAsync(LlmPrompt prompt, string userPrompt, CancellationToken ct)
    {
        var content = new List<ContentBlockParam>();
        foreach (var image in prompt.Base64Images ?? [])
        {
            content.Add(new ImageBlockParam(new Base64ImageSource { Data = image, MediaType = DetectMediaType(image) }));
        }
        content.Add(new TextBlockParam(userPrompt));

        try
        {
            var message = await GetClient().Messages.Create(new MessageCreateParams
            {
                Model = _options.Model,
                MaxTokens = Math.Max(prompt.MaxTokens ?? 0, _options.MaxTokens),
                System = prompt.SystemPrompt,
                Messages = [new UserMessageParam { Content = content }]
            }, ct);

            if (message.StopReason?.Raw() == "refusal")
                throw new LlmException("A Claude recusou esta solicitação.");
            if (message.StopReason?.Raw() == "max_tokens")
                throw new LlmException("A resposta da Claude excedeu o limite de tamanho. Envie menos documentos por vez.");

            // Thinking blocks may precede the answer; only text blocks are the result.
            var text = string.Concat(message.Content.Select(block => block.TryPickText(out var t) ? t.Text : null)).Trim();
            if (text.Length == 0) throw new LlmException("A Claude retornou uma resposta vazia.");
            return (text, (int)(message.Usage.InputTokens + message.Usage.OutputTokens));
        }
        catch (Exception ex) when (ex is not LlmException && !ct.IsCancellationRequested)
        {
            _logger.LogError(ex, "Claude request failed for model {Model}", _options.Model);
            throw new LlmException(Describe(ex), ex);
        }
    }

    private string Describe(Exception exception) => exception switch
    {
        AnthropicApiException api => (int)api.StatusCode switch
        {
            401 => "A Claude recusou a credencial. Refaça `ant auth login` ou revise ANTHROPIC_API_KEY e reinicie a API.",
            403 => "A credencial da Claude não tem permissão para este modelo ou workspace.",
            404 => $"Modelo da Claude não encontrado: {_options.Model}. Revise a configuração Claude:Model.",
            400 or 413 => "A Claude rejeitou a solicitação. Verifique o tamanho e o formato dos arquivos e o saldo da conta.",
            429 => "Limite de uso da Claude atingido. Aguarde e tente novamente.",
            >= 500 => "A Claude está indisponível ou sobrecarregada. Tente novamente em instantes.",
            _ => $"Erro {(int)api.StatusCode} na API da Claude."
        },
        AnthropicIOException or HttpRequestException or OperationCanceledException =>
            "Não foi possível conectar à API da Claude ou o tempo limite foi excedido.",
        _ => "Falha ao autenticar ou chamar a API da Claude. Verifique o login (`ant auth status`) e os logs da API."
    };

    private static MediaType DetectMediaType(string base64)
    {
        var head = new byte[12];
        var prefix = base64.Length >= 16 ? base64[..16] : base64;
        if (Convert.TryFromBase64String(prefix, head, out var length))
        {
            var bytes = head.AsSpan(0, length);
            if (bytes.StartsWith(new byte[] { 0xFF, 0xD8, 0xFF })) return MediaType.ImageJpeg;
            if (bytes.StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47 })) return MediaType.ImagePng;
            if (bytes.StartsWith("GIF8"u8)) return MediaType.ImageGif;
            if (length == 12 && bytes.StartsWith("RIFF"u8) && bytes[8..].SequenceEqual("WEBP"u8)) return MediaType.ImageWebP;
        }
        throw new LlmException("Formato de imagem não suportado. Envie JPEG, PNG, GIF ou WebP.");
    }

    private static string ExtractJson(string text)
    {
        var firstBrace = text.IndexOf('{');
        var firstBracket = text.IndexOf('[');
        var isArray = firstBracket >= 0 && (firstBrace < 0 || firstBracket < firstBrace);
        var start = isArray ? firstBracket : firstBrace;
        var end = text.LastIndexOf(isArray ? ']' : '}');
        return start >= 0 && end > start ? text[start..(end + 1)] : text;
    }

    private static T? Deserialize<T>(string json)
    {
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            NumberHandling = JsonNumberHandling.AllowReadingFromString
        };

        // Collections are often wrapped in an object such as { "items": [ ... ] }.
        if (typeof(System.Collections.IEnumerable).IsAssignableFrom(typeof(T)) && typeof(T) != typeof(string)
            && json.StartsWith('{'))
        {
            using var document = JsonDocument.Parse(json);
            foreach (var property in document.RootElement.EnumerateObject())
            {
                if (property.Value.ValueKind == JsonValueKind.Array)
                    return property.Value.Deserialize<T>(options);
            }
        }

        return JsonSerializer.Deserialize<T>(json, options);
    }
}
