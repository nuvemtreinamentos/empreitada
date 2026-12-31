using System.Net;
using BuildTrack.Api.Controllers;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Catalog;
using BuildTrack.Infrastructure.Services.Sinapi;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace BuildTrack.Tests;

public class SinapiSyncTests
{
    private readonly string _database = Guid.NewGuid().ToString("N");
    private readonly List<string> _requested = [];

    private ApplicationDbContext Context() =>
        new(new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(_database).Options);

    private SinapiSyncService Service(Func<HttpResponseMessage> respond)
    {
        var services = new ServiceCollection()
            .AddScoped(_ => Context())
            .AddScoped<CatalogService>()
            .BuildServiceProvider();
        return new SinapiSyncService(services.GetRequiredService<IServiceScopeFactory>(),
            new FakeHttp(url => { _requested.Add(url[^24..^17]); return respond(); }),
            new FixedTime(new DateTimeOffset(2026, 12, 31, 12, 0, 0, TimeSpan.Zero)),
            NullLogger<SinapiSyncService>.Instance)
        {
            DelayBetweenDownloads = TimeSpan.Zero
        };
    }

    private async Task Seed(string month)
    {
        using var db = Context();
        db.CatalogSinapiPrices.Add(new CatalogSinapiPrice { ReferenceMonth = month, Code = "1" });
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task TriesOnlyMissingMonthsAndSurvivesBlocksAndErrorPages()
    {
        await Seed("2026-10");
        var responses = new Queue<HttpResponseMessage>([
            new(HttpStatusCode.TooManyRequests),
            new(HttpStatusCode.OK) { Content = new StringContent("<html>bloqueado</html>") }
        ]);
        var service = Service(responses.Dequeue);

        await service.RunAsync(default);

        Assert.Equal(["2026-12", "2026-11"], _requested);
        Assert.Equal("2026-10", service.Status.LastImportedMonth);
        Assert.Contains("HTTP 429", service.Status.LastResult);
        Assert.True(service.Status.Stale);
    }

    [Fact]
    public async Task DoesNotDownloadWhenUpToDate()
    {
        await Seed("2026-12");
        var service = Service(() => throw new InvalidOperationException("Não deveria baixar."));

        await service.RunAsync(default);

        Assert.Empty(_requested);
        Assert.Equal("Nada a importar.", service.Status.LastResult);
    }

    [Fact]
    public async Task OnlyTheAdministratorSeesTheSyncStatus()
    {
        await Seed("2026-01");
        var service = Service(() => new(HttpStatusCode.NotFound));
        await service.RunAsync(default);
        Assert.True(service.Status.Stale);

        var admin = Guid.NewGuid();
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Catalog:AdminUserIds"] = admin.ToString() }).Build();
        ActionResult For(Guid user) =>
            new CatalogController(null!, null!, service, new User(user), configuration).SinapiSync();

        Assert.Equal(403, Assert.IsType<ObjectResult>(For(Guid.NewGuid())).StatusCode);
        Assert.Same(service.Status, Assert.IsType<OkObjectResult>(For(admin)).Value);
    }

    private sealed record User(Guid Id) : ICurrentUser
    {
        public Guid? UserId => Id;
    }

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class FakeHttp(Func<string, HttpResponseMessage> respond) : HttpMessageHandler, IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(this, disposeHandler: false);

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) =>
            Task.FromResult(respond(request.RequestUri!.ToString()));
    }
}
