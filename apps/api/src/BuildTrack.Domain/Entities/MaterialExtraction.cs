using BuildTrack.Domain.Common;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Domain.Entities;

public class MaterialExtractionJob : BaseEntity
{
    public Guid? ProjectId { get; set; }
    public Project? Project { get; set; }
    public string IdempotencyHash { get; set; } = string.Empty;
    public string PromptVersion { get; set; } = string.Empty;
    public MaterialExtractionJobStatus Status { get; set; } = MaterialExtractionJobStatus.Queued;
    public int TotalUnits { get; set; }
    public int CompletedUnits { get; set; }
    public int FailedUnits { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public decimal? AverageUnitMilliseconds { get; set; }
    public bool ResultPendingReview { get; set; } = true;
    public string? ResultJson { get; set; }
    public string? ErrorCode { get; set; }
    public ICollection<MaterialExtractionUnit> Units { get; set; } = new List<MaterialExtractionUnit>();
}

public class MaterialExtractionUnit : BaseEntity
{
    public Guid JobId { get; set; }
    public MaterialExtractionJob Job { get; set; } = null!;
    public string FileName { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string StorageReference { get; set; } = string.Empty;
    public string FileHash { get; set; } = string.Empty;
    public string IdempotencyHash { get; set; } = string.Empty;
    public byte[] FileData { get; set; } = [];
    public MaterialExtractionUnitStatus Status { get; set; } = MaterialExtractionUnitStatus.Queued;
    public int Attempts { get; set; }
    public int MaxAttempts { get; set; } = 3;
    public DateTime? NextAttemptAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public string? SessionId { get; set; }
    public string? FileIdsJson { get; set; }
    public string? ResultJson { get; set; }
    public string? ErrorCode { get; set; }
}
