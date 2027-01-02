using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Common;
using System.Linq.Expressions;
using System.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using System.Text.RegularExpressions;

namespace BuildTrack.Infrastructure.Persistence;

public class ApplicationDbContext : DbContext, IApplicationDbContext
{
    private readonly ICurrentUser? _currentUser;
    public Guid? CurrentUserId => _currentUser?.UserId;

    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options, ICurrentUser? currentUser = null)
        : base(options)
    {
        _currentUser = currentUser;
    }

    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<UserDataDocument> UserDataDocuments => Set<UserDataDocument>();
    public DbSet<LegacyQuarantine> LegacyQuarantines => Set<LegacyQuarantine>();
    public DbSet<OrganizationMember> OrganizationMembers => Set<OrganizationMember>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<Milestone> Milestones => Set<Milestone>();
    public DbSet<ProjectTask> ProjectTasks => Set<ProjectTask>();
    public DbSet<BaselinePriceList> BaselinePriceLists => Set<BaselinePriceList>();
    public DbSet<BaselinePriceItem> BaselinePriceItems => Set<BaselinePriceItem>();
    public DbSet<SitePhoto> SitePhotos => Set<SitePhoto>();
    public DbSet<PhotoAnalysis> PhotoAnalyses => Set<PhotoAnalysis>();
    public DbSet<MaterialItem> MaterialItems => Set<MaterialItem>();
    public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<SupplierQuote> SupplierQuotes => Set<SupplierQuote>();
    public DbSet<Trade> Trades => Set<Trade>();
    public DbSet<CrewMember> CrewMembers => Set<CrewMember>();
    public DbSet<CrewAllocation> CrewAllocations => Set<CrewAllocation>();
    public DbSet<MessageDraft> MessageDrafts => Set<MessageDraft>();
    public DbSet<MaterialExtractionJob> MaterialExtractionJobs => Set<MaterialExtractionJob>();
    public DbSet<MaterialExtractionUnit> MaterialExtractionUnits => Set<MaterialExtractionUnit>();

    public DbSet<CatalogSinapiPrice> CatalogSinapiPrices => Set<CatalogSinapiPrice>();
    public DbSet<CatalogProduct> CatalogProducts => Set<CatalogProduct>();
    public DbSet<CatalogProposal> CatalogProposals => Set<CatalogProposal>();
    public DbSet<CatalogMaterialLink> CatalogMaterialLinks => Set<CatalogMaterialLink>();
    public DbSet<CatalogPending> CatalogPendings => Set<CatalogPending>();

    private void MapCatalog(ModelBuilder builder)
    {
        builder.Entity<CatalogSinapiPrice>().ToTable("catalog_sinapi_prices");
        builder.Entity<CatalogSinapiPrice>().HasIndex(p => new { p.ReferenceMonth, p.Code }).IsUnique();
        builder.Entity<CatalogProduct>().ToTable("catalog_products");
        builder.Entity<CatalogProduct>().HasIndex(p => p.SinapiCode).IsUnique();
        builder.Entity<CatalogProposal>().ToTable("catalog_proposals");
        builder.Entity<CatalogProposal>().HasIndex(p => p.DedupeKey).IsUnique();
        builder.Entity<CatalogMaterialLink>().ToTable("catalog_material_links");
        builder.Entity<CatalogMaterialLink>().HasIndex(p => p.MaterialKey).IsUnique();
        builder.Entity<CatalogPending>().ToTable("catalog_pendings");
        builder.Entity<CatalogPending>().HasIndex(p => p.DedupeKey).IsUnique();
        MapJson<CatalogSinapiPrice>(builder, nameof(CatalogSinapiPrice.PricesByUfJson), "prices_by_uf");
        MapJson<CatalogProposal>(builder, nameof(CatalogProposal.PayloadJson), "payload");
        MapJson<CatalogPending>(builder, nameof(CatalogPending.ContextJson), "context");

        foreach (var entity in builder.Model.GetEntityTypes().Where(e => typeof(CatalogEntity).IsAssignableFrom(e.ClrType)))
        {
            foreach (var property in entity.GetProperties())
                if (property.GetColumnName() == property.Name)
                    property.SetColumnName(ToSnakeCase(property.Name));
            builder.Entity(entity.ClrType).Property(nameof(CatalogEntity.Id)).HasDefaultValueSql("gen_random_uuid()");
            builder.Entity(entity.ClrType).Property(nameof(CatalogEntity.CreatedAt)).HasDefaultValueSql("now()");
            builder.Entity(entity.ClrType).Property(nameof(CatalogEntity.UpdatedAt)).HasDefaultValueSql("now()");
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema("public");
        modelBuilder.Entity<UserDataDocument>().ToTable("user_data_documents");
        modelBuilder.Entity<UserDataDocument>().HasIndex(document => new { document.OwnerUserId, document.Key }).IsUnique();
        modelBuilder.Entity<UserDataDocument>().Property(document => document.Revision).HasDefaultValueSql("gen_random_uuid()").IsConcurrencyToken();
        modelBuilder.Entity<LegacyQuarantine>().ToTable("legacy_quarantines");
        modelBuilder.Entity<LegacyQuarantine>().HasIndex(document => new { document.SubmitterUserId, document.ContentHash })
            .HasDatabaseName("IX_legacy_quarantines_submitter_user_id_content_hash").IsUnique();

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
        modelBuilder.Entity<MaterialItem>().ToTable("material_items");
        modelBuilder.Entity<Supplier>().ToTable("suppliers");
        modelBuilder.Entity<SupplierQuote>().ToTable("supplier_quotes");
        modelBuilder.Entity<Trade>().ToTable("trades");
        modelBuilder.Entity<CrewMember>().ToTable("crew_members");
        modelBuilder.Entity<CrewAllocation>().ToTable("crew_allocations");
        modelBuilder.Entity<MessageDraft>().ToTable("message_drafts");
        modelBuilder.Entity<MaterialExtractionJob>().ToTable("material_extraction_jobs");
        modelBuilder.Entity<MaterialExtractionUnit>().ToTable("material_extraction_units");

        modelBuilder.Entity<MaterialExtractionJob>()
            .HasOne(job => job.Project)
            .WithMany(project => project.MaterialExtractionJobs)
            .HasForeignKey(job => job.ProjectId)
            .OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<MaterialExtractionJob>()
            .HasIndex(job => new { job.OwnerUserId, job.IdempotencyHash })
            .IsUnique();
        modelBuilder.Entity<MaterialExtractionJob>()
            .HasIndex(job => new { job.OwnerUserId, job.Status, job.CreatedAt });

        modelBuilder.Entity<MaterialExtractionUnit>()
            .HasOne(unit => unit.Job)
            .WithMany(job => job.Units)
            .HasForeignKey(unit => unit.JobId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<MaterialExtractionUnit>()
            .HasIndex(unit => new { unit.Status, unit.NextAttemptAt });
        modelBuilder.Entity<MaterialExtractionUnit>()
            .HasIndex(unit => new { unit.OwnerUserId, unit.IdempotencyHash })
            .IsUnique();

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

        modelBuilder.Entity<MaterialItem>()
            .HasOne(b => b.Project)
            .WithMany(p => p.MaterialItems)
            .HasForeignKey(b => b.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<CrewAllocation>()
            .HasOne(c => c.Project)
            .WithMany(p => p.CrewAllocations)
            .HasForeignKey(c => c.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        MapJson<BaselinePriceItem>(modelBuilder, nameof(BaselinePriceItem.MetadataJson), "metadata");
        MapJson<PhotoAnalysis>(modelBuilder, nameof(PhotoAnalysis.DetectedElementsJson), "detected_elements");
        MapJson<PhotoAnalysis>(modelBuilder, nameof(PhotoAnalysis.DetectedTradesJson), "detected_trades");
        MapJson<PhotoAnalysis>(modelBuilder, nameof(PhotoAnalysis.SafetyIssuesJson), "safety_issues");
        MapJson<PhotoAnalysis>(modelBuilder, nameof(PhotoAnalysis.QualityIssuesJson), "quality_issues");
        MapJson<PhotoAnalysis>(modelBuilder, nameof(PhotoAnalysis.RecommendedActionsJson), "recommended_actions");
        MapJson<MessageDraft>(modelBuilder, nameof(MessageDraft.TemplateParamsJson), "template_params");
        MapCatalog(modelBuilder);
        MapJson<Supplier>(modelBuilder, nameof(Supplier.DetailsJson), "details");
        modelBuilder.Entity<Supplier>().HasIndex(supplier => new { supplier.OwnerUserId, supplier.ClientKey }).IsUnique();
        modelBuilder.Entity<Supplier>().HasOne(supplier => supplier.Organization).WithMany(organization => organization.Suppliers)
            .HasForeignKey(supplier => supplier.OrganizationId).OnDelete(DeleteBehavior.Cascade);

        foreach (var entity in modelBuilder.Model.GetEntityTypes().Where(entity => typeof(BaseEntity).IsAssignableFrom(entity.ClrType)))
        {
            foreach (var property in entity.GetProperties())
            {
                if (property.GetColumnName() == property.Name)
                    property.SetColumnName(ToSnakeCase(property.Name));
                if (property.ClrType.IsEnum)
                {
                    var converter = typeof(SnakeCaseEnumConverter<>).MakeGenericType(property.ClrType);
                    property.SetValueConverter((ValueConverter)Activator.CreateInstance(converter)!);
                }
            }
            modelBuilder.Entity(entity.ClrType).Property(nameof(BaseEntity.Id)).HasDefaultValueSql("gen_random_uuid()");
            modelBuilder.Entity(entity.ClrType).Property(nameof(BaseEntity.CreatedAt)).HasDefaultValueSql("now()");
            modelBuilder.Entity(entity.ClrType).Property(nameof(BaseEntity.UpdatedAt)).HasDefaultValueSql("now()");
            if (entity.ClrType != typeof(LegacyQuarantine))
                modelBuilder.Entity(entity.ClrType).Property(nameof(BaseEntity.OwnerUserId)).HasDefaultValueSql("auth.uid()");
            var parameter = Expression.Parameter(entity.ClrType, "entity");
            var owner = Expression.Property(parameter, nameof(BaseEntity.OwnerUserId));
            var user = Expression.Property(Expression.Constant(this), nameof(CurrentUserId));
            var allowed = Expression.AndAlso(
                Expression.NotEqual(user, Expression.Constant(null, typeof(Guid?))),
                Expression.Equal(owner, user));
            modelBuilder.Entity(entity.ClrType).Property(nameof(BaseEntity.OwnerUserId)).HasColumnName("owner_user_id");
            modelBuilder.Entity(entity.ClrType).HasQueryFilter(Expression.Lambda(
                entity.ClrType == typeof(LegacyQuarantine) ? Expression.Constant(false) : (Expression)allowed, parameter));
        }
    }

    private static void MapJson<TEntity>(ModelBuilder builder, string property, string column) where TEntity : class =>
        builder.Entity<TEntity>().Property<string>(property).HasColumnName(column).HasColumnType("jsonb");

    internal static string ToSnakeCase(string value) =>
        Regex.Replace(Regex.Replace(value, "([A-Z]+)([A-Z][a-z])", "$1_$2"), "([a-z0-9])([A-Z])", "$1_$2").ToLowerInvariant();

    private sealed class SnakeCaseEnumConverter<TEnum>() : ValueConverter<TEnum, string>(
        value => value.ToString() == "WhatsApp" ? "whatsapp" : ToSnakeCase(value.ToString()),
        value => Enum.Parse<TEnum>(value.Replace("_", ""), true)) where TEnum : struct, Enum;

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        EnforceOwnershipAsync(default).GetAwaiter().GetResult();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        await EnforceOwnershipAsync(cancellationToken);
        return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private async Task EnforceOwnershipAsync(CancellationToken cancellationToken)
    {
        // O catálogo não tem dono; quem pode alterá-lo é decidido pela API.
        if (ChangeTracker.Entries<CatalogEntity>().Any() && !ChangeTracker.Entries<BaseEntity>()
                .Any(entry => entry.State is not (EntityState.Unchanged or EntityState.Detached)))
            return;
        var user = CurrentUserId ?? throw new SecurityException("Authenticated owner required.");
        var entries = ChangeTracker.Entries<BaseEntity>()
            .Where(entry => entry.State is EntityState.Added or EntityState.Modified or EntityState.Deleted).ToArray();
        foreach (var entry in entries)
        {
            if (entry.Entity is LegacyQuarantine archive)
            {
                if (entry.State != EntityState.Added || archive.OwnerUserId != null || archive.SubmitterUserId != user)
                    throw new SecurityException("Legacy quarantine is an ownerless, append-only administrative archive.");
                continue;
            }
            if (entry.State == EntityState.Added)
            {
                if (entry.Entity.OwnerUserId is Guid owner && owner != user)
                    throw new SecurityException("Cannot create another user's data.");
                entry.Entity.OwnerUserId = user;
            }
            else if (entry.OriginalValues.GetValue<Guid?>(nameof(BaseEntity.OwnerUserId)) != user
                || entry.Entity.OwnerUserId != user)
                throw new SecurityException("Cannot modify another user's or unowned data.");
            if (entry.State is EntityState.Modified or EntityState.Deleted)
            {
                // Extraction units carry the whole file, so only their owner is read back.
                var persistedOwner = entry.Entity is MaterialExtractionUnit unit
                    ? await MaterialExtractionUnits.IgnoreQueryFilters()
                        .Where(candidate => candidate.Id == unit.Id)
                        .Select(candidate => candidate.OwnerUserId)
                        .FirstOrDefaultAsync(cancellationToken)
                    : (await entry.GetDatabaseValuesAsync(cancellationToken))?.GetValue<Guid?>(nameof(BaseEntity.OwnerUserId));
                if (persistedOwner != user)
                    throw new SecurityException("Persisted data does not belong to the authenticated user.");
            }

            foreach (var foreignKey in entry.Metadata.GetForeignKeys())
            {
                if (!typeof(BaseEntity).IsAssignableFrom(foreignKey.PrincipalEntityType.ClrType)) continue;
                var values = foreignKey.Properties.Select(property => entry.Property(property.Name).CurrentValue).ToArray();
                if (values.Any(value => value is null)) continue;
                var principal = await FindAsync(foreignKey.PrincipalEntityType.ClrType, values, cancellationToken);
                if (principal is not BaseEntity parent || parent.OwnerUserId != user)
                    throw new SecurityException("Referenced data does not belong to the authenticated user.");
            }
        }
    }
}
