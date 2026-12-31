using BuildTrack.Application.Procurement;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using BuildTrack.Infrastructure;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Worker;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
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
    public void BootstrapContainsMaterialExtractionJobsAndUnits()
    {
        using var context = Context("Host=localhost;Database=metadata_only");
        var sql = DatabaseBootstrap.Generate(context);
        Assert.Contains("CREATE TABLE IF NOT EXISTS \"public\".\"material_extraction_jobs\"", sql);
        Assert.Contains("CREATE TABLE IF NOT EXISTS \"public\".\"material_extraction_units\"", sql);
        Assert.Contains("material_extraction_jobs_owner_idx", sql);
        Assert.Contains("material_extraction_units_owner_idx", sql);
    }

    [Fact]
    public void ExplicitConnectionOverridesPasswordShortcut()
    {
        var configuration = Config(new()
        {
            ["ConnectionStrings:DefaultConnection"] = "Host=test.pooler.supabase.com;Port=6543;Database=test;Username=postgres",
            ["DB_PASSWORD"] = "test-only-password"
        });
        var parsed = new NpgsqlConnectionStringBuilder(DependencyInjection.ResolveConnectionString(configuration));
        Assert.Equal("test.pooler.supabase.com", parsed.Host);
        Assert.Equal(6543, parsed.Port);
    }

    [Theory]
    [InlineData("localhost")]
    [InlineData("127.0.0.1")]
    [InlineData("::1")]
    [InlineData("remote.example,localhost")]
    public void LocalDatabaseConfigurationIsRejected(string host) =>
        Assert.Throws<InvalidOperationException>(() => DependencyInjection.ResolveConnectionString(
            Config(new() { ["ConnectionStrings:DefaultConnection"] = $"Host={host};Database=postgres" })));

    [Fact]
    public void MissingDatabaseConfigurationIsRejected() =>
        Assert.Throws<InvalidOperationException>(() => DependencyInjection.ResolveConnectionString(Config(new())));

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
    public async Task DocumentRevisionsAndUniqueOwnersAreEnforcedByPostgres()
    {
        await InDatabase(async connectionString =>
        {
            var owner = Guid.NewGuid();
            using var metadata = Context(connectionString);
            await Execute(connectionString, DatabaseBootstrap.Generate(metadata));
            await Execute(connectionString, $"INSERT INTO auth.users(id) VALUES ('{owner}');");
            using var first = Context(connectionString, owner);
            var documents = new BuildTrack.Application.UserData.UserDataRepository(first);
            var initial = await documents.PutAsync("buildtrack_projects", "initial", null);
            using var second = Context(connectionString, owner);
            await second.UserDataDocuments.SingleAsync();
            var updated = await documents.PutAsync(initial.Key, "updated", initial.Revision);
            var stale = new BuildTrack.Application.UserData.UserDataRepository(second);
            await Assert.ThrowsAsync<BuildTrack.Application.UserData.DocumentConflictException>(
                () => stale.PutAsync(initial.Key, "stale", initial.Revision));
            using var fresh = Context(connectionString, owner);
            Assert.Equal(updated, await new BuildTrack.Application.UserData.UserDataRepository(fresh).GetAsync(initial.Key));
            await using var connection = new NpgsqlConnection(connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(
                $"SET ROLE authenticated; SET request.jwt.claim.sub = '{owner}'; INSERT INTO public.user_data_documents(key,value) VALUES ('buildtrack_projects','duplicate');", connection);
            var error = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
            Assert.Equal("23505", error.SqlState);
        });
    }

    [PostgresFact]
    public async Task PrivateStoragePoliciesIsolateOwnersEvenWithAnotherPermissivePolicy()
    {
        await InDatabase(async connectionString =>
        {
            using var metadata = Context(connectionString);
            var script = DatabaseBootstrap.Generate(metadata);
            await Execute(connectionString, script);
            await Execute(connectionString, script);
            var owner = Guid.NewGuid();
            var other = Guid.NewGuid();
            await Execute(connectionString, $"""
                CREATE POLICY unrelated_allow ON storage.objects FOR ALL TO authenticated USING (true) WITH CHECK (true);
                INSERT INTO storage.objects(bucket_id,name) VALUES
                  ('buildtrack-private','{owner}/one.png'), ('buildtrack-private','{other}/two.png');
                """);
            await using var connection = new NpgsqlConnection(connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand(
                $"SET ROLE authenticated; SET request.jwt.claim.sub = '{owner}'; SELECT count(*) FROM storage.objects;", connection);
            Assert.Equal(1L, await command.ExecuteScalarAsync());
            command.CommandText = $"INSERT INTO storage.objects(bucket_id,name) VALUES ('buildtrack-private','{other}/forged.png');";
            var error = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
            Assert.Equal("42501", error.SqlState);
            command.CommandText = $"UPDATE storage.objects SET name = '{other}/moved.png' WHERE name = '{owner}/one.png';";
            error = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
            Assert.Equal("42501", error.SqlState);
            command.CommandText = "SET request.jwt.claim.sub = ''; SELECT count(*) FROM storage.objects;";
            Assert.Equal(0L, await command.ExecuteScalarAsync());
        });
    }

    [PostgresFact]
    public async Task ExistingPublicBucketFailsWithoutChangingPrivacy()
    {
        await InDatabase(async connectionString =>
        {
            await Execute(connectionString, "INSERT INTO storage.buckets(id,name,public) VALUES ('buildtrack-private','buildtrack-private',true);");
            using var metadata = Context(connectionString);
            var error = await Assert.ThrowsAsync<PostgresException>(() => Execute(connectionString, DatabaseBootstrap.Generate(metadata)));
            Assert.Equal("P0001", error.SqlState);
            await using var connection = new NpgsqlConnection(connectionString);
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand("SELECT public FROM storage.buckets WHERE id = 'buildtrack-private';", connection);
            Assert.Equal(true, await command.ExecuteScalarAsync());
        });
    }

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

    [PostgresFact]
    public async Task MaterialWorkerReportsOutdatedSchemaOnceAndBacksOff()
    {
        await InDatabase(async connectionString =>
        {
            var log = new ListLogger<MaterialExtractionWorker>();
            await using var services = new ServiceCollection()
                .AddDbContext<ApplicationDbContext>(options => options.UseNpgsql(connectionString))
                .BuildServiceProvider();
            using var worker = new MaterialExtractionWorker(
                services.GetRequiredService<IServiceScopeFactory>(), Config(new()), log);
            await worker.StartAsync(CancellationToken.None);
            await Task.Delay(TimeSpan.FromSeconds(3));
            await worker.StopAsync(CancellationToken.None);

            var entry = Assert.Single(log.Entries);
            Assert.Equal(LogLevel.Error, entry.Level);
            Assert.Contains("supabase/bootstrap_api.sql", entry.Message);
        });
    }

    [PostgresFact]
    public async Task MaterialWorkerProcessesQueuedUnitsOnBehalfOfEachOwner()
    {
        await InDatabase(async connectionString =>
        {
            await Execute(connectionString, File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "bootstrap_api.sql")));
            var fresh = Guid.NewGuid();
            var stale = Guid.NewGuid();
            await Execute(connectionString, $"INSERT INTO auth.users(id) VALUES ('{fresh}'), ('{stale}');");
            foreach (var owner in new[] { fresh, stale })
            {
                await using var seed = Context(connectionString, owner);
                var job = new MaterialExtractionJob { OwnerUserId = owner, IdempotencyHash = "job", PromptVersion = "v", TotalUnits = 1 };
                seed.Add(new MaterialExtractionUnit
                {
                    OwnerUserId = owner,
                    JobId = job.Id, Job = job, FileName = "a.pdf", Category = "c", ContentType = "application/pdf",
                    FileData = owner == stale ? [1] : [], FileHash = "h", IdempotencyHash = "unit",
                    StorageReference = owner == stale ? "" : "stored-file", MaxAttempts = 3,
                    Status = owner == stale ? MaterialExtractionUnitStatus.Processing : MaterialExtractionUnitStatus.Queued,
                    StartedAt = owner == stale ? DateTime.UtcNow.AddHours(-1) : null
                });
                await seed.SaveChangesAsync();
            }

            var log = new ListLogger<MaterialExtractionWorker>();
            await using var services = new ServiceCollection()
                .AddDbContext<ApplicationDbContext>(options => options.UseNpgsql(connectionString))
                .AddSingleton<IMaterialReader, CompletedReader>()
                .AddSingleton<IExtractionFileStore, SingleFileStore>()
                .BuildServiceProvider();
            using var worker = new MaterialExtractionWorker(
                services.GetRequiredService<IServiceScopeFactory>(), Config(new()), log);
            await worker.StartAsync(CancellationToken.None);
            var completed = 0;
            for (var attempt = 0; attempt < 100 && completed < 2; attempt++)
            {
                await Task.Delay(100);
                completed = 0;
                foreach (var owner in new[] { fresh, stale })
                {
                    await using var read = Context(connectionString, owner);
                    completed += await read.MaterialExtractionJobs
                        .CountAsync(job => job.Status == MaterialExtractionJobStatus.Completed);
                }
            }
            await worker.StopAsync(CancellationToken.None);

            Assert.Empty(log.Entries);
            Assert.Equal(2, completed);
            await using var processed = Context(connectionString, fresh);
            var unit = await processed.MaterialExtractionUnits.SingleAsync();
            Assert.Equal("", unit.StorageReference);
            Assert.Empty(unit.FileData);
        });
    }

    [PostgresFact]
    public async Task MaterialWorkerKeepsJobOpenUntilEveryFileEndsAndReusesStoredAnswers()
    {
        await InDatabase(async connectionString =>
        {
            await Execute(connectionString, File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "bootstrap_api.sql")));
            var owner = Guid.NewGuid();
            await Execute(connectionString, $"INSERT INTO auth.users(id) VALUES ('{owner}');");
            var job = new MaterialExtractionJob { OwnerUserId = owner, IdempotencyHash = "job", PromptVersion = "v", TotalUnits = 3 };
            await using (var seed = Context(connectionString, owner))
            {
                MaterialExtractionUnit Unit(string hash, MaterialExtractionUnitStatus status) => new()
                {
                    OwnerUserId = owner, JobId = job.Id, Job = job, FileName = hash, Category = "c",
                    ContentType = "application/pdf", FileData = [1], FileHash = hash, IdempotencyHash = hash,
                    StorageReference = "", MaxAttempts = 3, Status = status
                };
                var answered = Unit("answered", MaterialExtractionUnitStatus.Queued);
                answered.ResultJson = """{"itens":[{"descricao":"Viga","papel":"compra"}]}""";
                seed.AddRange(answered, Unit("failed", MaterialExtractionUnitStatus.Failed),
                    Unit("running", MaterialExtractionUnitStatus.Processing));
                await seed.SaveChangesAsync();
            }

            await using var services = new ServiceCollection()
                .AddDbContext<ApplicationDbContext>(options => options.UseNpgsql(connectionString))
                .AddSingleton<IMaterialReader, UnreachableReader>()
                .BuildServiceProvider();
            using var worker = new MaterialExtractionWorker(
                services.GetRequiredService<IServiceScopeFactory>(), Config(new()), new ListLogger<MaterialExtractionWorker>());
            await worker.StartAsync(CancellationToken.None);
            await Task.Delay(TimeSpan.FromSeconds(3));
            await worker.StopAsync(CancellationToken.None);

            await using var read = Context(connectionString, owner);
            var saved = await read.MaterialExtractionJobs.SingleAsync();
            Assert.Equal(1, saved.CompletedUnits);
            Assert.Equal(MaterialExtractionJobStatus.Processing, saved.Status);
        });
    }

    [PostgresFact]
    public async Task MaterialWorkerClosesStuckJobThatHasAFileWithoutMaterials()
    {
        await InDatabase(async connectionString =>
        {
            await Execute(connectionString, File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "bootstrap_api.sql")));
            var owner = Guid.NewGuid();
            await Execute(connectionString, $"INSERT INTO auth.users(id) VALUES ('{owner}');");
            var job = new MaterialExtractionJob
            {
                OwnerUserId = owner, IdempotencyHash = "job", PromptVersion = "v", TotalUnits = 2,
                Status = MaterialExtractionJobStatus.Processing
            };
            await using (var seed = Context(connectionString, owner))
            {
                MaterialExtractionUnit Unit(string hash, string result) => new()
                {
                    OwnerUserId = owner, JobId = job.Id, Job = job, FileName = hash, Category = "c",
                    ContentType = "application/pdf", FileData = [1], FileHash = hash, IdempotencyHash = hash,
                    StorageReference = "", MaxAttempts = 3, Status = MaterialExtractionUnitStatus.Completed,
                    ResultJson = result
                };
                seed.AddRange(Unit("empty", """{"itens":[]}"""),
                    Unit("steel", """{"itens":[{"descricao":"Aço","papel":"compra"}]}"""));
                await seed.SaveChangesAsync();
            }

            await using var services = new ServiceCollection()
                .AddDbContext<ApplicationDbContext>(options => options.UseNpgsql(connectionString))
                .BuildServiceProvider();
            var log = new ListLogger<MaterialExtractionWorker>();
            using var worker = new MaterialExtractionWorker(
                services.GetRequiredService<IServiceScopeFactory>(), Config(new()), log);
            await worker.StartAsync(CancellationToken.None);
            await Task.Delay(TimeSpan.FromSeconds(3));
            await worker.StopAsync(CancellationToken.None);

            Assert.Empty(log.Entries);
            await using var read = Context(connectionString, owner);
            var saved = await read.MaterialExtractionJobs.SingleAsync();
            Assert.Equal(MaterialExtractionJobStatus.Completed, saved.Status);
            Assert.Single(MaterialReportParser.Parse(saved.ResultJson!).Itens);
        });
    }

    private sealed class UnreachableReader : IMaterialReader
    {
        public Task<MaterialReport> ReadAsync(AgentInputFile file, CancellationToken ct) =>
            throw new InvalidOperationException("must not read the file again");
    }

    private sealed class SingleFileStore : IExtractionFileStore
    {
        public Task<string> StoreAsync(byte[] content, string contentType, CancellationToken ct) =>
            throw new NotSupportedException();

        public Task<byte[]> ReadAsync(string reference, CancellationToken ct) =>
            reference == "stored-file" ? Task.FromResult<byte[]>([1]) : throw new InvalidOperationException(reference);
    }

    [PostgresFact]
    public async Task CatalogIsSharedAndReadOnlyForAuthenticatedUsers()
    {
        await using var metadata = Context("Host=127.0.0.1;Database=metadata");
        await InDatabase(async connectionString =>
        {
            await Execute(connectionString, DatabaseBootstrap.Generate(metadata));
            const string asUser = "SET ROLE authenticated; ";
            await Execute(connectionString, asUser + "SELECT * FROM public.catalog_products; SELECT * FROM public.catalog_sinapi_prices;");
            foreach (var sql in new[]
                     {
                         "DELETE FROM public.catalog_products",
                         "DELETE FROM public.catalog_sinapi_prices",
                         "SELECT * FROM public.catalog_proposals"
                     })
            {
                var error = await Assert.ThrowsAsync<PostgresException>(() => Execute(connectionString, asUser + sql));
                Assert.Equal(PostgresErrorCodes.InsufficientPrivilege, error.SqlState);
            }
        });
    }

    private sealed class CompletedReader : IMaterialReader
    {
        public Task<MaterialReport> ReadAsync(AgentInputFile file, CancellationToken ct) =>
            Task.FromResult(MaterialReportParser.Parse("""{"itens":[{"descricao":"Tubo","papel":"compra"}]}"""));
    }

    private sealed class ListLogger<T> : ILogger<T>
    {
        public System.Collections.Concurrent.ConcurrentQueue<(LogLevel Level, string Message)> Entries { get; } = new();
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter) => Entries.Enqueue((logLevel, formatter(state, exception)));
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

    internal static async Task InDatabase(Func<string, Task> test)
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
                CREATE SCHEMA storage;
                CREATE TABLE storage.buckets(id text PRIMARY KEY, name text NOT NULL, public boolean NOT NULL DEFAULT false);
                CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text NOT NULL REFERENCES storage.buckets(id), name text NOT NULL);
                ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
                ALTER TABLE storage.objects FORCE ROW LEVEL SECURITY;
                GRANT USAGE ON SCHEMA storage TO authenticated;
                GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
                """);
            await test(builder.ConnectionString);
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await Execute(admin, $"DROP DATABASE {name};");
        }
    }

    internal sealed class PostgresFactAttribute : FactAttribute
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
