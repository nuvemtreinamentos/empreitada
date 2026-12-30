using System.Net;
using System.Security;
using BuildTrack.Infrastructure.Services.Storage;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;

namespace BuildTrack.Tests;

public class UserFileStorageTests
{
    private sealed class Handler(Func<HttpRequestMessage, Task<HttpResponseMessage>> response) : HttpMessageHandler
    {
        public int Calls { get; private set; }
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Calls++;
            return response(request);
        }
    }

    private static SupabaseFileStorage Storage(Guid owner, Handler handler, bool configured = true)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(configured ? new Dictionary<string, string?>
        {
            ["SUPABASE_URL"] = "https://test.supabase.co", ["SUPABASE_PUBLISHABLE_KEY"] = "publishable-test-only"
        } : new()).Build();
        var context = new DefaultHttpContext();
        context.Request.Headers.Authorization = "Bearer user-test-jwt";
        return new(new HttpClient(handler), configuration, new AuthenticatedTestUser(owner), new HttpContextAccessor { HttpContext = context });
    }

    [Fact]
    public async Task UploadUsesUserJwtAndPublishableKeyThenReturnsStablePrivateReference()
    {
        var owner = Guid.NewGuid();
        var handler = new Handler(async request =>
        {
            Assert.Equal("Bearer user-test-jwt", request.Headers.Authorization!.ToString());
            Assert.Equal("publishable-test-only", request.Headers.GetValues("apikey").Single());
            Assert.Contains($"/buildtrack-private/{owner:D}/", request.RequestUri!.AbsolutePath);
            if (request.RequestUri.AbsolutePath.Contains("/object/sign/"))
            {
                Assert.Contains("900", await request.Content!.ReadAsStringAsync());
                return new(HttpStatusCode.OK) { Content = new StringContent("""{"signedURL":"/object/sign/buildtrack-private/test?token=short-lived"}""") };
            }
            Assert.Equal(new byte[] { 1, 2, 3 }, await request.Content!.ReadAsByteArrayAsync());
            Assert.Equal("application/pdf", request.Content.Headers.ContentType!.MediaType);
            return new(HttpStatusCode.OK) { Content = new StringContent("{}") };
        });
        var result = await Storage(owner, handler).UploadAsync("data:application/pdf;base64,AQID");
        Assert.StartsWith($"supabase-file:{owner:D}/", result.Reference);
        Assert.EndsWith(".pdf", result.Reference);
        Assert.StartsWith("https://test.supabase.co/storage/v1/object/sign/", result.Url);
        Assert.Equal(2, handler.Calls);
    }

    [Fact]
    public async Task ForeignOwnerAndTraversalAreRejectedWithoutStorageRequests()
    {
        var handler = new Handler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)));
        var owner = Guid.NewGuid();
        var storage = Storage(owner, handler);
        await Assert.ThrowsAsync<SecurityException>(() => storage.ResolveAsync([$"supabase-file:{Guid.NewGuid():D}/{Guid.NewGuid():D}.png"]));
        await Assert.ThrowsAsync<ArgumentException>(() => storage.ResolveAsync([$"supabase-file:{owner:D}/../file.png"]));
        await Assert.ThrowsAsync<ArgumentException>(() => storage.UploadAsync("data:image/png;base64,not-base64!"));
        Assert.Equal(0, handler.Calls);
    }

    [Theory]
    [InlineData(true, 502)]
    [InlineData(false, 503)]
    public async Task MissingConfigurationOrFailedStorageNeverReturnsFakeUrl(bool configured, int status)
    {
        var handler = new Handler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)));
        var storage = Storage(Guid.NewGuid(), handler, configured);
        var error = await Assert.ThrowsAsync<StorageUnavailableException>(() => storage.UploadAsync("data:application/pdf;base64,AQID"));
        Assert.Equal(status, error.StatusCode);
        Assert.Equal(configured ? 1 : 0, handler.Calls);
    }

    [Fact]
    public async Task SigningUpstreamFailureIsExplicitAndReturnsNoResolvedReferences()
    {
        var owner = Guid.NewGuid();
        var handler = new Handler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.Forbidden)));
        var error = await Assert.ThrowsAsync<StorageUnavailableException>(() =>
            Storage(owner, handler).ResolveAsync([$"supabase-file:{owner:D}/{Guid.NewGuid():D}.png"]));
        Assert.Equal(502, error.StatusCode);
        Assert.Equal(1, handler.Calls);
    }

    [Fact]
    public async Task QueuedFileIsReadBackWithoutASessionAndAlwaysUnderTheSameName()
    {
        var owner = Guid.NewGuid();
        var uploads = new List<string>();
        var handler = new Handler(request =>
        {
            var path = request.RequestUri!.AbsolutePath;
            if (request.Method == HttpMethod.Get)
            {
                Assert.Null(request.Headers.Authorization);
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent([1, 2, 3]) });
            }
            if (!path.Contains("/object/sign/")) uploads.Add(path);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("""{"signedURL":"/object/sign/buildtrack-private/test?token=week"}""")
            });
        });
        var storage = Storage(owner, handler);

        var reference = await storage.StoreAsync([1, 2, 3], "application/pdf", default);
        await storage.UploadAsync("data:application/pdf;base64,AQID");

        Assert.Equal(new byte[] { 1, 2, 3 }, await storage.ReadAsync(reference, default));
        Assert.Equal(uploads[0], uploads[1]);
        await Assert.ThrowsAsync<StorageUnavailableException>(() => storage.ReadAsync("https://other.example/file", default));
    }

    [Theory]
    [InlineData("application/acad", "dwg")]
    [InlineData("image/vnd.dwg", "dwg")]
    [InlineData("application/dxf", "dxf")]
    [InlineData("application/octet-stream", "bin")]
    public async Task GenericAndCadDocumentsUseStablePrivateReferences(string mime, string extension)
    {
        var owner = Guid.NewGuid();
        var handler = new Handler(request => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = request.RequestUri!.AbsolutePath.Contains("/object/sign/")
                ? new StringContent("""{"signedURL":"/object/sign/buildtrack-private/test?token=test-only"}""")
                : new StringContent("{}")
        }));
        var file = await Storage(owner, handler).UploadAsync($"data:{mime};base64,AQID");
        Assert.EndsWith("." + extension, file.Reference);
        Assert.StartsWith($"supabase-file:{owner:D}/", file.Reference);
    }
}
