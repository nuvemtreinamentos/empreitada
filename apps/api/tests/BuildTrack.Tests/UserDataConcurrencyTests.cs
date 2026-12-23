using BuildTrack.Application.UserData;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Tests;

public class UserDataConcurrencyTests
{
    [Fact]
    public async Task ParallelContextCannotOverwriteAnAlreadySavedRevision()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var user = new AuthenticatedTestUser();
        using var first = new ApplicationDbContext(options, user);
        var repository = new UserDataRepository(first);
        var initial = await repository.PutAsync("key", "initial", null);
        using var second = new ApplicationDbContext(options, user);
        await second.UserDataDocuments.SingleAsync();
        var updated = await repository.PutAsync("key", "updated", initial.Revision);
        var stale = new UserDataRepository(second);
        await Assert.ThrowsAsync<DocumentConflictException>(() => stale.PutAsync("key", "stale", initial.Revision));
        Assert.Equal(updated, await stale.GetAsync("key"));
    }
}
