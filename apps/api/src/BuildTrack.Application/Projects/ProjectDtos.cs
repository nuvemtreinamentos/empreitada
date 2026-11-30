using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Application.Projects;

public record ProjectSummaryDto(
    Guid Id,
    Guid OrganizationId,
    string Name,
    string? Description,
    string? City,
    string? State,
    ProjectStatus Status,
    decimal Budget,
    string Currency,
    decimal? TotalAreaM2,
    decimal OverallProgressPercentage,
    int MilestoneCount
);

public record CreateProjectRequest(
    Guid OrganizationId,
    string Name,
    string? Description,
    string? Address,
    string? City,
    string? State,
    decimal Budget,
    string Currency = "BRL",
    decimal? TotalAreaM2 = null,
    string? CubRegionalCode = null,
    DateOnly? StartDate = null,
    DateOnly? TargetCompletionDate = null
);

public record UpdateProjectRequest(
    string Name,
    string? Description,
    ProjectStatus Status,
    decimal Budget,
    DateOnly? TargetCompletionDate
);

public record MilestoneDto(
    Guid Id,
    Guid ProjectId,
    string Name,
    string? Description,
    int SequenceOrder,
    decimal WeightPercentage,
    decimal ProgressPercentage,
    MilestoneStatus Status,
    DateOnly? TargetStartDate,
    DateOnly? TargetEndDate
);
