using BuildTrack.Domain.Common;

namespace BuildTrack.Domain.Entities;

public class Trade : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public decimal StandardHourlyRate { get; set; }

    public ICollection<CrewMember> CrewMembers { get; set; } = new List<CrewMember>();
}

public class CrewMember : BaseEntity
{
    public Guid OrganizationId { get; set; }
    public Organization? Organization { get; set; }
    public Guid TradeId { get; set; }
    public Trade? Trade { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? DocumentCpf { get; set; }
    public string? Phone { get; set; }
    public decimal HourlyRate { get; set; }
    public bool Active { get; set; } = true;
    public bool Nr18Certified { get; set; } = true;
    public bool Nr35Certified { get; set; } = false; // Work at height
    public DateOnly? MedicalExamValidUntil { get; set; } // ASO / NR-7
    public bool HasSafetyBlock => !Nr18Certified || (MedicalExamValidUntil.HasValue && MedicalExamValidUntil.Value < DateOnly.FromDateTime(DateTime.UtcNow));

    public ICollection<CrewAllocation> Allocations { get; set; } = new List<CrewAllocation>();
}

public class CrewAllocation : BaseEntity
{
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid MilestoneId { get; set; }
    public Milestone? Milestone { get; set; }
    public Guid CrewMemberId { get; set; }
    public CrewMember? CrewMember { get; set; }
    public DateOnly AllocatedDate { get; set; }
    public decimal HoursPlanned { get; set; } = 8.0m;
    public decimal? HoursWorked { get; set; }
}
