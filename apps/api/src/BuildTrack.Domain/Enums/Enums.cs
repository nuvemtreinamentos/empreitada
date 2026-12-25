namespace BuildTrack.Domain.Enums;

public enum ProjectStatus
{
    Draft,
    Planning,
    InProgress,
    Paused,
    Completed,
    Archived
}

public enum MilestoneStatus
{
    Pending,
    InProgress,
    Completed,
    Delayed,
    Blocked
}

public enum TaskStatus
{
    Todo,
    InProgress,
    UnderReview,
    Done,
    Blocked
}

public enum PriceIndexType
{
    Sinapi,
    Cub,
    Custom
}

public enum PhotoAnalysisStatus
{
    Pending,
    Processing,
    Completed,
    Failed
}

public enum MaterialItemStatus
{
    Needed,
    Quoting,
    Ordered,
    Received,
    Depleted
}

public enum MessageChannelType
{
    Email,
    WhatsApp
}

public enum MessageStatus
{
    Draft,
    PendingApproval,
    Approved,
    Sent,
    Delivered,
    Failed,
    Rejected
}

public enum MaterialExtractionJobStatus
{
    Queued,
    Processing,
    Completed,
    Partial,
    Failed
}

public enum MaterialExtractionUnitStatus
{
    Queued,
    Processing,
    Completed,
    Failed
}
