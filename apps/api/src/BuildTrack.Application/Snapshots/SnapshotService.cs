using System.Collections.Concurrent;
using BuildTrack.Application.Common.Interfaces;

namespace BuildTrack.Application.Snapshots;

public class SnapshotService : ISnapshotService
{
    private static readonly ConcurrentDictionary<(Guid UserId, Guid ProjectId), List<ProjectSnapshotDto>> _store = new();
    private readonly ICurrentUser? _currentUser;

    public SnapshotService(ICurrentUser? currentUser = null)
    {
        _currentUser = currentUser;
    }

    private Guid RequireUserId()
    {
        if (_currentUser?.UserId is not Guid userId || userId == Guid.Empty)
            throw new UnauthorizedAccessException("An authenticated user is required.");
        return userId;
    }

    public Task<List<ProjectSnapshotDto>> GetSnapshotsByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        var list = _store.GetOrAdd((RequireUserId(), projectId), _ => new List<ProjectSnapshotDto>());
        lock (list)
        {
            return Task.FromResult(list.OrderBy(s => s.Date).Select(CopySnapshot).ToList());
        }
    }

    public Task<ProjectSnapshotDto?> GetSnapshotByIdAsync(Guid snapshotId, CancellationToken ct = default)
    {
        var userId = RequireUserId();
        foreach (var entry in _store.Where(entry => entry.Key.UserId == userId))
        {
            lock (entry.Value)
            {
                var match = entry.Value.FirstOrDefault(s => s.Id == snapshotId);
                if (match != null) return Task.FromResult<ProjectSnapshotDto?>(CopySnapshot(match));
            }
        }

        return Task.FromResult<ProjectSnapshotDto?>(null);
    }

    public Task<ProjectSnapshotDto> CreateSnapshotAsync(CreateSnapshotRequest request, CancellationToken ct = default)
    {
        var userId = RequireUserId();
        var snapshot = new ProjectSnapshotDto(
            Id: Guid.NewGuid(),
            ProjectId: request.ProjectId,
            Title: request.Title,
            Date: request.Date ?? DateTime.UtcNow,
            MilestoneName: request.MilestoneName,
            OverallProgressPercent: request.OverallProgressPercent,
            ProgressDelta: request.ProgressDelta,
            PhotoUrl: request.PhotoUrl,
            Observations: request.Observations ?? string.Empty,
            DetectedElements: request.DetectedElements?.ToList() ?? new List<string>(),
            SafetyItems: request.SafetyItems?.ToList() ?? new List<string>(),
            ContractorNotes: request.ContractorNotes,
            ClientApproved: false,
            CreatedAt: DateTime.UtcNow
        );

        _store.AddOrUpdate(
            (userId, request.ProjectId),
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

        return Task.FromResult(CopySnapshot(snapshot));
    }

    public Task<bool> DeleteSnapshotAsync(Guid snapshotId, CancellationToken ct = default)
    {
        var userId = RequireUserId();
        foreach (var key in _store.Keys.Where(key => key.UserId == userId))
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

        if (baseline == null || comparison == null || baseline.ProjectId != comparison.ProjectId) return null;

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

        var summary = $"Variação do progresso registrado de {progressDiff:+0.0;-0.0;0.0}% em {days} dias ({baseline.Date:dd/MM/yyyy} a {comparison.Date:dd/MM/yyyy}), com base nos valores informados. Marco registrado: {comparison.MilestoneName}.";

        return new SnapshotComparisonDto(
            BaselineSnapshot: baseline,
            ComparisonSnapshot: comparison,
            ProgressDifference: progressDiff,
            DaysBetween: days,
            AdvancedMilestones: advancedMilestones,
            SummaryNotes: summary
        );
    }

    private static ProjectSnapshotDto CopySnapshot(ProjectSnapshotDto snapshot) => snapshot with
    {
        DetectedElements = snapshot.DetectedElements.ToList(),
        SafetyItems = snapshot.SafetyItems.ToList()
    };
}
