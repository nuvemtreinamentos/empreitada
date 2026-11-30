using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Infrastructure.Persistence;

public class ApplicationDbContext : DbContext, IApplicationDbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<OrganizationMember> OrganizationMembers => Set<OrganizationMember>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<Milestone> Milestones => Set<Milestone>();
    public DbSet<ProjectTask> ProjectTasks => Set<ProjectTask>();
    public DbSet<BaselinePriceList> BaselinePriceLists => Set<BaselinePriceList>();
    public DbSet<BaselinePriceItem> BaselinePriceItems => Set<BaselinePriceItem>();
    public DbSet<SitePhoto> SitePhotos => Set<SitePhoto>();
    public DbSet<PhotoAnalysis> PhotoAnalyses => Set<PhotoAnalysis>();
    public DbSet<BomItem> BomItems => Set<BomItem>();
    public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<SupplierQuote> SupplierQuotes => Set<SupplierQuote>();
    public DbSet<Trade> Trades => Set<Trade>();
    public DbSet<CrewMember> CrewMembers => Set<CrewMember>();
    public DbSet<CrewAllocation> CrewAllocations => Set<CrewAllocation>();
    public DbSet<MessageDraft> MessageDrafts => Set<MessageDraft>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Map to lowercase postgres snake_case naming
        modelBuilder.Entity<Organization>().ToTable("organizations");
        modelBuilder.Entity<OrganizationMember>().ToTable("organization_members");
        modelBuilder.Entity<Project>().ToTable("projects");
        modelBuilder.Entity<Milestone>().ToTable("milestones");
        modelBuilder.Entity<ProjectTask>().ToTable("project_tasks");
        modelBuilder.Entity<BaselinePriceList>().ToTable("baseline_price_lists");
        modelBuilder.Entity<BaselinePriceItem>().ToTable("baseline_price_items");
        modelBuilder.Entity<SitePhoto>().ToTable("site_photos");
        modelBuilder.Entity<PhotoAnalysis>().ToTable("photo_analyses");
        modelBuilder.Entity<BomItem>().ToTable("bom_items");
        modelBuilder.Entity<Supplier>().ToTable("suppliers");
        modelBuilder.Entity<SupplierQuote>().ToTable("supplier_quotes");
        modelBuilder.Entity<Trade>().ToTable("trades");
        modelBuilder.Entity<CrewMember>().ToTable("crew_members");
        modelBuilder.Entity<CrewAllocation>().ToTable("crew_allocations");
        modelBuilder.Entity<MessageDraft>().ToTable("message_drafts");

        // Relationships & Constraints
        modelBuilder.Entity<Milestone>()
            .HasOne(m => m.Project)
            .WithMany(p => p.Milestones)
            .HasForeignKey(m => m.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<BaselinePriceItem>()
            .HasOne(b => b.PriceList)
            .WithMany(p => p.Items)
            .HasForeignKey(b => b.PriceListId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<PhotoAnalysis>()
            .HasOne(a => a.SitePhoto)
            .WithMany(p => p.Analyses)
            .HasForeignKey(a => a.SitePhotoId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<BomItem>()
            .HasOne(b => b.Project)
            .WithMany(p => p.BomItems)
            .HasForeignKey(b => b.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<CrewAllocation>()
            .HasOne(c => c.Project)
            .WithMany(p => p.CrewAllocations)
            .HasForeignKey(c => c.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
