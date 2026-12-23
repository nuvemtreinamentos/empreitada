using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.UserData;

namespace BuildTrack.Application.Snapshots;

public class SnapshotService : ISnapshotService
{
    private readonly UserDataRepository _documents;
    private readonly ICurrentUser? _currentUser;

    public SnapshotService(UserDataRepository documents, ICurrentUser? currentUser = null)
    {
        _documents = documents;
        _currentUser = currentUser;
    }

    private Guid RequireUserId()
    {
        if (_currentUser?.UserId is not Guid userId || userId == Guid.Empty)
            throw new UnauthorizedAccessException("An authenticated user is required.");
        return userId;
    }

    public async Task<List<ProjectSnapshotDto>> GetSnapshotsByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        RequireUserId();
        return (await _documents.ListAsync($"server:snapshot:{projectId}:", ct))
            .Select(d => JsonSerializer.Deserialize<ProjectSnapshotDto>(d.Value)!).OrderBy(s => s.Date).ToList();
    }

    public async Task<ProjectSnapshotDto?> GetSnapshotByIdAsync(Guid snapshotId, CancellationToken ct = default)
    {
        RequireUserId();
        var document = (await _documents.ListAsync("server:snapshot:", ct)).FirstOrDefault(d => d.Key.EndsWith($":{snapshotId}"));
        return document == null ? null : JsonSerializer.Deserialize<ProjectSnapshotDto>(document.Value);
    }

    public async Task<ProjectSnapshotDto> CreateSnapshotAsync(CreateSnapshotRequest request, CancellationToken ct = default)
    {
        RequireUserId();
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

        await _documents.PutAsync($"server:snapshot:{request.ProjectId}:{snapshot.Id}", JsonSerializer.Serialize(snapshot), null, ct);
        return CopySnapshot(snapshot);
    }

    public async Task<bool> DeleteSnapshotAsync(Guid snapshotId, CancellationToken ct = default)
    {
        RequireUserId();
        var document = (await _documents.ListAsync("server:snapshot:", ct)).FirstOrDefault(d => d.Key.EndsWith($":{snapshotId}"));
        if (document == null) return false;
        await _documents.DeleteAsync(document.Key, document.Revision, ct);
        return true;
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
