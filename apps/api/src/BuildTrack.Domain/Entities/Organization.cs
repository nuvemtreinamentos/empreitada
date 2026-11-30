using BuildTrack.Domain.Common;

namespace BuildTrack.Domain.Entities;

public class Organization : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? DocumentCnpj { get; set; }

    public ICollection<OrganizationMember> Members { get; set; } = new List<OrganizationMember>();
    public ICollection<Project> Projects { get; set; } = new List<Project>();
    public ICollection<Supplier> Suppliers { get; set; } = new List<Supplier>();
    public ICollection<CrewMember> CrewMembers { get; set; } = new List<CrewMember>();
    public ICollection<BaselinePriceList> BaselinePriceLists { get; set; } = new List<BaselinePriceList>();
}

public class OrganizationMember : BaseEntity
{
    public Guid OrganizationId { get; set; }
    public Organization? Organization { get; set; }
    public Guid UserId { get; set; }
    public string Role { get; set; } = "member"; // owner, admin, member, viewer
}
