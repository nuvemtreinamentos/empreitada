using System.Collections.Concurrent;

namespace BuildTrack.Application.Snapshots;

public class SnapshotService : ISnapshotService
{
    private static readonly ConcurrentDictionary<Guid, List<ProjectSnapshotDto>> _store = new();

    public Task<List<ProjectSnapshotDto>> GetSnapshotsByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        if (!_store.TryGetValue(projectId, out var list))
        {
            list = new List<ProjectSnapshotDto>();
            _store.TryAdd(projectId, list);
        }

        var ordered = list.OrderBy(s => s.Date).ToList();
        return Task.FromResult(ordered);
    }

    public Task<ProjectSnapshotDto?> GetSnapshotByIdAsync(Guid snapshotId, CancellationToken ct = default)
    {
        foreach (var list in _store.Values)
        {
            var match = list.FirstOrDefault(s => s.Id == snapshotId);
            if (match != null) return Task.FromResult<ProjectSnapshotDto?>(match);
        }

        return Task.FromResult<ProjectSnapshotDto?>(null);
    }

    public Task<ProjectSnapshotDto> CreateSnapshotAsync(CreateSnapshotRequest request, CancellationToken ct = default)
    {
        var snapshot = new ProjectSnapshotDto(
            Id: Guid.NewGuid(),
            ProjectId: request.ProjectId,
            Title: request.Title,
            Date: request.Date ?? DateTime.UtcNow,
            MilestoneName: request.MilestoneName,
            OverallProgressPercent: request.OverallProgressPercent,
            ProgressDelta: request.ProgressDelta,
            PhotoUrl: request.PhotoUrl,
            Observations: request.Observations ?? "Medição e registro fotográfico de acompanhamento de obra.",
            DetectedElements: request.DetectedElements ?? new List<string> { "Alvenaria", "Estrutura", "EPI" },
            SafetyItems: request.SafetyItems ?? new List<string> { "Capacete", "Bota", "Linha de Vida" },
            ContractorNotes: request.ContractorNotes,
            ClientApproved: true,
            CreatedAt: DateTime.UtcNow
        );

        _store.AddOrUpdate(
            request.ProjectId,
            _ => new List<ProjectSnapshotDto> { snapshot },
            (_, existing) =>
            {
                lock (existing)
                {
                    existing.Add(snapshot);
                    return existing;
                }
            }
        );

        return Task.FromResult(snapshot);
    }

    public Task<bool> DeleteSnapshotAsync(Guid snapshotId, CancellationToken ct = default)
    {
        foreach (var key in _store.Keys)
        {
            if (_store.TryGetValue(key, out var list))
            {
                lock (list)
                {
                    var count = list.RemoveAll(s => s.Id == snapshotId);
                    if (count > 0) return Task.FromResult(true);
                }
            }
        }

        return Task.FromResult(false);
    }

    public async Task<SnapshotComparisonDto?> CompareSnapshotsAsync(Guid baselineId, Guid comparisonId, CancellationToken ct = default)
    {
        var baseline = await GetSnapshotByIdAsync(baselineId, ct);
        var comparison = await GetSnapshotByIdAsync(comparisonId, ct);

        if (baseline == null || comparison == null) return null;

        // Ensure chronological order
        if (baseline.Date > comparison.Date)
        {
            (baseline, comparison) = (comparison, baseline);
        }

        var progressDiff = comparison.OverallProgressPercent - baseline.OverallProgressPercent;
        var days = Math.Max(1, (int)(comparison.Date - baseline.Date).TotalDays);

        var advancedMilestones = new List<string>();
        if (baseline.MilestoneName != comparison.MilestoneName)
        {
            advancedMilestones.Add($"{baseline.MilestoneName} → {comparison.MilestoneName}");
        }
        else
        {
            advancedMilestones.Add(comparison.MilestoneName);
        }

        var summary = $"Evolução física de +{progressDiff:F1}% em {days} dias ({baseline.Date:dd/MM/yyyy} a {comparison.Date:dd/MM/yyyy}). Avanço observado em {comparison.MilestoneName}.";

        return new SnapshotComparisonDto(
            BaselineSnapshot: baseline,
            ComparisonSnapshot: comparison,
            ProgressDifference: progressDiff,
            DaysBetween: days,
            AdvancedMilestones: advancedMilestones,
            SummaryNotes: summary
        );
    }
}
