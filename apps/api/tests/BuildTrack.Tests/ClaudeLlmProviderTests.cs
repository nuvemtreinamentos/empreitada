using System.Net;
using System.Text;
using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Infrastructure.Services.Llm;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace BuildTrack.Tests;

public class ClaudeLlmProviderTests
{
    private record Item(string Name, int Quantity);

    private class FakeTransport(HttpStatusCode status, string body) : HttpMessageHandler
    {
        public List<string> Requests { get; } = new();
        public string? Authorization { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Requests.Add(await request.Content!.ReadAsStringAsync(ct));
            Authorization = request.Headers.Authorization?.ToString();
            return new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        }
    }

    private class NoCredentialProvider(HttpClient http, IConfiguration configuration, ILogger<ClaudeLlmProvider> logger)
        : ClaudeLlmProvider(http, configuration, logger)
    {
        protected override bool HasAmbientCredential() => false;
    }

    private static IConfiguration Configuration(string? apiKey) => new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ANTHROPIC_API_KEY"] = apiKey,
            ["Claude:MaxRetries"] = "0"
        })
        .Build();

    private static ClaudeLlmProvider Provider(FakeTransport transport) =>
        new(new HttpClient(transport), Configuration("test-key"), NullLogger<ClaudeLlmProvider>.Instance);

    private static string Message(string text, string stopReason = "end_turn") => JsonSerializer.Serialize(new
    {
        id = "msg_test",
        type = "message",
        role = "assistant",
        model = "claude-haiku-5-5",
        content = new object[] { new { type = "text", text } },
        stop_reason = stopReason,
        stop_sequence = (string?)null,
        usage = new { input_tokens = 10, output_tokens = 5 }
    });

    [Fact]
    public async Task Structured_SendsModelAndImage_AndParsesWrappedArray()
    {
        var transport = new FakeTransport(HttpStatusCode.OK,
            Message("```json\n{\"items\":[{\"name\":\"Porta\",\"quantity\":\"2\"}]}\n```"));
        var png = Convert.ToBase64String(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0 });

        var result = await Provider(transport).GenerateStructuredAsync<List<Item>>(
            new LlmPrompt("system", "user", [png]));

        Assert.True(result.Success, result.ErrorMessage);
        Assert.Equal(new Item("Porta", 2), Assert.Single(result.Data!));
        Assert.Equal(15, result.TotalTokens);
        Assert.Equal("Bearer test-key", transport.Authorization);
        var request = Assert.Single(transport.Requests);
        Assert.Contains("\"claude-haiku-5-5\"", request);
        Assert.Contains("image/png", request);
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized, "credencial")]
    [InlineData(HttpStatusCode.NotFound, "Modelo da Claude não encontrado")]
    [InlineData(HttpStatusCode.TooManyRequests, "Limite de uso")]
    [InlineData((HttpStatusCode)529, "sobrecarregada")]
    public async Task Structured_ApiError_ReturnsActionableMessageWithoutData(HttpStatusCode status, string expected)
    {
        var transport = new FakeTransport(status,
            "{\"type\":\"error\",\"error\":{\"type\":\"error\",\"message\":\"nope\"}}");

        var result = await Provider(transport).GenerateStructuredAsync<List<Item>>(new LlmPrompt("s", "u"));

        Assert.False(result.Success);
        Assert.Null(result.Data);
        Assert.Contains(expected, result.ErrorMessage);
    }

    [Theory]
    [InlineData("[]", "refusal", "recusou")]
    [InlineData("[{\"name\":", "max_tokens", "limite de tamanho")]
    [InlineData("não sei", "end_turn", "formato inválido")]
    public async Task Structured_UnusableAnswer_Fails(string text, string stopReason, string expected)
    {
        var transport = new FakeTransport(HttpStatusCode.OK, Message(text, stopReason));

        var result = await Provider(transport).GenerateStructuredAsync<List<Item>>(new LlmPrompt("s", "u"));

        Assert.False(result.Success);
        Assert.Contains(expected, result.ErrorMessage);
    }

    [Fact]
    public async Task WithoutCredential_FailsWithoutSendingData()
    {
        var transport = new FakeTransport(HttpStatusCode.OK, Message("[]"));
        var provider = new NoCredentialProvider(new HttpClient(transport), Configuration(null),
            NullLogger<ClaudeLlmProvider>.Instance);

        var result = await provider.GenerateStructuredAsync<List<Item>>(new LlmPrompt("s", "u"));

        Assert.False(result.Success);
        Assert.Equal(ClaudeLlmProvider.NotConfiguredMessage, result.ErrorMessage);
        Assert.Empty(transport.Requests);
    }
}
