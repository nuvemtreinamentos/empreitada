using BuildTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Application.Common.Interfaces;

public interface IApplicationDbContext
{
    DbSet<UserDataDocument> UserDataDocuments { get; }
    DbSet<LegacyQuarantine> LegacyQuarantines { get; }
    DbSet<Organization> Organizations { get; }
    DbSet<OrganizationMember> OrganizationMembers { get; }
    DbSet<Project> Projects { get; }
    DbSet<Milestone> Milestones { get; }
    DbSet<ProjectTask> ProjectTasks { get; }
    DbSet<BaselinePriceList> BaselinePriceLists { get; }
    DbSet<BaselinePriceItem> BaselinePriceItems { get; }
    DbSet<SitePhoto> SitePhotos { get; }
    DbSet<PhotoAnalysis> PhotoAnalyses { get; }
    DbSet<MaterialItem> MaterialItems { get; }
    DbSet<Supplier> Suppliers { get; }
    DbSet<SupplierQuote> SupplierQuotes { get; }
    DbSet<Trade> Trades { get; }
    DbSet<CrewMember> CrewMembers { get; }
    DbSet<CrewAllocation> CrewAllocations { get; }
    DbSet<MessageDraft> MessageDrafts { get; }
    DbSet<MaterialExtractionJob> MaterialExtractionJobs { get; }
    DbSet<MaterialExtractionUnit> MaterialExtractionUnits { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
