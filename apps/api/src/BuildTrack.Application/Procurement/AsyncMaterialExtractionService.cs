using System.Security.Cryptography;
using System.Security;
using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Application.Procurement;

public record AsyncExtractionInputFile(string FileName, string Category, string ContentType, byte[] Content);

public record AsyncExtractionContext(Guid? ProjectId, string? ProjectName, string? Typology, double? TotalAreaM2, int? FloorsCount);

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
    ICurrentUser currentUser)
{
    public const int MaxFiles = 20;
    public const long MaxTotalBytes = 100 * 1024 * 1024;
    public const string PromptVersion = "material-extraction-v3-single-unit";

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
        var projectKey = extractionContext.ProjectId?.ToString("D") ?? "wizard";
        var existingUnits = await context.MaterialExtractionUnits
            .Include(unit => unit.Job)
            .Where(unit => unit.OwnerUserId == ownerId)
            .ToListAsync(ct);
        var existingUnitHashes = existingUnits
            .Where(unit =>
                unit.Job.PromptVersion == PromptVersion &&
                unit.Job.ProjectId == extractionContext.ProjectId)
            .Select(unit => unit.IdempotencyHash)
            .ToHashSet(StringComparer.Ordinal);

        prepared = prepared
            .Where(file =>
            {
                var unitHash = Sha256(System.Text.Encoding.UTF8.GetBytes(
                    $"{projectKey}\n{PromptVersion}\n{Sha256(file.Content)}"));
                return existingUnitHashes.Add(unitHash);
            })
            .ToList();
        if (prepared.Count == 0)
        {
            var latest = await context.MaterialExtractionJobs
                .Where(job => job.OwnerUserId == ownerId &&
                    job.ProjectId == extractionContext.ProjectId &&
                    job.PromptVersion == PromptVersion)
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

        context.MaterialExtractionJobs.Add(job);
        foreach (var file in prepared)
        {
            context.MaterialExtractionUnits.Add(new MaterialExtractionUnit
            {
                JobId = job.Id,
                Job = job,
                OwnerUserId = ownerId,
                FileName = file.FileName,
                Category = file.Category,
                ContentType = file.ContentType,
                StorageReference = string.Empty,
                FileHash = Sha256(file.Content),
                IdempotencyHash = Sha256(System.Text.Encoding.UTF8.GetBytes(
                    $"{projectKey}\n{PromptVersion}\n{Sha256(file.Content)}")),
                FileData = file.Content,
                Status = MaterialExtractionUnitStatus.Queued,
                Attempts = 0,
                MaxAttempts = 3,
                NextAttemptAt = DateTime.UtcNow
            });
        }

        await context.SaveChangesAsync(ct);
        return await ToDto(job, ct);
    }

    public async Task<AsyncExtractionJobDto?> GetAsync(Guid jobId, CancellationToken ct)
    {
        var ownerId = currentUser.UserId ?? throw new SecurityException("Authenticated owner required.");
        var job = await context.MaterialExtractionJobs
            .Where(candidate => candidate.Id == jobId && candidate.OwnerUserId == ownerId)
            .Include(candidate => candidate.Units)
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
            .Include(job => job.Units)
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
