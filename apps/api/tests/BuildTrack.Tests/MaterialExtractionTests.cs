using System.Net;
using System.Text;
using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Procurement;
using BuildTrack.Application.UserData;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Llm;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace BuildTrack.Tests;

public class MaterialExtractionTests
{
    private const string Report = """
        {"documentos":[{"arquivo":"planta.pdf","revisao":2,"responsavel_tecnico":null}],
         "itens":[{"descricao":"Porta P01","quantidade":2,"unidade":"un","papel":"compra","confianca":"alta",
                   "fontes":[{"arquivo":"planta.pdf","pagina":3,"quadro":"Portas"}],"especificacao":{"largura":"80 cm"}},
                  {"descricao":"Aço CA-50","quantidade":null,"unidade":"kg","papel":"detalhamento"}],
         "especificacoes":[{"descricao":"fck","valor":30,"arquivo":"planta.pdf"}],
         "divergencias":[{"descricao":"Área difere","arquivos":["planta.pdf"],"gravidade":"bloqueante"}],
         "itens_nao_quantificados":[{"item":"Rodapé","motivo":"sem quadro"}]}
        """;

    private static readonly byte[] Pdf = "%PDF-1.7 test"u8.ToArray();

    private sealed class FakePlatform : HttpMessageHandler
    {
        public List<string> Calls { get; } = new();
        public string SessionRequest { get; private set; } = string.Empty;
        public List<object> Events { get; set; } = new();
        public HttpStatusCode SessionStatus { get; set; } = HttpStatusCode.OK;
        private int _files;

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var path = request.RequestUri!.AbsolutePath;
            Calls.Add($"{request.Method} {path}");
            object body = new { id = "deleted" };
            var status = HttpStatusCode.OK;

            if (request.Method == HttpMethod.Post && path == "/v1/files")
                body = new { id = $"file_{++_files}", type = "file" };
            else if (request.Method == HttpMethod.Post && path == "/v1/sessions")
            {
                SessionRequest = await request.Content!.ReadAsStringAsync(ct);
                status = SessionStatus;
                body = status == HttpStatusCode.OK
                    ? new { id = "sesn_1", type = "session" }
                    : new { type = "error", error = new { type = "not_found_error", message = "missing" } };
            }
            else if (request.Method == HttpMethod.Get)
                body = new { data = Events, next_page = (string?)null };

            return new HttpResponseMessage(status)
            {
                Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json")
            };
        }

        public void Finish(string answer) => Events =
        [
            new { id = "e1", type = "session.status_running" },
            new { id = "e2", type = "agent.message", content = new[] { new { type = "text", text = "Lendo os arquivos." } } },
            new { id = "e3", type = "agent.message", content = new[] { new { type = "text", text = answer } } },
            new { id = "e4", type = "session.status_idle", stop_reason = new { type = "end_turn" } }
        ];
    }

    private class NoCredentialAgent(HttpClient http, IConfiguration configuration, ILogger<ClaudeMaterialAgent> logger)
        : ClaudeMaterialAgent(http, configuration, logger)
    {
        protected override bool HasAmbientCredential() => false;
    }

    private static IConfiguration Configuration(string? apiKey = "test-key") => new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ANTHROPIC_API_KEY"] = apiKey,
            ["Claude:MaxRetries"] = "0"
        })
        .Build();

    private static readonly DbContextOptions<ApplicationDbContext> Database =
        new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase("material-extraction").Options;

    private static MaterialExtractionService Service(FakePlatform platform, AuthenticatedTestUser? user = null) => new(
        new UserDataRepository(new ApplicationDbContext(Database, user ?? new AuthenticatedTestUser())),
        new ClaudeMaterialAgent(new HttpClient(platform), Configuration(), NullLogger<ClaudeMaterialAgent>.Instance),
        NullLogger<MaterialExtractionService>.Instance);

    private static Task<MaterialExtractionDto> Start(MaterialExtractionService service, params string[] names) =>
        service.StartAsync(
            names.Select(n => new AgentInputFile(n, "Arquitetônico", "", Pdf)).ToList(),
            new ExtractionProjectContext("Obra", null, 120, 2), CancellationToken.None);

    [Fact]
    public async Task UploadsFiles_PinsAgent_AndReturnsValidatedReport_ToItsOwnerOnly()
    {
        var platform = new FakePlatform();
        var owner = new AuthenticatedTestUser();
        var service = Service(platform, owner);

        var started = await Start(service, "planta.pdf", "planta.pdf");

        Assert.Equal("running", started.Status);
        Assert.Equal(["planta.pdf", "planta (2).pdf"], started.Files.Select(f => f.Name));
        using (var request = JsonDocument.Parse(platform.SessionRequest))
        {
            var root = request.RootElement;
            Assert.Equal("agent_01TouVJcPc7JmVS1tAMnRHbg", root.GetProperty("agent").GetProperty("id").GetString());
            Assert.Equal("agent_with_overrides", root.GetProperty("agent").GetProperty("type").GetString());
            Assert.Equal(2, root.GetProperty("agent").GetProperty("version").GetInt32());
            Assert.Equal("env_01GB44d1D7XEJ4pQVRyc8LWK", root.GetProperty("environment_id").GetString());
            Assert.Equal("claude-haiku-5-5", root.GetProperty("agent").GetProperty("model").GetProperty("id").GetString());
            Assert.Equal("medium", root.GetProperty("agent").GetProperty("model").GetProperty("effort").GetString());
            Assert.False(root.GetProperty("agent").GetProperty("model").TryGetProperty("speed", out _));
            Assert.Equal("file", root.GetProperty("resources")[0].GetProperty("type").GetString());
            Assert.Equal("/planta (2).pdf", root.GetProperty("resources")[1].GetProperty("mount_path").GetString());
            Assert.Equal("user.message", root.GetProperty("initial_events")[0].GetProperty("type").GetString());
        }

        Assert.Equal("running", (await service.GetAsync(started.Id, default))!.Status);
        Assert.Null(await Service(platform).GetAsync(started.Id, default));

        platform.Finish($"```json\n{Report}\n```");
        var done = (await service.GetAsync(started.Id, default))!;

        Assert.Equal("completed", done.Status);
        Assert.Equal("2", done.Report!.Documentos[0].Revisao);
        Assert.Equal("3", done.Report.Itens[0].Fontes![0].Pagina);
        Assert.Null(done.Report.Itens[1].Quantidade);
        Assert.Equal("bloqueante", done.Report.Divergencias[0].Gravidade);
        Assert.Equal("Rodapé", done.Report.ItensNaoQuantificados[0].Item);
        Assert.Contains("DELETE /v1/sessions/sesn_1", platform.Calls);
        Assert.Contains("DELETE /v1/files/file_1", platform.Calls);
        Assert.Contains("DELETE /v1/files/file_2", platform.Calls);

        // Persisted: a later read does not call the platform again.
        platform.Calls.Clear();
        Assert.Equal("Porta P01", (await Service(platform, owner).GetAsync(started.Id, default))!.Report!.Itens[0].Descricao);
        Assert.Empty(platform.Calls);
    }

    [Fact]
    public async Task MissingOptionalSpecificationSection_CompletesWithEmptySpecifications()
    {
        var platform = new FakePlatform();
        var service = Service(platform);
        var started = await Start(service, "planta.pdf");
        platform.Finish("""
            {"itens":[{"descricao":"Porta P01","quantidade":2,"unidade":"un","papel":"compra"}]}
        """);

        var done = (await service.GetAsync(started.Id, default))!;

        Assert.Equal("completed", done.Status);
        Assert.Empty(done.Report!.Especificacoes);
        Assert.Empty(done.Report.Divergencias);
        Assert.Empty(done.Report.ItensNaoQuantificados);
    }

    [Theory]
    [InlineData("Não consegui ler os arquivos.")]
    [InlineData("""{"itens":[]}""")]
    [InlineData("""{"documentos":[],"itens":[{"descricao":"Porta","quantidade":-1,"papel":"compra"}],"especificacoes":[],"divergencias":[],"itens_nao_quantificados":[]}""")]
    [InlineData("""{"documentos":[],"itens":[{"descricao":"Porta","papel":"outro"}],"especificacoes":[],"divergencias":[],"itens_nao_quantificados":[]}""")]
    public async Task AnswerOutsideContract_FailsWithoutData(string answer)
    {
        var platform = new FakePlatform();
        var service = Service(platform);
        var started = await Start(service, "planta.pdf");
        platform.Finish(answer);

        var done = (await service.GetAsync(started.Id, default))!;

        Assert.Equal("failed", done.Status);
        Assert.Null(done.Report);
        Assert.Contains("fora do contrato", done.Error);
    }

    [Fact]
    public async Task SessionFailure_RemovesUploadedFiles()
    {
        var platform = new FakePlatform { SessionStatus = HttpStatusCode.NotFound };

        var error = await Assert.ThrowsAsync<LlmException>(() => Start(Service(platform), "planta.pdf"));

        Assert.Contains("MaterialExtractor", error.Message);
        Assert.Contains("DELETE /v1/files/file_1", platform.Calls);
    }

    [Fact]
    public async Task WithoutCredentialOrWithInvalidFile_NothingLeavesTheServer()
    {
        var platform = new FakePlatform();
        var agent = new NoCredentialAgent(new HttpClient(platform), Configuration(null), NullLogger<ClaudeMaterialAgent>.Instance);
        var service = new MaterialExtractionService(
            new UserDataRepository(new ApplicationDbContext(Database, new AuthenticatedTestUser())),
            agent, NullLogger<MaterialExtractionService>.Instance);

        await Assert.ThrowsAsync<LlmException>(() => Start(service, "planta.pdf"));
        await Assert.ThrowsAsync<ArgumentException>(() => service.StartAsync(
            [new AgentInputFile("planta.dwg", "Arquitetônico", "", "AC1032"u8.ToArray())],
            new ExtractionProjectContext(null, null, null, null), default));

        Assert.Empty(platform.Calls);
    }
}

public class AsyncMaterialExtractionServiceTests
{
    private static readonly DbContextOptions<ApplicationDbContext> Options =
        new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

    [Fact]
    public async Task StartReturnsQueuedJobImmediatelyAndDuplicateReturnsSameJob()
    {
        var owner = new AuthenticatedTestUser();
        await using var context = new ApplicationDbContext(Options, owner);
        var store = new FakeFileStore();
        var service = new AsyncMaterialExtractionService(context, owner, store);
        var files = new[]
        {
            new AsyncExtractionInputFile("planta.pdf", "Executivo", "application/pdf", "%PDF-1.7"u8.ToArray())
        };

        var first = await service.StartAsync(files, new AsyncExtractionContext(null, "Obra", null, null, null), default);
        var duplicate = await service.StartAsync(files, new AsyncExtractionContext(null, "Obra", null, null, null), default);

        Assert.Equal("queued", first.Status);
        Assert.Single(first.Units);
        Assert.Equal(first.Id, duplicate.Id);
        Assert.Equal(0, first.ProgressPercent);
        Assert.Equal(1, store.Stored);
        var queued = await context.MaterialExtractionUnits.SingleAsync(candidate => candidate.JobId == first.Id);
        Assert.Equal("ref-1", queued.StorageReference);
        Assert.Empty(queued.FileData);
    }

    [Fact]
    public async Task NothingIsQueuedWhenTheFileCannotBeStored()
    {
        var owner = new AuthenticatedTestUser();
        await using var context = new ApplicationDbContext(Options, owner);
        var service = new AsyncMaterialExtractionService(context, owner, new FakeFileStore { Fail = true });

        await Assert.ThrowsAsync<IOException>(() => service.StartAsync(
            [new AsyncExtractionInputFile("planta.pdf", "Executivo", "application/pdf", "%PDF-1.7"u8.ToArray())],
            new AsyncExtractionContext(null, "Obra", null, null, null), default));

        Assert.False(await context.MaterialExtractionJobs.AnyAsync());
    }

    [Fact]
    public async Task SendingAFailedFileAgainQueuesItInTheSameJob()
    {
        var owner = new AuthenticatedTestUser();
        await using var context = new ApplicationDbContext(Options, owner);
        var service = new AsyncMaterialExtractionService(context, owner, new FakeFileStore());
        var files = new[]
        {
            new AsyncExtractionInputFile("corte.pdf", "Executivo", "application/pdf", "%PDF-1.7 corte"u8.ToArray())
        };
        var request = new AsyncExtractionContext(null, "Obra", null, null, null);
        var first = await service.StartAsync(files, request, default);
        var unit = await context.MaterialExtractionUnits.SingleAsync(candidate => candidate.JobId == first.Id);
        unit.Status = BuildTrack.Domain.Enums.MaterialExtractionUnitStatus.Failed;
        unit.Attempts = 3;
        unit.SessionId = "sesn_old";
        await context.SaveChangesAsync();

        var again = await service.StartAsync(files, request, default);

        Assert.Equal(first.Id, again.Id);
        Assert.Equal("queued", again.Status);
        Assert.Equal("queued", Assert.Single(again.Units).Status);
        Assert.Equal(0, unit.Attempts);
        Assert.Null(unit.SessionId);
        Assert.Equal("ref-2", unit.StorageReference);
        Assert.Empty(unit.FileData);
    }

    [Fact]
    public async Task EachDraftProjectExtractsItsOwnFilesAndResendingReturnsTheirJob()
    {
        var owner = new AuthenticatedTestUser();
        await using var context = new ApplicationDbContext(Options, owner);
        var service = new AsyncMaterialExtractionService(context, owner, new FakeFileStore());
        AsyncExtractionInputFile File(string name) =>
            new(name, "Executivo", "application/pdf", System.Text.Encoding.UTF8.GetBytes("%PDF-1.7 " + name));
        var first = new AsyncExtractionContext(null, "A", null, null, null, Guid.NewGuid());
        var second = first with { DraftId = Guid.NewGuid() };

        var original = await service.StartAsync([File("a.pdf")], first, default);
        var later = await service.StartAsync([File("b.pdf")], first, default);
        var otherProject = await service.StartAsync([File("a.pdf")], second, default);
        var resent = await service.StartAsync([File("a.pdf")], first, default);

        Assert.NotEqual(original.Id, otherProject.Id);
        Assert.NotEqual(original.Id, later.Id);
        Assert.Equal(original.Id, resent.Id);
    }

    [Fact]
    public async Task JobBelongsOnlyToItsAuthenticatedOwner()
    {
        var owner = new AuthenticatedTestUser();
        await using var ownerContext = new ApplicationDbContext(Options, owner);
        var ownerService = new AsyncMaterialExtractionService(ownerContext, owner, new FakeFileStore());
        var job = await ownerService.StartAsync(
            [new AsyncExtractionInputFile("planta.pdf", "Executivo", "application/pdf", "%PDF-1.7"u8.ToArray())],
            new AsyncExtractionContext(null, "Obra", null, null, null),
            default);

        var other = new AuthenticatedTestUser();
        await using var otherContext = new ApplicationDbContext(Options, other);
        var otherService = new AsyncMaterialExtractionService(otherContext, other, new FakeFileStore());

        Assert.Null(await otherService.GetAsync(job.Id, default));
    }

    private sealed class FakeFileStore : IExtractionFileStore
    {
        public int Stored { get; private set; }
        public bool Fail { get; init; }

        public Task<string> StoreAsync(byte[] content, string contentType, CancellationToken cancellationToken) =>
            Fail ? throw new IOException("offline") : Task.FromResult($"ref-{++Stored}");

        public Task<byte[]> ReadAsync(string reference, CancellationToken cancellationToken) =>
            throw new NotSupportedException();
    }
}
