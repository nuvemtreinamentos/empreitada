using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using BuildTrack.Infrastructure;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace BuildTrack.Tests;

public class DatabaseBootstrapTests
{
    private const string Variable = "BUILDTRACK_TEST_POSTGRES";

    [Fact]
    public void CommittedBootstrapMatchesCurrentEfModel()
    {
        using var context = Context("Host=localhost;Database=metadata_only");
        Assert.Equal(DatabaseBootstrap.Generate(context),
            File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "bootstrap_api.sql")).Replace("\r\n", "\n"));
    }

    [Fact]
    public void ExplicitConnectionOverridesPasswordShortcut()
    {
        var configuration = Config(new()
        {
            ["ConnectionStrings:DefaultConnection"] = "Host=127.0.0.1;Port=55437;Database=test;Username=postgres",
            ["DB_PASSWORD"] = "test-only-password"
        });
        var parsed = new NpgsqlConnectionStringBuilder(DependencyInjection.ResolveConnectionString(configuration));
        Assert.Equal("127.0.0.1", parsed.Host);
        Assert.Equal(55437, parsed.Port);
    }

    [Fact]
    public void PasswordShortcutUsesConfiguredProjectAndEscapesPassword()
    {
        var configuration = Config(new()
        {
            ["SUPABASE_URL"] = "https://test-project.supabase.co",
            ["DB_PASSWORD"] = "test-only;password"
        });
        var parsed = new NpgsqlConnectionStringBuilder(DependencyInjection.ResolveConnectionString(configuration));
        Assert.Equal("db.test-project.supabase.co", parsed.Host);
        Assert.Equal("test-only;password", parsed.Password);
        Assert.Equal(SslMode.Require, parsed.SslMode);
    }

    [Fact]
    public void PasswordWithoutProjectFailsInsteadOfUsingHardcodedHost() =>
        Assert.Throws<InvalidOperationException>(() => DependencyInjection.ResolveConnectionString(
            Config(new() { ["DB_PASSWORD"] = "test-only-password" })));

    [PostgresFact]
    public async Task EmptyDatabaseRunsTwiceAndEfAndRlsIsolateUsers()
    {
        await InDatabase(async connectionString =>
        {
            using var context = Context(connectionString);
            var script = DatabaseBootstrap.Generate(context);
            await Execute(connectionString, script);
            await Execute(connectionString, script);
            await CheckAllEfQueries(context);

            var first = Guid.NewGuid();
            var second = Guid.NewGuid();
            await Execute(connectionString, $"INSERT INTO auth.users(id) VALUES ('{first}'), ('{second}');");
            var organization = new Organization { Name = "First user", Slug = "first" };
            var other = new Organization { Name = "Second user", Slug = "second" };
            await using (var a = Context(connectionString, first))
            {
                a.Organizations.Add(organization);
                await a.SaveChangesAsync();
                var project = new Project { Name = "Owned project", OrganizationId = organization.Id, Status = ProjectStatus.InProgress };
                a.Projects.Add(project);
                await a.SaveChangesAsync();
                var list = new BaselinePriceList { Name = "Price list", OrganizationId = organization.Id };
                a.BaselinePriceLists.Add(list);
                await a.SaveChangesAsync();
                a.BaselinePriceItems.Add(new BaselinePriceItem { PriceListId = list.Id, MetadataJson = """{"source":"user"}""" });
                await a.SaveChangesAsync();
            }
            await using (var b = Context(connectionString, second))
            {
                b.Organizations.Add(other);
                await b.SaveChangesAsync();
                Assert.Empty(await b.Projects.ToListAsync());
                Assert.Empty(await b.BaselinePriceItems.ToListAsync());
                Assert.Equal(other.Id, (await b.Organizations.SingleAsync()).Id);
            }
            await using (var a = Context(connectionString, first))
            {
                Assert.Equal(ProjectStatus.InProgress, (await a.Projects.SingleAsync()).Status);
                using var metadata = System.Text.Json.JsonDocument.Parse((await a.BaselinePriceItems.SingleAsync()).MetadataJson!);
                Assert.Equal("user", metadata.RootElement.GetProperty("source").GetString());
            }

            await using var connection = new NpgsqlConnection(connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(
                $"SET ROLE authenticated; SET request.jwt.claim.sub = '{first}'; SELECT count(*) FROM public.organizations;", connection);
            Assert.Equal(1L, await command.ExecuteScalarAsync());
            command.CommandText = "INSERT INTO public.organizations(name,slug) VALUES ('SQL owned','sql-owned') RETURNING owner_user_id;";
            Assert.Equal(first, await command.ExecuteScalarAsync());
            command.CommandText = $"INSERT INTO public.organizations(name,slug,owner_user_id) VALUES ('Forgery','forgery','{second}');";
            var error = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
            Assert.Equal("42501", error.SqlState);
            command.CommandText = "SET request.jwt.claim.sub = ''; SELECT count(*) FROM public.organizations;";
            Assert.Equal(0L, await command.ExecuteScalarAsync());
        });
    }

    [PostgresTheory]
    [InlineData(1)]
    [InlineData(4)]
    public async Task ExistingSchemaRunsTwiceWithoutTakingOwnershipOrLosingRows(int migrationCount)
    {
        await InDatabase(async connectionString =>
        {
            var migrations = new[]
            {
                "20261128000001_initial_schema.sql", "20261128000002_baseline_price_lists.sql",
                "20261128000003_photos_and_ai_analyses.sql", "20261128000004_procurement_crews_messages.sql"
            };
            foreach (var migration in migrations.Take(migrationCount))
                await Execute(connectionString, File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "schema-fixtures", migration)));
            var legacy = Guid.NewGuid();
            var caller = Guid.NewGuid();
            await Execute(connectionString, $"INSERT INTO auth.users(id) VALUES ('{caller}'); INSERT INTO public.organizations(id,name,slug) VALUES ('{legacy}','Preserve legacy','legacy');");
            using var context = Context(connectionString);
            var script = $"SET request.jwt.claim.sub = '{caller}';\n" + DatabaseBootstrap.Generate(context);
            await Execute(connectionString, script);
            await Execute(connectionString, script);
            await CheckAllEfQueries(context);
            await using var connection = new NpgsqlConnection(connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(
                $"SELECT name FROM public.organizations WHERE id = '{legacy}' AND owner_user_id IS NULL;", connection);
            Assert.Equal("Preserve legacy", await command.ExecuteScalarAsync());
            var ownership = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "schema-fixtures", "20261223000001_user_ownership.sql"));
            await Execute(connectionString, ownership);
            await Execute(connectionString, ownership);
            await using var user = Context(connectionString, caller);
            Assert.Empty(await user.Organizations.ToListAsync());
        });
    }

    [PostgresFact]
    public async Task IncompatibleExistingColumnRollsBackWithoutDestroyingData()
    {
        await InDatabase(async connectionString =>
        {
            await Execute(connectionString, "CREATE TABLE public.projects(id uuid PRIMARY KEY, budget text); INSERT INTO public.projects VALUES (gen_random_uuid(), 'preserve');");
            using var context = Context(connectionString);
            var error = await Assert.ThrowsAsync<PostgresException>(() => Execute(connectionString, DatabaseBootstrap.Generate(context)));
            Assert.Equal("P0001", error.SqlState);
            await using var connection = new NpgsqlConnection(connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand("SELECT budget FROM public.projects;", connection);
            Assert.Equal("preserve", await command.ExecuteScalarAsync());
            command.CommandText = "SELECT to_regclass('public.organizations') IS NULL;";
            Assert.Equal(true, await command.ExecuteScalarAsync());
        });
    }

    private static IConfiguration Config(Dictionary<string, string?> values) => new ConfigurationBuilder().AddInMemoryCollection(values).Build();
    private static ApplicationDbContext Context(string connection, Guid? user = null) => new(
        new DbContextOptionsBuilder<ApplicationDbContext>().UseNpgsql(connection).Options,
        user.HasValue ? new AuthenticatedTestUser(user.Value) : null);

    private static async Task CheckAllEfQueries(ApplicationDbContext context)
    {
        foreach (var entity in context.Model.GetEntityTypes())
        {
            var query = typeof(DbContext).GetMethods().Single(method =>
                method.Name == nameof(DbContext.Set) && method.IsGenericMethod && method.GetParameters().Length == 0)
                .MakeGenericMethod(entity.ClrType).Invoke(context, null);
            var operation = typeof(EntityFrameworkQueryableExtensions).GetMethods().Single(method =>
                method.Name == nameof(EntityFrameworkQueryableExtensions.ToListAsync) && method.IsGenericMethod)
                .MakeGenericMethod(entity.ClrType).Invoke(null, [query, CancellationToken.None]);
            await (Task)operation!;
        }
    }

    private static async Task Execute(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection) { CommandTimeout = 60 };
        await command.ExecuteNonQueryAsync();
    }

    private static async Task InDatabase(Func<string, Task> test)
    {
        var builder = new NpgsqlConnectionStringBuilder(Environment.GetEnvironmentVariable(Variable));
        if (builder.Host != "127.0.0.1" || builder.Port != 55437)
            throw new InvalidOperationException("Schema tests only accept the disposable localhost PostgreSQL cluster on port 55437.");
        builder.Database = "postgres";
        var admin = builder.ConnectionString;
        var name = "schema_test_" + Guid.NewGuid().ToString("N");
        await Execute(admin, $"CREATE DATABASE {name};");
        builder.Database = name;
        try
        {
            await Execute(builder.ConnectionString, """
                CREATE SCHEMA auth;
                CREATE TABLE auth.users(id uuid PRIMARY KEY);
                CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
                  $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
                GRANT USAGE ON SCHEMA auth TO authenticated;
                """);
            await test(builder.ConnectionString);
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await Execute(admin, $"DROP DATABASE {name};");
        }
    }

    private sealed class PostgresFactAttribute : FactAttribute
    {
        public PostgresFactAttribute()
        {
            if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(Variable)))
                Skip = "Set BUILDTRACK_TEST_POSTGRES for a disposable localhost PostgreSQL cluster.";
        }
    }

    private sealed class PostgresTheoryAttribute : TheoryAttribute
    {
        public PostgresTheoryAttribute()
        {
            if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(Variable)))
                Skip = "Set BUILDTRACK_TEST_POSTGRES for a disposable localhost PostgreSQL cluster.";
        }
    }
}
