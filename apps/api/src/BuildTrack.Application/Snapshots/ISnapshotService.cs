namespace BuildTrack.Application.Snapshots;

public interface ISnapshotService
{
    Task<List<ProjectSnapshotDto>> GetSnapshotsByProjectAsync(Guid projectId, CancellationToken ct = default);
    Task<ProjectSnapshotDto?> GetSnapshotByIdAsync(Guid snapshotId, CancellationToken ct = default);
    Task<ProjectSnapshotDto> CreateSnapshotAsync(CreateSnapshotRequest request, CancellationToken ct = default);
    Task<bool> DeleteSnapshotAsync(Guid snapshotId, CancellationToken ct = default);
    Task<SnapshotComparisonDto?> CompareSnapshotsAsync(Guid baselineId, Guid comparisonId, CancellationToken ct = default);
}
