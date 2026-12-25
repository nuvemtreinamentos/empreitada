using BuildTrack.Domain.Common;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Domain.Entities;

public class Project : BaseEntity
{
    public Guid OrganizationId { get; set; }
    public Organization? Organization { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? State { get; set; }
    public ProjectStatus Status { get; set; } = ProjectStatus.Planning;
    public DateOnly? StartDate { get; set; }
    public DateOnly? TargetCompletionDate { get; set; }
    public decimal Budget { get; set; }
    public string Currency { get; set; } = "BRL";
    public decimal? TotalAreaM2 { get; set; }
    public string? CubRegionalCode { get; set; }

    public ICollection<Milestone> Milestones { get; set; } = new List<Milestone>();
    public ICollection<SitePhoto> SitePhotos { get; set; } = new List<SitePhoto>();
    public ICollection<MaterialItem> MaterialItems { get; set; } = new List<MaterialItem>();
    public ICollection<CrewAllocation> CrewAllocations { get; set; } = new List<CrewAllocation>();
    public ICollection<MessageDraft> MessageDrafts { get; set; } = new List<MessageDraft>();
    public ICollection<MaterialExtractionJob> MaterialExtractionJobs { get; set; } = new List<MaterialExtractionJob>();
}

public class Milestone : BaseEntity
{
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int SequenceOrder { get; set; } = 1;
    public decimal WeightPercentage { get; set; }
    public decimal ProgressPercentage { get; set; }
    public MilestoneStatus Status { get; set; } = MilestoneStatus.Pending;
    public DateOnly? TargetStartDate { get; set; }
    public DateOnly? TargetEndDate { get; set; }
    public DateOnly? ActualStartDate { get; set; }
    public DateOnly? ActualEndDate { get; set; }

    public ICollection<ProjectTask> Tasks { get; set; } = new List<ProjectTask>();
    public ICollection<SitePhoto> SitePhotos { get; set; } = new List<SitePhoto>();
    public ICollection<MaterialItem> MaterialItems { get; set; } = new List<MaterialItem>();
}

public class ProjectTask : BaseEntity
{
    public Guid MilestoneId { get; set; }
    public Milestone? Milestone { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Enums.TaskStatus Status { get; set; } = Enums.TaskStatus.Todo;
    public decimal EstimatedHours { get; set; }
    public decimal ActualHours { get; set; }
    public int DurationDays { get; set; } = 1;
    public Guid? PredecessorTaskId { get; set; }
    public DateOnly? EarlyStart { get; set; }
    public DateOnly? EarlyFinish { get; set; }
    public DateOnly? LateStart { get; set; }
    public DateOnly? LateFinish { get; set; }
    public int TotalSlackDays { get; set; } = 0;
    public bool IsCritical { get; set; } = false;
}
