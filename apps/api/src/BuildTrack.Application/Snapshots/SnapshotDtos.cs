namespace BuildTrack.Application.Snapshots;

public record ProjectSnapshotDto(
    Guid Id,
    Guid ProjectId,
    string Title,
    DateTime Date,
    string MilestoneName,
    decimal OverallProgressPercent,
    decimal ProgressDelta,
    string PhotoUrl,
    string Observations,
    List<string> DetectedElements,
    List<string> SafetyItems,
    string? ContractorNotes,
    bool ClientApproved,
    DateTime CreatedAt
);

public record CreateSnapshotRequest(
    Guid ProjectId,
    string Title,
    DateTime? Date,
    string MilestoneName,
    decimal OverallProgressPercent,
    decimal ProgressDelta,
    string PhotoUrl,
    string? Observations,
    List<string>? DetectedElements,
    List<string>? SafetyItems,
    string? ContractorNotes
);

public record SnapshotComparisonDto(
    ProjectSnapshotDto BaselineSnapshot,
    ProjectSnapshotDto ComparisonSnapshot,
    decimal ProgressDifference,
    int DaysBetween,
    List<string> AdvancedMilestones,
    string SummaryNotes
);
