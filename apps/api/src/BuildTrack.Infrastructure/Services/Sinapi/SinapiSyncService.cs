using System.Globalization;
using System.Net;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Infrastructure.Services.Sinapi;

/// <summary>Informação interna: só o administrador do catálogo pode vê-la.</summary>
public record SinapiSyncStatus(
    string? LastImportedMonth, bool Stale, DateTime? LastAttemptAt, string? LastResult, DateTime? NextRunAt);

/// <summary>Baixa da Caixa e importa o SINAPI mais recente que ainda falta.</summary>
public class SinapiSyncService(
    IServiceScopeFactory scopes, IHttpClientFactory http, TimeProvider time, ILogger<SinapiSyncService> logger)
{
    public const string HttpClientName = "Sinapi";
    private const int MaxMonthsBack = 4;
    private const int StaleAfterDays = 45;
    private const long MaxBytes = 100_000_000;

    public TimeSpan DelayBetweenDownloads { get; set; } = TimeSpan.FromMinutes(1);
    public SinapiSyncStatus Status { get; private set; } = new(null, false, null, null, null);

    public void Schedule(DateTime nextRunAt) => Status = Status with { NextRunAt = nextRunAt };

    public async Task RunAsync(CancellationToken ct)
    {
        var now = time.GetUtcNow().UtcDateTime;
        string? latest = Status.LastImportedMonth;
        string result;
        try
        {
            latest = await LatestMonthAsync(ct);
            (latest, result) = await ImportNewestAsync(latest, now, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogError(ex, "Sincronização do SINAPI falhou.");
            result = "Falha ao sincronizar; consulte os logs da API.";
        }

        var stale = IsStale(latest, now);
        if (stale)
            logger.LogWarning("Catálogo SINAPI desatualizado. Último mês importado: {Month}.", latest ?? "nenhum");
        Status = Status with { LastImportedMonth = latest, Stale = stale, LastAttemptAt = now, LastResult = result };
    }

    private async Task<string?> LatestMonthAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>()
            .CatalogSinapiPrices.MaxAsync(p => (string?)p.ReferenceMonth, ct);
    }

    private async Task<(string? Latest, string Result)> ImportNewestAsync(string? latest, DateTime now, CancellationToken ct)
    {
        var current = new DateTime(now.Year, now.Month, 1);
        var candidates = Enumerable.Range(0, MaxMonthsBack)
            .Select(back => current.AddMonths(-back).ToString("yyyy-MM", CultureInfo.InvariantCulture))
            .Where(month => latest is null || string.CompareOrdinal(month, latest) > 0)
            .ToList();
        if (candidates.Count == 0) return (latest, "Nada a importar.");

        var failures = new List<string>();
        foreach (var month in candidates)
        {
            if (failures.Count > 0) await Task.Delay(DelayBetweenDownloads, ct);
            // A Caixa responde 429 também para meses ainda não publicados, então os anteriores continuam valendo.
            var (zip, failure) = await DownloadAsync(month, ct);
            if (zip is null)
            {
                failures.Add($"{month}: {failure}");
                logger.LogInformation("SINAPI {Month} não baixado: {Failure}.", month, failure);
                continue;
            }

            await using var stream = zip;
            using var scope = scopes.CreateScope();
            var imported = await scope.ServiceProvider.GetRequiredService<CatalogService>().ImportSinapiAsync(stream, ct);
            logger.LogInformation("SINAPI {Month} importado: {Inputs} insumos, {New} produtos novos.",
                imported.ReferenceMonth, imported.Inputs, imported.NewProducts);
            return (imported.ReferenceMonth,
                $"Importado {imported.ReferenceMonth}: {imported.Inputs} insumos, {imported.NewProducts} produtos novos.");
        }

        return (latest, "Nenhum mês novo disponível. " + string.Join("; ", failures));
    }

    private async Task<(MemoryStream? Zip, string? Failure)> DownloadAsync(string month, CancellationToken ct)
    {
        var url = $"https://www.caixa.gov.br/Downloads/sinapi-relatorios-mensais/SINAPI-{month}-formato-xlsx.zip";
        try
        {
            using var client = http.CreateClient(HttpClientName);
            using var response = await client.GetAsync(url, ct);
            if (response.StatusCode != HttpStatusCode.OK) return (null, $"HTTP {(int)response.StatusCode}");
            var bytes = await response.Content.ReadAsByteArrayAsync(ct);
            // Páginas de bloqueio ou de erro podem vir com HTTP 200.
            return bytes.Length > 4 && bytes[0] == 'P' && bytes[1] == 'K'
                ? (new MemoryStream(bytes, writable: false), null)
                : (null, "a resposta não é um arquivo zip");
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            return (null, "falha de rede");
        }
    }

    private static bool IsStale(string? latest, DateTime now) =>
        latest is null || now > DateTime.ParseExact(latest, "yyyy-MM", CultureInfo.InvariantCulture)
            .AddMonths(1).AddDays(StaleAfterDays);

    public static void Configure(HttpClient client)
    {
        client.Timeout = TimeSpan.FromMinutes(5);
        client.MaxResponseContentBufferSize = MaxBytes;
        client.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0");
    }
}
