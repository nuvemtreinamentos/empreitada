using System.Text.Json.Nodes;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Suppliers;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace BuildTrack.Tests;

public class SupplierDirectoryTests
{
    private static ApplicationDbContext Context(string name, Guid user)
    {
        var current = new Mock<ICurrentUser>();
        current.SetupGet(x => x.UserId).Returns(user);
        return new ApplicationDbContext(
            new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(name).Options, current.Object);
    }

    private static JsonObject Supplier(string id, string name) =>
        new() { ["id"] = id, ["name"] = name, ["category"] = "Geral", ["leadTimeDays"] = 3 };

    [Fact]
    public async Task Import_IsIdempotent_KeepsIds_AndIsPrivate()
    {
        var database = Guid.NewGuid().ToString();
        await using var mine = Context(database, Guid.NewGuid());
        var directory = new SupplierDirectory(mine);

        Assert.Equal(1, await directory.ImportAsync([Supplier("sup-1699", "Depósito A")], default));
        Assert.Equal(0, await directory.ImportAsync([Supplier("sup-1699", "Outro nome")], default));

        var own = Assert.Single((await directory.ListAsync(default)).Own);
        Assert.Equal("sup-1699", (string?)own["id"]);
        Assert.Equal("Depósito A", (string?)own["name"]);
        Assert.Equal(3, (int?)own["leadTimeDays"]);

        await using var other = Context(database, Guid.NewGuid());
        Assert.Empty((await new SupplierDirectory(other).ListAsync(default)).Own);
    }
}
