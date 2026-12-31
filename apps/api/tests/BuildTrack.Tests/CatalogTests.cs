using System.Text.Json;
using BuildTrack.Domain.Entities;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace BuildTrack.Tests;

public class CatalogTests
{
    private readonly string _database = Guid.NewGuid().ToString();

    private ApplicationDbContext Context(bool authenticated = false) => new(
        new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(_database).Options,
        authenticated ? new AuthenticatedTestUser() : null);

    private static JsonElement Input(object value) => JsonSerializer.SerializeToElement(value);

    private static ProposalPayload Inclusion(string description) =>
        new(null, description, "UN", "eletrica", "media", "Usado em obra", null);

    [Fact]
    public async Task ListingPaginatesAndShowsLatestPriceForState()
    {
        using var db = Context();
        db.CatalogProducts.AddRange(
            new CatalogProduct { Description = "Areia", Unit = "M3", SinapiCode = "1" },
            new CatalogProduct { Description = "Brita", Unit = "M3", SinapiCode = "2" },
            new CatalogProduct { Description = "Cal", Unit = "KG", Active = false });
        db.CatalogSinapiPrices.AddRange(
            new CatalogSinapiPrice { ReferenceMonth = "2026-10", Code = "2", PricesByUfJson = """{"SP":1}""" },
            new CatalogSinapiPrice { ReferenceMonth = "2026-11", Code = "2", PricesByUfJson = """{"SP":2}""" });
        await db.SaveChangesAsync();

        var page = await new CatalogService(db).ListProductsAsync(null, "sp", 9, 1, default);

        Assert.Equal((2, 2, "2026-11"), (page.Total, page.Page, page.ReferenceMonth));
        var item = Assert.Single(page.Items);
        Assert.Equal(("Brita", 2m), (item.Description, item.Price));
    }

    [Fact]
    public async Task ListingRanksExactMatchesFirstAndSortsByNameOrPrice()
    {
        using var db = Context();
        foreach (var (code, name) in new[] { ("1", "CALCARIO"), ("2", "ARGAMASSA DE CAL"), ("3", "CAL HIDRATADA"), ("4", "CAL") })
            db.CatalogProducts.Add(new CatalogProduct { SinapiCode = code, Description = name, SearchText = name, Unit = "KG" });
        foreach (var (code, price) in new[] { ("1", "5"), ("2", "9"), ("3", "2") })
            db.CatalogSinapiPrices.Add(new CatalogSinapiPrice
            {
                ReferenceMonth = "2026-11", Code = code, PricesByUfJson = $$"""{"SP":{{price}}}"""
            });
        await db.SaveChangesAsync();
        var catalog = new CatalogService(db);

        async Task<string[]> Codes(string? sort, int page = 1, int size = 10) =>
            (await catalog.ListProductsAsync("cal", "SP", page, size, default, sort))
                .Items.Select(i => i.SinapiCode!).ToArray();

        Assert.Equal(["4", "3", "2", "1"], await Codes(null));
        Assert.Equal(["2", "4", "3", "1"], await Codes("nome"));
        Assert.Equal(["1", "3", "4", "2"], await Codes("nome_desc"));
        Assert.Equal(["3", "1", "2", "4"], await Codes("preco"));
        Assert.Equal(["2", "1", "3", "4"], await Codes("preco_desc"));
        Assert.Equal(["2", "4"], await Codes("preco", 2, 2));
    }

    [Fact]
    public async Task SearchIgnoresAccentsAndSkipsInactiveProducts()
    {
        using var db = Context();
        db.CatalogProducts.AddRange(
            new CatalogProduct { Description = "ACO CA-50", SearchText = "ACO CA-50", Unit = "KG" },
            new CatalogProduct { Description = "ACO CA-60", SearchText = "ACO CA-60", Unit = "KG", Active = false });
        await db.SaveChangesAsync();

        var found = await new CatalogService(db).SearchProductsAsync("aço", null, false, 10, default);

        Assert.Equal("ACO CA-50", Assert.Single(found).Description);
    }

    [Fact]
    public async Task ProjectMaterialsAreAnonymousAndLeaveTheQueueOnceHandled()
    {
        foreach (var _ in new[] { 1, 2 })
        {
            using var owner = Context(authenticated: true);
            owner.UserDataDocuments.Add(new UserDataDocument
            {
                Key = "buildtrack_projects",
                Value = """[{"name":"Casa do João","materials":[{"name":"Tubo PVC 100 mm","unit":"m"},{"name":"Vergalhão","unit":"kg"}]}]"""
            });
            await owner.SaveChangesAsync();
        }
        using var db = Context();
        var catalog = new CatalogService(db);

        var queue = await catalog.ListProjectMaterialsAsync(true, default);
        Assert.Equal([2, 2], queue.Select(m => m.Ocorrencias));
        Assert.DoesNotContain("João", JsonSerializer.Serialize(queue));
        Assert.Empty(await db.CatalogProducts.ToListAsync());

        var product = new CatalogProduct { Description = "BARRA DE ACO", SearchText = "BARRA DE ACO", Unit = "KG" };
        db.CatalogProducts.Add(product);
        await db.SaveChangesAsync();
        await catalog.LinkMaterialAsync(queue.Single(m => m.Descricao == "Vergalhão").Chave, product.Id, default);
        await catalog.ProposeAsync("inclusao", Inclusion("Tubo PVC 100 mm"), queue.Single(m => m.Descricao != "Vergalhão").Chave, default);

        Assert.Empty(await catalog.ListProjectMaterialsAsync(true, default));
    }

    [Fact]
    public async Task ProposalIsNotDuplicatedAndOnlyChangesCatalogWhenApproved()
    {
        using var db = Context();
        var catalog = new CatalogService(db);

        var first = await catalog.ProposeAsync("inclusao", Inclusion("Disjuntor 20 A"), "chave", default);
        var repeated = await catalog.ProposeAsync("inclusao", Inclusion("DISJUNTOR 20 A"), "chave", default);
        Assert.True(repeated.AlreadyExisted);
        Assert.Empty(await db.CatalogProducts.ToListAsync());

        Assert.True(await catalog.DecideAsync(first.Id, true, Guid.NewGuid(), default));
        Assert.False(await catalog.DecideAsync(first.Id, true, Guid.NewGuid(), default));
        var product = Assert.Single(await db.CatalogProducts.ToListAsync());
        Assert.Equal(product.Id, (await db.CatalogMaterialLinks.SingleAsync()).ProductId);
    }

    [Fact]
    public async Task RunnerAnswersEachToolCallOnceAndReportsUnavailableTools()
    {
        var session = new FakeSession(
            new CuratorToolCall("1", "registrar_pendencia", Input(new { tipo = "outro", descricao = "x" })),
            new CuratorToolCall("2", "criar_rascunho_cotacao", Input(new { })));
        var services = new ServiceCollection()
            .AddScoped(_ => Context())
            .AddScoped<CatalogService>()
            .AddScoped<CuratorTools>()
            .AddSingleton<ICuratorSession>(session)
            .BuildServiceProvider();
        var runner = new CuratorRunner(services.GetRequiredService<IServiceScopeFactory>(), NullLogger<CuratorRunner>.Instance)
        {
            PollInterval = TimeSpan.Zero
        };

        Assert.True(runner.TryStart());
        await runner.Completion;

        Assert.Equal("concluido", runner.Current!.Status);
        Assert.Equal([false, true], session.Sent.Select(r => r.IsError));
        using var db = Context();
        Assert.Single(await db.CatalogPendings.ToListAsync());
    }

    private sealed class FakeSession(params CuratorToolCall[] calls) : ICuratorSession
    {
        private int _reads;
        public List<CuratorToolResult> Sent { get; } = [];
        public void EnsureConfigured() { }
        public Task<string> StartAsync(string instruction, CancellationToken ct) => Task.FromResult("sesn");

        public Task<CuratorTurn> ReadAsync(string sessionId, CancellationToken ct) => Task.FromResult(
            ++_reads < 3 ? new CuratorTurn(false, null, null, calls) : new CuratorTurn(true, null, "ok", []));

        public Task SendAsync(string sessionId, IReadOnlyList<CuratorToolResult> results, CancellationToken ct)
        {
            Sent.AddRange(results);
            return Task.CompletedTask;
        }
    }
}
