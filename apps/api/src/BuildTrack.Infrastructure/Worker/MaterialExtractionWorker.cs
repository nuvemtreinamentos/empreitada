using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Procurement;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace BuildTrack.Infrastructure.Worker;

public class MaterialExtractionWorkerOptions
{
    public int MaxConcurrency { get; set; } = 2;
    public int PollIntervalSeconds { get; set; } = 2;
    public int StaleProcessingMinutes { get; set; } = 15;
    public int MaxAttempts { get; set; } = 3;
}

public class MaterialExtractionWorker(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    ILogger<MaterialExtractionWorker> logger) : BackgroundService
{
    private static readonly TimeSpan SchemaRetryDelay = TimeSpan.FromMinutes(1);
    private readonly MaterialExtractionWorkerOptions _options = new();

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        configuration.GetSection("MaterialExtractionWorker").Bind(_options);
        _options.MaxConcurrency = Math.Clamp(_options.MaxConcurrency, 1, 10);
        _options.PollIntervalSeconds = Math.Clamp(_options.PollIntervalSeconds, 1, 30);
        _options.StaleProcessingMinutes = Math.Clamp(_options.StaleProcessingMinutes, 5, 120);
        _options.MaxAttempts = Math.Clamp(_options.MaxAttempts, 1, 10);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var units = await ClaimUnitsAsync(stoppingToken);
                if (units.Count == 0)
                {
                    await Task.Delay(TimeSpan.FromSeconds(_options.PollIntervalSeconds), stoppingToken);
                    continue;
                }

                await Task.WhenAll(units.Select(unitId => ProcessUnitAsync(unitId, stoppingToken)));
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (PostgresException ex) when (ex.SqlState is PostgresErrorCodes.UndefinedTable or PostgresErrorCodes.UndefinedColumn)
            {
                logger.LogError(
                    "Material extraction is paused: the database schema is outdated ({Error}). Execute the complete supabase/bootstrap_api.sql in the Supabase SQL Editor. Retrying in {Seconds} seconds.",
                    ex.MessageText, SchemaRetryDelay.TotalSeconds);
                await Task.Delay(SchemaRetryDelay, stoppingToken);
                continue;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Material extraction worker cycle failed.");
            }

            await Task.Delay(250, stoppingToken);
        }
    }

    private async Task<List<Guid>> ClaimUnitsAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var owner = new UnitOwner();
        await using var context = CreateContext(scope, owner);
        await context.Database.BeginTransactionAsync(ct);
        try
        {
            var staleBefore = DateTime.UtcNow.AddMinutes(-_options.StaleProcessingMinutes);
            var staleUnits = await context.MaterialExtractionUnits
                .IgnoreQueryFilters()
                .Where(unit =>
                    unit.OwnerUserId != null &&
                    unit.Status == MaterialExtractionUnitStatus.Processing &&
                    unit.StartedAt != null &&
                    unit.StartedAt < staleBefore)
                .ToListAsync(ct);
            foreach (var group in staleUnits.GroupBy(unit => unit.OwnerUserId))
            {
                owner.UserId = group.Key;
                foreach (var stale in group)
                {
                    stale.Status = MaterialExtractionUnitStatus.Queued;
                    stale.NextAttemptAt = DateTime.UtcNow;
                }
                await context.SaveChangesAsync(ct);
            }

            var now = DateTime.UtcNow;
            var units = await context.MaterialExtractionUnits
                .FromSqlInterpolated($"""
                    SELECT * FROM public.material_extraction_units
                    WHERE "status" = 'queued'
                      AND "owner_user_id" IS NOT NULL
                      AND ("next_attempt_at" IS NULL OR "next_attempt_at" <= {now})
                    ORDER BY "created_at"
                    LIMIT {_options.MaxConcurrency}
                    FOR UPDATE SKIP LOCKED
                    """)
                .IgnoreQueryFilters()
                .AsTracking()
                .ToListAsync(ct);

            foreach (var group in units.GroupBy(unit => unit.OwnerUserId))
            {
                owner.UserId = group.Key;
                foreach (var unit in group)
                {
                    unit.Status = MaterialExtractionUnitStatus.Processing;
                    unit.Attempts++;
                    unit.StartedAt = DateTime.UtcNow;
                }

                var jobIds = group.Select(unit => unit.JobId).Distinct().ToArray();
                var jobs = await context.MaterialExtractionJobs
                    .IgnoreQueryFilters()
                    .Where(job => jobIds.Contains(job.Id))
                    .ToListAsync(ct);
                foreach (var job in jobs)
                {
                    if (job.Status == MaterialExtractionJobStatus.Queued)
                        job.Status = MaterialExtractionJobStatus.Processing;
                    job.StartedAt ??= DateTime.UtcNow;
                }
                await context.SaveChangesAsync(ct);
            }

            await context.Database.CommitTransactionAsync(ct);
            return units.Select(unit => unit.Id).ToList();
        }
        catch
        {
            await context.Database.RollbackTransactionAsync(ct);
            throw;
        }
    }

    private async Task ProcessUnitAsync(Guid unitId, CancellationToken stoppingToken)
    {
        using var scope = scopeFactory.CreateScope();
        var owner = new UnitOwner();
        await using var context = CreateContext(scope, owner);
        var agent = scope.ServiceProvider.GetRequiredService<IMaterialAgent>();

        var unit = await context.MaterialExtractionUnits
            .IgnoreQueryFilters()
            .Include(candidate => candidate.Job)
            .FirstOrDefaultAsync(candidate => candidate.Id == unitId, stoppingToken);
        if (unit == null) return;
        owner.UserId = unit.OwnerUserId;

        try
        {
            // An answer already received is never paid for twice.
            if (!string.IsNullOrWhiteSpace(unit.ResultJson))
            {
                unit.Status = MaterialExtractionUnitStatus.Completed;
                unit.CompletedAt = DateTime.UtcNow;
                unit.ErrorCode = null;
                await context.SaveChangesAsync(stoppingToken);
                await CleanupUnitAsync(agent, unit, stoppingToken);
                await RefreshJobAsync(context, unit.JobId, stoppingToken);
                return;
            }

            AgentRunStatus status;
            if (string.IsNullOrWhiteSpace(unit.SessionId))
            {
                var session = await agent.StartAsync(
                    [new AgentInputFile(
                        unit.FileName,
                        unit.Category,
                        unit.ContentType,
                        unit.FileData)],
                    BuildInstruction(unit),
                    stoppingToken);
                unit.SessionId = session.SessionId;
                unit.FileIdsJson = JsonSerializer.Serialize(session.FileIds);
                await context.SaveChangesAsync(stoppingToken);

                status = await PollStatusAsync(agent, session.SessionId, unit, stoppingToken);
            }
            else
            {
                status = await PollStatusAsync(agent, unit.SessionId, unit, stoppingToken);
            }

            if (status.State == AgentRunState.Completed)
            {
                try
                {
                    var report = MaterialReportParser.Parse(status.Output ?? string.Empty);
                    unit.ResultJson = JsonSerializer.Serialize(report);
                    unit.Status = MaterialExtractionUnitStatus.Completed;
                    unit.CompletedAt = DateTime.UtcNow;
                    unit.ErrorCode = null;
                }
                catch (FormatException)
                {
                    unit.Status = MaterialExtractionUnitStatus.Failed;
                    unit.CompletedAt = DateTime.UtcNow;
                    unit.ErrorCode = "invalid_response";
                }
            }
            else if (status.State == AgentRunState.Failed)
            {
                unit.Status = MaterialExtractionUnitStatus.Failed;
                unit.CompletedAt = DateTime.UtcNow;
                unit.ErrorCode = "processing_failed";
            }

            await context.SaveChangesAsync(stoppingToken);
            await CleanupUnitAsync(agent, unit, stoppingToken);
            await RefreshJobAsync(context, unit.JobId, stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Leave the unit processing so it can be reclaimed after restart.
        }
        catch (Exception ex)
        {
            if (unit.Status == MaterialExtractionUnitStatus.Completed)
            {
                // Only persisting failed. If this also fails, the unit is reclaimed as stale and polled again.
                logger.LogWarning(ex, "Saving material extraction unit {UnitId} failed; saving again.", unit.Id);
                await context.SaveChangesAsync(stoppingToken);
                await CleanupUnitAsync(agent, unit, stoppingToken);
                await RefreshJobAsync(context, unit.JobId, stoppingToken);
            }
            else if (IsTransient(ex) && unit.Attempts < unit.MaxAttempts)
            {
                var delaySeconds = Math.Pow(2, Math.Max(0, unit.Attempts - 1)) * 5;
                unit.Status = MaterialExtractionUnitStatus.Queued;
                unit.NextAttemptAt = DateTime.UtcNow.AddSeconds(Math.Min(delaySeconds, 300));
                unit.ErrorCode = null;
                await context.SaveChangesAsync(stoppingToken);
                await RefreshJobAsync(context, unit.JobId, stoppingToken);
                logger.LogWarning("Material extraction unit {UnitId} scheduled for retry.", unit.Id);
            }
            else
            {
                unit.Status = MaterialExtractionUnitStatus.Failed;
                unit.CompletedAt = DateTime.UtcNow;
                unit.ErrorCode = IsTransient(ex) ? "service_unavailable" : "processing_failed";
                await context.SaveChangesAsync(stoppingToken);
                await CleanupUnitAsync(agent, unit, stoppingToken);
                await RefreshJobAsync(context, unit.JobId, stoppingToken);
                logger.LogWarning("Material extraction unit {UnitId} failed.", unit.Id);
            }
        }
    }

    // There is no HTTP request here, so writes are authorized as the owner of the unit being handled.
    private sealed class UnitOwner : ICurrentUser
    {
        public Guid? UserId { get; set; }
    }

    private static ApplicationDbContext CreateContext(IServiceScope scope, ICurrentUser owner) =>
        new(scope.ServiceProvider.GetRequiredService<DbContextOptions<ApplicationDbContext>>(), owner);

    private async Task<AgentRunStatus> PollStatusAsync(
        IMaterialAgent agent,
        string sessionId,
        MaterialExtractionUnit unit,
        CancellationToken ct)
    {
        var timeout = agent.Timeout;
        var startedAt = unit.StartedAt ?? DateTime.UtcNow;
        while (!ct.IsCancellationRequested)
        {
            var status = await agent.GetStatusAsync(sessionId, ct);
            if (status.State != AgentRunState.Running) return status;
            if (DateTime.UtcNow - startedAt > timeout)
                return new AgentRunStatus(AgentRunState.Failed, Error: "timeout");
            await Task.Delay(TimeSpan.FromSeconds(_options.PollIntervalSeconds), ct);
        }
        throw new OperationCanceledException(ct);
    }

    private async Task CleanupUnitAsync(IMaterialAgent agent, MaterialExtractionUnit unit, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(unit.SessionId)) return;
        var fileIds = string.IsNullOrWhiteSpace(unit.FileIdsJson)
            ? []
            : JsonSerializer.Deserialize<List<string>>(unit.FileIdsJson) ?? [];
        await agent.CleanupAsync(unit.SessionId, fileIds, interrupt: false, ct);
    }

    private async Task RefreshJobAsync(ApplicationDbContext context, Guid jobId, CancellationToken ct)
    {
        var job = await context.MaterialExtractionJobs
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(candidate => candidate.Id == jobId, ct);
        if (job == null) return;

        // Projected so that the files themselves are not downloaded.
        var units = await context.MaterialExtractionUnits
            .IgnoreQueryFilters()
            .Where(unit => unit.JobId == jobId)
            .OrderBy(unit => unit.CreatedAt)
            .Select(unit => new { unit.Status, unit.StartedAt, unit.CompletedAt, unit.ResultJson })
            .ToListAsync(ct);

        job.CompletedUnits = units.Count(unit => unit.Status == MaterialExtractionUnitStatus.Completed);
        job.FailedUnits = units.Count(unit => unit.Status == MaterialExtractionUnitStatus.Failed);

        if (job.CompletedUnits == job.TotalUnits)
        {
            job.Status = MaterialExtractionJobStatus.Completed;
            job.CompletedAt ??= DateTime.UtcNow;
        }
        else if (job.FailedUnits == job.TotalUnits)
        {
            job.Status = MaterialExtractionJobStatus.Failed;
            job.CompletedAt ??= DateTime.UtcNow;
        }
        else if (job.CompletedUnits + job.FailedUnits == job.TotalUnits)
        {
            job.Status = MaterialExtractionJobStatus.Partial;
            job.CompletedAt ??= DateTime.UtcNow;
        }
        else
        {
            job.Status = MaterialExtractionJobStatus.Processing;
        }

        var durations = units
            .Where(unit => unit.StartedAt.HasValue && unit.CompletedAt.HasValue)
            .Select(unit => (unit.CompletedAt!.Value - unit.StartedAt!.Value).TotalMilliseconds)
            .ToArray();
        if (durations.Length > 0)
            job.AverageUnitMilliseconds = (decimal)durations.Average();

        var completedReports = units
            .Where(unit => unit.Status == MaterialExtractionUnitStatus.Completed)
            .Select(unit => unit.ResultJson)
            .Where(result => !string.IsNullOrWhiteSpace(result))
            .Select(result => MaterialReportParser.Parse(result!))
            .ToList();
        if (completedReports.Count > 0)
        {
            job.ResultJson = JsonSerializer.Serialize(new MaterialReport
            {
                Documentos = completedReports.SelectMany(report => report.Documentos).ToList(),
                Itens = completedReports.SelectMany(report => report.Itens).ToList(),
                Especificacoes = completedReports.SelectMany(report => report.Especificacoes).ToList(),
                Divergencias = completedReports.SelectMany(report => report.Divergencias).ToList(),
                ItensNaoQuantificados = completedReports.SelectMany(report => report.ItensNaoQuantificados).ToList()
            });
            job.ResultPendingReview = true;
        }

        await context.SaveChangesAsync(ct);
    }

    private static bool IsTransient(Exception exception)
    {
        for (var current = exception; current != null; current = current.InnerException)
        {
            if (current is NpgsqlException { IsTransient: true } or IOException
                or System.Net.Sockets.SocketException or TimeoutException)
                return true;
            var text = current.Message.ToLowerInvariant();
            if (text.Contains("429") ||
                text.Contains("timeout") ||
                text.Contains("network") ||
                text.Contains("temporarily") ||
                text.Contains("503") ||
                text.Contains("502") ||
                text.Contains("500"))
                return true;
        }
        return exception is TaskCanceledException or HttpRequestException;
    }

    private static string BuildInstruction(MaterialExtractionUnit unit)
    {
        return """
Extraia somente os materiais quantificáveis deste arquivo.
Responda somente com JSON válido contendo apenas "itens".
Não produza documentos, especificações, divergências, pendências ou itens não quantificados.
""";
    }
}
