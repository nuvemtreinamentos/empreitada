using BuildTrack.Api.Controllers;
using BuildTrack.Application.UserData;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Tests;

public class UserDataTests
{
    [Fact]
    public async Task DocumentsPersistRawStringsAcrossContextsAndSeparateOwners()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var owner = new AuthenticatedTestUser(Guid.NewGuid());
        using (var context = new ApplicationDbContext(options, owner))
        {
            var repository = new UserDataRepository(context);
            await repository.PutAsync("buildtrack_projects", """[{"extraField":true}]""", null);
            await repository.PutAsync("ui-theme", "dark", null);
            await repository.PutAsync("server:contract:test", "private", null);
        }
        using var fresh = new ApplicationDbContext(options, owner);
        var controller = new UserDataController(new UserDataRepository(fresh));
        var documents = (await controller.List(null, default)).Value!;
        Assert.Equal(2, documents.Count);
        Assert.Contains(documents, d => d.Value == """[{"extraField":true}]""");
        using var other = new ApplicationDbContext(options, new AuthenticatedTestUser(Guid.NewGuid()));
        Assert.Empty(await new UserDataRepository(other).ListAsync());
    }

    [Fact]
    public async Task StaleWritesAndDeletesConflictButIdenticalRetryIsIdempotent()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        using var context = new ApplicationDbContext(options, new AuthenticatedTestUser(Guid.NewGuid()));
        var repository = new UserDataRepository(context);
        var initial = await repository.PutAsync("key", "true", null);
        var updated = await repository.PutAsync("key", "false", initial.Revision);
        Assert.NotEqual(initial.Revision, updated.Revision);
        Assert.Equal(updated, await repository.PutAsync("key", "false", initial.Revision));
        var controller = new UserDataController(repository);
        var conflict = await controller.Put(new("key", "overwrite", initial.Revision), default);
        Assert.Equal(409, Assert.IsType<ObjectResult>(conflict.Result).StatusCode);
        Assert.Equal(409, Assert.IsType<ObjectResult>(await controller.Delete("key", initial.Revision, default)).StatusCode);
        Assert.Equal(409, Assert.IsType<ObjectResult>((await controller.Put(new("key", "create again", null), default)).Result).StatusCode);
        Assert.IsType<NoContentResult>(await controller.Delete("key", updated.Revision, default));
        Assert.Null(await repository.GetAsync("key"));
    }

    [Fact]
    public async Task ReservedNamespaceAndOversizedOrInvalidKeysReturnProblemDetails()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        using var context = new ApplicationDbContext(options, new AuthenticatedTestUser(Guid.NewGuid()));
        var controller = new UserDataController(new UserDataRepository(context));
        foreach (var key in new[] { "server:contract:1", "SERVER:x", "", new string('x', 257) })
        {
            var response = await controller.Put(new(key, "value", null), default);
            var result = Assert.IsType<ObjectResult>(response.Result);
            Assert.Equal(400, result.StatusCode);
            Assert.IsType<ProblemDetails>(result.Value);
        }
        Assert.Throws<ArgumentException>(() => UserDataRepository.Validate("key", new string('x', UserDataRepository.MaxValueBytes + 1)));
    }
}
