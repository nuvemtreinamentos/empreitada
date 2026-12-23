using System.Security;
using BuildTrack.Application.UserData;
using BuildTrack.Domain.Entities;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Tests;

public class LegacyQuarantineTests
{
    [Fact]
    public async Task ArchiveRemainsOwnerlessAndInvisibleToBothUsersAndBusinessDocuments()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var first = new AuthenticatedTestUser();
        var second = new AuthenticatedTestUser();
        const string key = "buildtrack_projects_user_opaque-old-owner-label";
        const string raw = """{"unknownExtra":{"original":true},"records":[1,2]}""";
        using var a = new ApplicationDbContext(options, first);
        var result = await new LegacyQuarantineWriter(a, first).WriteAsync(new(key, raw));
        Assert.Equal(new(key, true), result);
        await new UserDataRepository(a).PutAsync("buildtrack_projects", "own business document", null);
        using var b = new ApplicationDbContext(options, second);
        Assert.Empty(await a.LegacyQuarantines.ToListAsync());
        Assert.Empty(await b.LegacyQuarantines.ToListAsync());
        Assert.Single(await new UserDataRepository(a).ListAsync());
        Assert.Empty(await new UserDataRepository(b).ListAsync());
        // Test-only administrator inspection; no API exposes this query.
        var archived = await a.LegacyQuarantines.IgnoreQueryFilters().SingleAsync();
        Assert.Null(archived.OwnerUserId);
        Assert.Equal(first.UserId, archived.SubmitterUserId);
        Assert.Equal(key, archived.SourceKey);
        Assert.Equal(raw, archived.Value);
    }

    [Fact]
    public async Task ArchiveRejectsOwnerAssignmentForgedAuditAndModification()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var user = new AuthenticatedTestUser();
        using var context = new ApplicationDbContext(options, user);
        var writer = new LegacyQuarantineWriter(context, user);
        await writer.WriteAsync(new("buildtrack_legacy", "raw"));
        var archive = await context.LegacyQuarantines.IgnoreQueryFilters().SingleAsync();
        archive.Value = "changed";
        await Assert.ThrowsAsync<SecurityException>(() => context.SaveChangesAsync());
        context.ChangeTracker.Clear();
        context.Add(new LegacyQuarantine { SubmitterUserId = user.UserId!.Value, OwnerUserId = user.UserId });
        await Assert.ThrowsAsync<SecurityException>(() => context.SaveChangesAsync());
        context.ChangeTracker.Clear();
        context.Add(new LegacyQuarantine { SubmitterUserId = Guid.NewGuid() });
        await Assert.ThrowsAsync<SecurityException>(() => context.SaveChangesAsync());
    }

    [DatabaseBootstrapTests.PostgresFact]
    public async Task RepeatedSubmitIsIdempotentPerAuditUserAndSqlEndUsersCannotReadOrWrite()
    {
        await DatabaseBootstrapTests.InDatabase(async connection =>
        {
            var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseNpgsql(connection).Options;
            using var metadata = new ApplicationDbContext(options);
            var script = DatabaseBootstrap.Generate(metadata);
            await metadata.Database.ExecuteSqlRawAsync(script);
            await metadata.Database.ExecuteSqlRawAsync(script);
            var first = new AuthenticatedTestUser();
            var second = new AuthenticatedTestUser();
            using (var a = new ApplicationDbContext(options, first))
            {
                var writer = new LegacyQuarantineWriter(a, first);
                await writer.WriteAsync(new("buildtrack_other-owner", "unchanged raw"));
                await writer.WriteAsync(new("buildtrack_other-owner", "unchanged raw"));
                Assert.Empty(await a.LegacyQuarantines.ToListAsync());
            }
            using (var fresh = new ApplicationDbContext(options, first))
                await new LegacyQuarantineWriter(fresh, first).WriteAsync(new("buildtrack_other-owner", "unchanged raw"));
            using (var b = new ApplicationDbContext(options, second))
            {
                await new LegacyQuarantineWriter(b, second).WriteAsync(new("buildtrack_other-owner", "unchanged raw"));
                Assert.Empty(await b.LegacyQuarantines.ToListAsync());
            }
            // Administrator-only inspection verifies retention and distinct submitter audit, never ownership.
            var archives = await metadata.LegacyQuarantines.IgnoreQueryFilters().ToListAsync();
            Assert.Equal(2, archives.Count);
            Assert.All(archives, archive => Assert.Null(archive.OwnerUserId));
            await metadata.Database.OpenConnectionAsync();
            var identity = $"SET ROLE authenticated; SET request.jwt.claim.sub = '{first.UserId}';";
            await metadata.Database.ExecuteSqlRawAsync(identity);
            var readError = await Assert.ThrowsAsync<Npgsql.PostgresException>(() => metadata.LegacyQuarantines.IgnoreQueryFilters().ToListAsync());
            Assert.Equal("42501", readError.SqlState);
            var writeError = await Assert.ThrowsAsync<Npgsql.PostgresException>(() => metadata.Database.ExecuteSqlRawAsync(
                "INSERT INTO public.legacy_quarantines(submitter_user_id,source_key,value,content_hash) VALUES (gen_random_uuid(),'forged','raw','hash');"));
            Assert.Equal("42501", writeError.SqlState);
            await metadata.Database.CloseConnectionAsync();
        });
    }
}
