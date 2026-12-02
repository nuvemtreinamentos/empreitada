using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Application.SitePhotos;

public record SitePhotoDto(
    Guid Id,
    Guid ProjectId,
    Guid? MilestoneId,
    string StoragePath,
    string? Caption,
    DateTime TakenAt,
    decimal? CapturedLatitude,
    decimal? CapturedLongitude
);

public record UploadPhotoRequest(
    Guid ProjectId,
    Guid? MilestoneId,
    string StoragePath,
    string? Caption,
    decimal? CapturedLatitude = null,
    decimal? CapturedLongitude = null
);

public record StructuredPhotoAnalysisLlmOutput(
    string MilestoneDetected,
    decimal EstimatedProgressDelta,
    decimal OverallMilestoneProgress,
    List<string> DetectedTrades,
    List<string> SafetyIssues,
    List<string> QualityIssues,
    List<string> RecommendedActions,
    decimal ModelConfidence,
    string? ScheduleDescription = null,
    decimal? StageProgressPercent = null,
    decimal? OverallProgressPercent = null,
    string? FormattedSummary = null
);

public record PhotoAnalysisDto(
    Guid Id,
    Guid SitePhotoId,
    PhotoAnalysisStatus Status,
    string? MilestoneDetected,
    decimal EstimatedProgressDelta,
    decimal OverallMilestoneProgress,
    List<DetectedElementDto> DetectedElements,
    List<string> DetectedTrades,
    List<string> SafetyIssues,
    List<string> QualityIssues,
    List<string> RecommendedActions,
    decimal ModelConfidence,
    string? ErrorMessage,
    DateTime? ProcessedAt,
    string? ScheduleDescription = null,
    decimal? StageProgressPercent = null,
    decimal? OverallProgressPercent = null,
    string? FormattedSummary = null
);

public record DirectPhotoAnalysisResult(
    bool Success,
    string ModelUsed,
    string MilestoneDetected,
    decimal EstimatedProgressDelta,
    decimal OverallMilestoneProgress,
    List<DetectedElementDto> DetectedElements,
    List<string> DetectedTrades,
    List<string> SafetyIssues,
    List<string> QualityIssues,
    List<string> RecommendedActions,
    decimal ModelConfidence,
    string? ErrorMessage,
    DateTime ProcessedAt,
    string? ScheduleDescription = null,
    decimal? StageProgressPercent = null,
    decimal? OverallProgressPercent = null,
    string? FormattedSummary = null
);
