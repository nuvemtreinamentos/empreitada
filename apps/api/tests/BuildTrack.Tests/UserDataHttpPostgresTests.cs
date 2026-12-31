using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using BuildTrack.Api.Security;
using BuildTrack.Application.UserData;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Storage;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace BuildTrack.Tests;

public class UserDataHttpPostgresTests
{
    private const string SupabaseUrl = "https://supabase-http-test.invalid";
    private const string Issuer = SupabaseUrl + "/auth/v1";
    private const string JwksUrl = Issuer + "/.well-known/jwks.json";

    [DatabaseBootstrapTests.PostgresFact]
    public async Task MissingSchemaReturnsActionableProblemWithoutWritingData()
    {
        await DatabaseBootstrapTests.InDatabase(async connection =>
        {
            using var rsa = RSA.Create(2048);
            var key = new RsaSecurityKey(rsa) { KeyId = "schema-test-signing-key" };
            using var storage = new TestOnlyStorageHandler(key);
            using var factory = new TestOnlyApiFactory(connection, key, storage);
            using var client = Client(factory, Token(key, Guid.NewGuid()));
            using var response = await client.GetAsync("/api/user-data");
            Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
            var problem = (await response.Content.ReadFromJsonAsync<ProblemDetails>())!;
            Assert.Equal("SUPABASE_SCHEMA_REQUIRED", Assert.IsType<JsonElement>(problem.Extensions["code"]).GetString());
            Assert.Contains("supabase/bootstrap_api.sql", problem.Detail);
            Assert.Contains("SQL Editor", problem.Detail);
        });
    }

    [DatabaseBootstrapTests.PostgresFact]
    public async Task RealHttpPipelinePersistsDocumentsAndIsolatesPrivateFilesWithSignedUserJwts()
    {
        await DatabaseBootstrapTests.InDatabase(async connection =>
        {
            using var metadata = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseNpgsql(connection).Options);
            await metadata.Database.ExecuteSqlRawAsync(DatabaseBootstrap.Generate(metadata));
            var first = Guid.NewGuid();
            var second = Guid.NewGuid();
            await metadata.Database.ExecuteSqlInterpolatedAsync($"INSERT INTO auth.users(id) VALUES ({first}), ({second});");
            using var rsa = RSA.Create(2048);
            var signingKey = new RsaSecurityKey(rsa) { KeyId = "local-test-signing-key" };
            using var storage = new TestOnlyStorageHandler(signingKey);
            var firstToken = Token(signingKey, first);
            var secondToken = Token(signingKey, second);
            UserDataDto saved;
            UserFileDto uploaded;
            using (var factory = new TestOnlyApiFactory(connection, signingKey, storage))
            {
                using var anonymous = factory.CreateClient();
                using var unauthorized = await anonymous.GetAsync("/api/user-data");
                Assert.Equal(HttpStatusCode.Unauthorized, unauthorized.StatusCode);
                Assert.Equal(401, (await unauthorized.Content.ReadFromJsonAsync<ProblemDetails>())!.Status);
                using var wrongRsa = RSA.Create(2048);
                anonymous.DefaultRequestHeaders.Authorization = new("Bearer",
                    Token(new RsaSecurityKey(wrongRsa) { KeyId = signingKey.KeyId }, first));
                Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/user-data")).StatusCode);

                using var a = Client(factory, firstToken);
                using var b = Client(factory, secondToken);
                var initial = await Put(a, "buildtrack_projects", """[{"extra":"preserved"}]""", null);
                await Put(b, initial.Key, "second user's raw text", null);
                Assert.Equal("second user's raw text", (await b.GetFromJsonAsync<List<UserDataDto>>("/api/user-data"))!.Single().Value);
                using var duplicate = await a.PutAsJsonAsync("/api/user-data", new { key = initial.Key, value = "duplicate", expectedRevision = (Guid?)null });
                Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
                Assert.Equal(409, (await duplicate.Content.ReadFromJsonAsync<ProblemDetails>())!.Status);
                saved = await Put(a, initial.Key, """[{"extra":"updated"}]""", initial.Revision);
                using var stale = await a.PutAsJsonAsync("/api/user-data", new { key = initial.Key, value = "stale", expectedRevision = initial.Revision });
                Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
                Assert.Equal(saved, await Put(a, saved.Key, saved.Value, initial.Revision));
                using var reserved = await a.PutAsJsonAsync("/api/user-data", new { key = "server:contract:reserved", value = "forged" });
                Assert.Equal(HttpStatusCode.BadRequest, reserved.StatusCode);
                using var staleDelete = await a.DeleteAsync($"/api/user-data?key={saved.Key}&expectedRevision={initial.Revision}");
                Assert.Equal(HttpStatusCode.Conflict, staleDelete.StatusCode);

                using var upload = await a.PostAsJsonAsync("/api/user-files", new { dataUrl = "data:application/octet-stream;base64,AQID" });
                upload.EnsureSuccessStatusCode();
                uploaded = (await upload.Content.ReadFromJsonAsync<UserFileDto>())!;
                Assert.StartsWith($"supabase-file:{first:D}/", uploaded.Reference);
                Assert.EndsWith(".bin", uploaded.Reference);
                Assert.Equal(new byte[] { 1, 2, 3 }, storage.UploadedBytes);
                await AssertResolved(a, uploaded);
                using var forbidden = await b.PostAsJsonAsync("/api/user-files/resolve", new { references = new[] { uploaded.Reference } });
                Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
                Assert.Equal(403, (await forbidden.Content.ReadFromJsonAsync<ProblemDetails>())!.Status);
                Assert.Equal(2, storage.SigningCalls);
                var quarantineRequest = new { sourceKey = "buildtrack_projects_user_unverified-other-owner", value = """{"originalUnknownFields":[1,2]}""" };
                for (var repeat = 0; repeat < 2; repeat++)
                {
                    using var quarantine = await a.PostAsJsonAsync("/api/legacy-data/quarantine", quarantineRequest);
                    quarantine.EnsureSuccessStatusCode();
                    Assert.Equal(new(quarantineRequest.sourceKey, true),
                        await quarantine.Content.ReadFromJsonAsync<QuarantineLegacyDataResult>());
                }
                using var archiveRead = await a.GetAsync("/api/legacy-data/quarantine");
                Assert.False(archiveRead.IsSuccessStatusCode);
            }

            // A new host/service provider has no retained business state; PostgreSQL remains authoritative.
            using (var restarted = new TestOnlyApiFactory(connection, signingKey, storage))
            {
                using var a = Client(restarted, firstToken);
                using var b = Client(restarted, secondToken);
                Assert.Equal(saved, (await a.GetFromJsonAsync<List<UserDataDto>>("/api/user-data"))!.Single());
                await AssertResolved(a, uploaded);
                using var deleted = await a.DeleteAsync($"/api/user-data?key={saved.Key}&expectedRevision={saved.Revision}");
                Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
                Assert.Empty((await a.GetFromJsonAsync<List<UserDataDto>>("/api/user-data"))!);
                Assert.Single((await b.GetFromJsonAsync<List<UserDataDto>>("/api/user-data"))!);
            }
        });
    }

    private static string Token(SecurityKey key, Guid owner) => new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
        issuer: Issuer, audience: "authenticated",
        claims: [new Claim("sub", owner.ToString("D")), new Claim("role", "authenticated")],
        notBefore: DateTime.UtcNow.AddSeconds(-5), expires: DateTime.UtcNow.AddMinutes(5),
        signingCredentials: new SigningCredentials(key, SecurityAlgorithms.RsaSha256)));

    private static HttpClient Client(WebApplicationFactory<Program> factory, string token)
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new("Bearer", token);
        return client;
    }

    private static async Task<UserDataDto> Put(HttpClient client, string key, string value, Guid? revision)
    {
        using var response = await client.PutAsJsonAsync("/api/user-data", new { key, value, expectedRevision = revision });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<UserDataDto>())!;
    }

    private static async Task AssertResolved(HttpClient client, UserFileDto file)
    {
        using var response = await client.PostAsJsonAsync("/api/user-files/resolve", new { references = new[] { file.Reference } });
        response.EnsureSuccessStatusCode();
        var resolved = Assert.Single((await response.Content.ReadFromJsonAsync<List<UserFileDto>>())!);
        Assert.Equal(file.Reference, resolved.Reference);
        Assert.StartsWith(SupabaseUrl + "/storage/v1/object/sign/buildtrack-private/", resolved.Url);
    }

    private sealed class TestOnlyApiFactory(string connection, RsaSecurityKey key, TestOnlyStorageHandler storage)
        : WebApplicationFactory<Program>
    {
        private static readonly Dictionary<string, string?> Settings = new()
        {
            ["SUPABASE_URL"] = SupabaseUrl,
            ["SUPABASE_JWKS_URL"] = JwksUrl,
            ["SUPABASE_PUBLISHABLE_KEY"] = "publishable-test-only",
            ["Catalog:SinapiSync:Enabled"] = "false",
            ["ConnectionStrings:DefaultConnection"] = "Host=database-http-test.invalid;Database=postgres;Username=postgres"
        };

        protected override IHost CreateHost(IHostBuilder builder)
        {
            // Minimal hosting reads these settings before Program registers Infrastructure.
            builder.ConfigureHostConfiguration(configuration => configuration.AddInMemoryCollection(Settings));
            return base.CreateHost(builder);
        }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(Settings));
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<ApplicationDbContext>();
                services.AddDbContext<ApplicationDbContext>(options => options.UseNpgsql(connection));
                var parameters = key.Rsa.ExportParameters(false);
                var publicJwk = new JsonWebKey
                {
                    Kty = "RSA", Kid = key.KeyId, Use = "sig", Alg = SecurityAlgorithms.RsaSha256,
                    N = Base64UrlEncoder.Encode(parameters.Modulus), E = Base64UrlEncoder.Encode(parameters.Exponent)
                };
                var jwks = JsonSerializer.Serialize(new { keys = new[] { publicJwk } });
                services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
                    options.ConfigurationManager = new ConfigurationManager<OpenIdConnectConfiguration>(
                        JwksUrl, new SupabaseJwksRetriever(Issuer), new TestOnlyJwksRetriever(jwks)));
                services.RemoveAll<SupabaseFileStorage>();
                services.AddTransient(provider => new SupabaseFileStorage(new HttpClient(storage, disposeHandler: false),
                    provider.GetRequiredService<IConfiguration>(),
                    provider.GetRequiredService<BuildTrack.Application.Common.Interfaces.ICurrentUser>(),
                    provider.GetRequiredService<Microsoft.AspNetCore.Http.IHttpContextAccessor>()));
            });
        }
    }

    private sealed class TestOnlyJwksRetriever(string jwks) : IDocumentRetriever
    {
        public Task<string> GetDocumentAsync(string address, CancellationToken ct)
        {
            Assert.Equal(JwksUrl, address);
            return Task.FromResult(jwks);
        }
    }

    private sealed class TestOnlyStorageHandler(SecurityKey signingKey) : HttpMessageHandler
    {
        private readonly Dictionary<string, byte[]> _objects = new();
        public byte[]? UploadedBytes { get; private set; }
        public int SigningCalls { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Assert.Equal(new Uri(SupabaseUrl).Host, request.RequestUri!.Host);
            Assert.Equal("publishable-test-only", request.Headers.GetValues("apikey").Single());
            var principal = new JwtSecurityTokenHandler { MapInboundClaims = false }.ValidateToken(
                request.Headers.Authorization!.Parameter, new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true, IssuerSigningKey = signingKey, ValidateIssuer = true,
                    ValidIssuer = Issuer, ValidateAudience = true, ValidAudience = "authenticated",
                    ValidateLifetime = true, ValidAlgorithms = [SecurityAlgorithms.RsaSha256]
                }, out _);
            var owner = principal.FindFirst("sub")!.Value;
            var path = request.RequestUri.AbsolutePath;
            const string uploadPrefix = "/storage/v1/object/buildtrack-private/";
            const string signPrefix = "/storage/v1/object/sign/buildtrack-private/";
            if (path.StartsWith(uploadPrefix, StringComparison.Ordinal))
            {
                var name = path[uploadPrefix.Length..];
                Assert.StartsWith(owner + "/", name);
                UploadedBytes = await request.Content!.ReadAsByteArrayAsync(ct);
                _objects.Add(name, UploadedBytes);
                return new(HttpStatusCode.OK) { Content = new StringContent("{}") };
            }
            Assert.StartsWith(signPrefix, path);
            var objectName = path[signPrefix.Length..];
            Assert.StartsWith(owner + "/", objectName);
            Assert.True(_objects.ContainsKey(objectName));
            SigningCalls++;
            return new(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(new { signedURL = "/object/sign/buildtrack-private/" + objectName + "?token=test-only-short-lived" })
            };
        }
    }
}
