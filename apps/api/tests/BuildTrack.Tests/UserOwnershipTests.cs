using System.Security;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Snapshots;
using BuildTrack.Application.UserData;
using BuildTrack.Domain.Entities;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace BuildTrack.Tests;

public class UserOwnershipTests
{
    private sealed class TestUser(Guid? id) : ICurrentUser { public Guid? UserId => id; }

    [Fact]
    public async Task QueriesSeparateUsersAndKeepUnownedLegacyRowsHidden()
    {
        var name = Guid.NewGuid().ToString();
        var root = new InMemoryDatabaseRoot();
        var a = Guid.NewGuid(); var b = Guid.NewGuid();
        using (var seed = new SeedContext(new DbContextOptionsBuilder<SeedContext>().UseInMemoryDatabase(name, root).Options))
        {
            seed.AddRange(new Organization { Name = "A", OwnerUserId = a },
                new Organization { Name = "B", OwnerUserId = b }, new Organization { Name = "Legacy" });
            await seed.SaveChangesAsync();
        }
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(name, root).Options;
        using var first = new ApplicationDbContext(options, new TestUser(a));
        using var second = new ApplicationDbContext(options, new TestUser(b));
        using var anonymous = new ApplicationDbContext(options, new TestUser(null));
        Assert.Equal("A", (await first.Organizations.SingleAsync()).Name);
        Assert.Equal("B", (await second.Organizations.SingleAsync()).Name);
        Assert.Empty(await anonymous.Organizations.ToListAsync());
    }

    [Fact]
    public async Task SavingAssignsOwnerAndRejectsForgedOwnerAndForeignReferences()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var a = Guid.NewGuid(); var b = Guid.NewGuid();
        using var first = new ApplicationDbContext(options, new TestUser(a));
        var organization = new Organization { Name = "Owned by A" };
        first.Add(organization); await first.SaveChangesAsync();
        Assert.Equal(a, organization.OwnerUserId);
        using var second = new ApplicationDbContext(options, new TestUser(b));
        second.Add(new Project { Name = "Forged reference", OrganizationId = organization.Id });
        await Assert.ThrowsAsync<SecurityException>(() => second.SaveChangesAsync());
        second.ChangeTracker.Clear();
        second.Add(new Organization { Name = "Forged owner", OwnerUserId = a });
        await Assert.ThrowsAsync<SecurityException>(() => second.SaveChangesAsync());
    }

    [Fact]
    public async Task AttachedEntityCannotOverwriteAnotherUsersData()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var a = Guid.NewGuid(); var b = Guid.NewGuid();
        using var first = new ApplicationDbContext(options, new TestUser(a));
        var organization = new Organization { Name = "A" };
        first.Add(organization); await first.SaveChangesAsync();
        using var second = new ApplicationDbContext(options, new TestUser(b));
        second.Update(new Organization { Id = organization.Id, OwnerUserId = b, Name = "Stolen" });
        await Assert.ThrowsAsync<SecurityException>(() => second.SaveChangesAsync());
        first.ChangeTracker.Clear();
        Assert.Equal("A", (await first.Organizations.SingleAsync()).Name);
    }

    [Fact]
    public async Task SnapshotIdsCannotBeReadOrDeletedByAnotherUser()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var owner = new TestUser(Guid.NewGuid());
        var other = new TestUser(Guid.NewGuid());
        using var ownerContext = new ApplicationDbContext(options, owner);
        using var otherContext = new ApplicationDbContext(options, other);
        var a = new SnapshotService(new UserDataRepository(ownerContext), owner);
        var b = new SnapshotService(new UserDataRepository(otherContext), other);
        var snapshot = await a.CreateSnapshotAsync(new(
            ProjectId: Guid.NewGuid(), Title: "Real observation", PhotoUrl: "https://example.test/photo",
            MilestoneName: "Measured milestone", OverallProgressPercent: 10, ProgressDelta: 2,
            Date: null, Observations: null, DetectedElements: null, SafetyItems: null, ContractorNotes: null));
        Assert.NotNull(await a.GetSnapshotByIdAsync(snapshot.Id));
        using var freshContext = new ApplicationDbContext(options, owner);
        var freshService = new SnapshotService(new UserDataRepository(freshContext), owner);
        Assert.Equal(snapshot, (await freshService.GetSnapshotByIdAsync(snapshot.Id))! with
        {
            DetectedElements = snapshot.DetectedElements, SafetyItems = snapshot.SafetyItems
        });
        Assert.Null(await b.GetSnapshotByIdAsync(snapshot.Id));
        Assert.False(await b.DeleteSnapshotAsync(snapshot.Id));
        Assert.Empty(snapshot.DetectedElements);
        Assert.Empty(snapshot.SafetyItems);
        Assert.False(snapshot.ClientApproved);
    }

    private sealed class SeedContext(DbContextOptions<SeedContext> options) : DbContext(options)
    {
        protected override void OnModelCreating(ModelBuilder builder) => builder.Entity<Organization>();
    }
}
