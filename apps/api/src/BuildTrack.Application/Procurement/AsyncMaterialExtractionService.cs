using System.Security.Cryptography;
using System.Security;
using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Application.Procurement;

public record AsyncExtractionInputFile(string FileName, string Category, string ContentType, byte[] Content);

public record AsyncExtractionContext(
    Guid? ProjectId, string? ProjectName, string? Typology, double? TotalAreaM2, int? FloorsCount, Guid? DraftId = null);

public record AsyncExtractionUnitDto(
    Guid Id,
    string FileName,
    string Category,
    string Status,
    int Attempts,
    int TotalAttempts,
    DateTime? StartedAt,
    DateTime? CompletedAt,
    string? ErrorCode);

public record AsyncExtractionJobDto(
    Guid Id,
    string Status,
    DateTime CreatedAt,
    int TotalUnits,
    int CompletedUnits,
    int FailedUnits,
    int ProgressPercent,
    DateTime? EstimatedCompletionAt,
    bool ResultPendingReview,
    MaterialReport? Report,
    List<AsyncExtractionUnitDto> Units);

public class AsyncMaterialExtractionService(
    IApplicationDbContext context,
    ICurrentUser currentUser,
    IExtractionFileStore fileStore)
{
    public const int MaxFiles = 20;
    public const long MaxTotalBytes = 100 * 1024 * 1024;
    public const string PromptVersion = "material-extraction-v5-finish-legend";

    public async Task<AsyncExtractionJobDto> StartAsync(
        IReadOnlyList<AsyncExtractionInputFile> files,
        AsyncExtractionContext extractionContext,
        CancellationToken ct)
    {
        if (files.Count == 0) throw new ArgumentException("Envie ao menos um arquivo.");
        if (files.Count > MaxFiles) throw new ArgumentException($"Envie no máximo {MaxFiles} arquivos por vez.");
        if (files.Sum(file => (long)file.Content.Length) > MaxTotalBytes)
            throw new ArgumentException("Os arquivos somam mais de 100 MB. Envie menos arquivos por vez.");
        var ownerId = currentUser.UserId ?? throw new SecurityException("Authenticated owner required.");

        if (extractionContext.ProjectId is Guid projectId)
        {
            var project = await context.Projects
                .Where(candidate => candidate.Id == projectId)
                .FirstOrDefaultAsync(ct);
            if (project == null || project.OwnerUserId != ownerId)
                throw new SecurityException("Projeto indisponível para este usuário.");
        }

        var prepared = Prepare(files);
        var projectKey = (extractionContext.ProjectId ?? extractionContext.DraftId)?.ToString("D") ?? "wizard";
        var existingUnits = await context.MaterialExtractionUnits
            .Where(unit => unit.OwnerUserId == ownerId &&
                unit.Job.PromptVersion == PromptVersion &&
                unit.Job.ProjectId == extractionContext.ProjectId)
            .Select(unit => new { unit.Id, unit.JobId, unit.IdempotencyHash, unit.Status })
            .ToListAsync(ct);
        var existingUnitHashes = existingUnits
            .Select(unit => unit.IdempotencyHash)
            .ToHashSet(StringComparer.Ordinal);

        var sentFiles = new Dictionary<string, AsyncExtractionInputFile>(StringComparer.Ordinal);
        prepared = prepared
            .Where(file =>
            {
                var unitHash = Sha256(System.Text.Encoding.UTF8.GetBytes(
                    $"{projectKey}\n{PromptVersion}\n{Sha256(file.Content)}"));
                sentFiles.TryAdd(unitHash, file);
                return existingUnitHashes.Add(unitHash);
            })
            .ToList();
        var sentHashes = sentFiles.Keys.ToHashSet(StringComparer.Ordinal);
        var retried = await RequeueAsync(existingUnits
            .Where(unit => unit.Status == MaterialExtractionUnitStatus.Failed && sentHashes.Contains(unit.IdempotencyHash))
            .Select(unit => unit.Id)
            .ToArray(), sentFiles, ct);
        if (prepared.Count == 0)
        {
            if (retried != null) return await ToDto(retried, ct);
            var sentJobIds = existingUnits
                .Where(unit => sentHashes.Contains(unit.IdempotencyHash))
                .Select(unit => unit.JobId)
                .ToArray();
            var latest = await context.MaterialExtractionJobs
                .Where(job => job.OwnerUserId == ownerId && sentJobIds.Contains(job.Id))
                .OrderByDescending(job => job.CreatedAt)
                .FirstOrDefaultAsync(ct);
            if (latest != null) return await ToDto(latest, ct);
            throw new ArgumentException("Nenhum arquivo novo para processar.");
        }

        var fileHashes = prepared
            .Select(file => Sha256(file.Content))
            .ToArray();
        var idempotencyHash = Sha256(
            System.Text.Encoding.UTF8.GetBytes(
                $"{projectKey}\n{PromptVersion}\n{string.Join("\n", fileHashes)}"));

        var existing = await context.MaterialExtractionJobs
            .Where(job => job.OwnerUserId == ownerId && job.IdempotencyHash == idempotencyHash)
            .OrderByDescending(job => job.CreatedAt)
            .FirstOrDefaultAsync(ct);
        if (existing != null)
            return await ToDto(existing, ct);

        var job = new MaterialExtractionJob
        {
            OwnerUserId = ownerId,
            ProjectId = extractionContext.ProjectId,
            IdempotencyHash = idempotencyHash,
            PromptVersion = PromptVersion,
            Status = MaterialExtractionJobStatus.Queued,
            TotalUnits = prepared.Count,
            CompletedUnits = 0,
            FailedUnits = 0,
            ResultPendingReview = true
        };

        // Nothing is queued unless every file reached the Storage.
        var references = new List<string>();
        foreach (var file in prepared)
            references.Add(await fileStore.StoreAsync(file.Content, file.ContentType, ct));

        context.MaterialExtractionJobs.Add(job);
        foreach (var (file, reference) in prepared.Zip(references))
        {
            context.MaterialExtractionUnits.Add(new MaterialExtractionUnit
            {
                JobId = job.Id,
                Job = job,
                OwnerUserId = ownerId,
                FileName = file.FileName,
                Category = file.Category,
                ContentType = file.ContentType,
                StorageReference = reference,
                FileHash = Sha256(file.Content),
                IdempotencyHash = Sha256(System.Text.Encoding.UTF8.GetBytes(
                    $"{projectKey}\n{PromptVersion}\n{Sha256(file.Content)}")),
                Status = MaterialExtractionUnitStatus.Queued,
                Attempts = 0,
                MaxAttempts = 3,
                NextAttemptAt = DateTime.UtcNow
            });
        }

        await context.SaveChangesAsync(ct);
        return await ToDto(job, ct);
    }

    // Sending a failed file again retries it; its hash is unique, so no new unit can be created.
    private async Task<MaterialExtractionJob?> RequeueAsync(
        Guid[] unitIds, IReadOnlyDictionary<string, AsyncExtractionInputFile> sentFiles, CancellationToken ct)
    {
        if (unitIds.Length == 0) return null;
        var units = await context.MaterialExtractionUnits
            .Include(unit => unit.Job)
            .Where(unit => unitIds.Contains(unit.Id))
            .ToListAsync(ct);
        foreach (var unit in units)
        {
            var file = sentFiles[unit.IdempotencyHash];
            unit.StorageReference = await fileStore.StoreAsync(file.Content, file.ContentType, ct);
            unit.FileData = [];
            unit.Status = MaterialExtractionUnitStatus.Queued;
            unit.Attempts = 0;
            unit.SessionId = null;
            unit.FileIdsJson = null;
            unit.ErrorCode = null;
            unit.StartedAt = null;
            unit.CompletedAt = null;
            unit.NextAttemptAt = DateTime.UtcNow;
        }
        foreach (var group in units.GroupBy(unit => unit.Job))
        {
            group.Key.Status = MaterialExtractionJobStatus.Queued;
            group.Key.FailedUnits = Math.Max(0, group.Key.FailedUnits - group.Count());
            group.Key.CompletedAt = null;
        }
        await context.SaveChangesAsync(ct);
        return units.Select(unit => unit.Job).OrderByDescending(job => job.CreatedAt).FirstOrDefault();
    }

    public async Task<AsyncExtractionJobDto?> GetAsync(Guid jobId, CancellationToken ct)
    {
        var ownerId = currentUser.UserId ?? throw new SecurityException("Authenticated owner required.");
        var job = await context.MaterialExtractionJobs
            .Where(candidate => candidate.Id == jobId && candidate.OwnerUserId == ownerId)
            .FirstOrDefaultAsync(ct);
        return job == null ? null : await ToDto(job, ct);
    }

    public async Task<List<AsyncExtractionJobDto>> ListAsync(Guid? projectId, CancellationToken ct)
    {
        var ownerId = currentUser.UserId ?? throw new SecurityException("Authenticated owner required.");
        if (projectId is Guid id)
        {
            var project = await context.Projects
                .Where(candidate => candidate.Id == id)
                .FirstOrDefaultAsync(ct);
            if (project == null || project.OwnerUserId != ownerId)
                throw new SecurityException("Projeto indisponível para este usuário.");
        }

        var jobs = await context.MaterialExtractionJobs
            .Where(job => job.OwnerUserId == ownerId &&
                (projectId == null ? job.ProjectId == null : job.ProjectId == projectId))
            .OrderByDescending(job => job.CreatedAt)
            .Take(50)
            .ToListAsync(ct);

        var result = new List<AsyncExtractionJobDto>();
        foreach (var job in jobs)
            result.Add(await ToDto(job, ct));
        return result;
    }

    private async Task<AsyncExtractionJobDto> ToDto(MaterialExtractionJob job, CancellationToken ct)
    {
        var units = await context.MaterialExtractionUnits
            .Where(unit => unit.JobId == job.Id)
            .OrderBy(unit => unit.CreatedAt)
            .Select(unit => new
            {
                unit.Id, unit.FileName, unit.Category, unit.Status, unit.Attempts,
                unit.MaxAttempts, unit.StartedAt, unit.CompletedAt, unit.ErrorCode
            })
            .ToListAsync(ct);
        var completed = units.Count(unit => unit.Status == MaterialExtractionUnitStatus.Completed);
        var failed = units.Count(unit => unit.Status == MaterialExtractionUnitStatus.Failed);
        var progress = units.Count == 0 ? 0 : (int)Math.Round(completed * 100d / units.Count);

        MaterialReport? report = null;
        if (!string.IsNullOrWhiteSpace(job.ResultJson))
        {
            try { report = JsonSerializer.Deserialize<MaterialReport>(job.ResultJson); }
            catch (JsonException) { report = null; }
        }

        DateTime? estimatedCompletion = null;
        if (job.AverageUnitMilliseconds is decimal average && average > 0)
        {
            var remaining = units.Count(unit =>
                unit.Status == MaterialExtractionUnitStatus.Queued ||
                unit.Status == MaterialExtractionUnitStatus.Processing);
            estimatedCompletion = DateTime.UtcNow.AddMilliseconds((double)average * remaining);
        }

        return new AsyncExtractionJobDto(
            job.Id,
            job.Status.ToString().ToLowerInvariant(),
            job.CreatedAt,
            units.Count,
            completed,
            failed,
            progress,
            estimatedCompletion,
            job.ResultPendingReview,
            report,
            units.Select(unit => new AsyncExtractionUnitDto(
                unit.Id,
                unit.FileName,
                unit.Category,
                unit.Status.ToString().ToLowerInvariant(),
                unit.Attempts,
                unit.MaxAttempts,
                unit.StartedAt,
                unit.CompletedAt,
                unit.ErrorCode)).ToList());
    }

    private static List<AsyncExtractionInputFile> Prepare(IReadOnlyList<AsyncExtractionInputFile> files)
    {
        var used = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        return files.Select(file =>
        {
            var original = file.FileName.Split('/', '\\')[^1];
            var clean = new string(original.Select(c =>
                char.IsControl(c) || "<>:\"|?*".Contains(c) ? '_' : c).ToArray()).Trim();
            if (clean.Length == 0) clean = "arquivo";
            if (clean.Length > 200) clean = clean[^200..];
            var contentType = DetectContentType(file.Content)
                ?? throw new ArgumentException($"\"{original}\" não é um PDF, PNG, JPEG ou WebP válido.");

            var name = clean;
            for (var copy = 2; !used.Add(name); copy++)
                name = $"{Path.GetFileNameWithoutExtension(clean)} ({copy}){Path.GetExtension(clean)}";
            return file with { FileName = name, ContentType = contentType };
        }).ToList();
    }

    private static string Sha256(byte[] content)
    {
        Span<byte> hash = stackalloc byte[32];
        SHA256.HashData(content, hash);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static string? DetectContentType(byte[] content)
    {
        var bytes = content.AsSpan();
        if (bytes.StartsWith("%PDF-"u8)) return "application/pdf";
        if (bytes.StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47 })) return "image/png";
        if (bytes.StartsWith(new byte[] { 0xFF, 0xD8, 0xFF })) return "image/jpeg";
        if (bytes.Length >= 12 && bytes.StartsWith("RIFF"u8) && bytes[8..12].SequenceEqual("WEBP"u8))
            return "image/webp";
        return null;
    }
}
