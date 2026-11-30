using BuildTrack.Domain.Common;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Domain.Entities;

public class SitePhoto : BaseEntity
{
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid? MilestoneId { get; set; }
    public Milestone? Milestone { get; set; }
    public Guid UploadedBy { get; set; }
    public string StoragePath { get; set; } = string.Empty;
    public string? Caption { get; set; }
    public DateTime TakenAt { get; set; } = DateTime.UtcNow;
    public decimal? CapturedLatitude { get; set; }
    public decimal? CapturedLongitude { get; set; }

    public ICollection<PhotoAnalysis> Analyses { get; set; } = new List<PhotoAnalysis>();
}

public class PhotoAnalysis : BaseEntity
{
    public Guid SitePhotoId { get; set; }
    public SitePhoto? SitePhoto { get; set; }
    public PhotoAnalysisStatus Status { get; set; } = PhotoAnalysisStatus.Pending;
    public string? MilestoneDetected { get; set; }
    public decimal EstimatedProgressDelta { get; set; }
    public decimal OverallMilestoneProgress { get; set; }
    public string DetectedElementsJson { get; set; } = "[]";
    public string DetectedTradesJson { get; set; } = "[]";
    public string SafetyIssuesJson { get; set; } = "[]";
    public string QualityIssuesJson { get; set; } = "[]";
    public string RecommendedActionsJson { get; set; } = "[]";
    public decimal ModelConfidence { get; set; }
    public string? RawLlmResponse { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime? ProcessedAt { get; set; }
}
