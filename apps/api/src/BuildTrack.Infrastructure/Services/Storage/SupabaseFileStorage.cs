using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security;
using System.Security.Cryptography;
using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Procurement;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;

namespace BuildTrack.Infrastructure.Services.Storage;

public record UserFileDto(string Reference, string Url);
public class StorageUnavailableException(string message, int statusCode = 503) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

public class SupabaseFileStorage(HttpClient http, IConfiguration configuration, ICurrentUser user, IHttpContextAccessor accessor)
    : IExtractionFileStore
{
    private const int LinkSeconds = 900;
    // How long a queued extraction can wait before its file has to be sent again.
    private const int ExtractionLinkSeconds = 7 * 24 * 60 * 60;
    private const string Bucket = "buildtrack-private";
    private const string Prefix = "supabase-file:";
    private const int MaxBytes = 20 * 1024 * 1024;
    private static readonly IReadOnlyDictionary<string, string> Extensions = new Dictionary<string, string>
    {
        ["image/png"] = "png", ["image/jpeg"] = "jpg", ["image/webp"] = "webp",
        ["application/pdf"] = "pdf", ["text/plain"] = "txt", ["text/csv"] = "csv",
        ["application/zip"] = "zip", ["application/octet-stream"] = "bin",
        ["application/acad"] = "dwg", ["application/x-acad"] = "dwg",
        ["application/autocad_dwg"] = "dwg", ["application/dwg"] = "dwg",
        ["application/x-dwg"] = "dwg", ["image/vnd.dwg"] = "dwg",
        ["image/x-dwg"] = "dwg", ["application/dxf"] = "dxf",
        ["application/x-dxf"] = "dxf", ["image/vnd.dxf"] = "dxf", ["image/x-dxf"] = "dxf"
    };

    public async Task<UserFileDto> UploadAsync(string dataUrl, CancellationToken ct = default)
    {
        RequireOwner();
        if (string.IsNullOrEmpty(dataUrl) || dataUrl.Length > 28 * 1024 * 1024 || !dataUrl.StartsWith("data:", StringComparison.Ordinal))
            throw new ArgumentException("A base64 data URL of at most 20 MiB is required.");
        var comma = dataUrl.IndexOf(',');
        if (comma < 0 || comma > 100 || !dataUrl[..comma].EndsWith(";base64", StringComparison.Ordinal))
            throw new ArgumentException("A base64 data URL is required.");
        var mime = dataUrl[5..(comma - 7)].ToLowerInvariant();
        byte[] bytes;
        try { bytes = Convert.FromBase64String(dataUrl[(comma + 1)..]); }
        catch (FormatException) { throw new ArgumentException("Invalid base64 file content."); }
        return await ResolveOneAsync(await PutAsync(bytes, mime, ct), ct);
    }

    public async Task<string> StoreAsync(byte[] content, string contentType, CancellationToken ct) =>
        (await ResolveOneAsync(await PutAsync(content, contentType, ct), ct, ExtractionLinkSeconds)).Url;

    public async Task<byte[]> ReadAsync(string reference, CancellationToken ct)
    {
        if (!Uri.TryCreate(reference, UriKind.Absolute, out var url) || url.Scheme != "https"
            || !Uri.TryCreate(configuration["SUPABASE_URL"], UriKind.Absolute, out var baseUrl) || url.Host != baseUrl.Host)
            throw new StorageUnavailableException("Arquivo indisponível no Storage.", 410);
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        using var response = await SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
            throw new StorageUnavailableException("Arquivo indisponível no Storage.",
                (int)response.StatusCode >= 500 || (int)response.StatusCode == 429 ? 503 : 410);
        return await response.Content.ReadAsByteArrayAsync(ct);
    }

    private async Task<string> PutAsync(byte[] bytes, string mime, CancellationToken ct)
    {
        var owner = RequireOwner();
        if (!Extensions.TryGetValue(mime, out var extension)) throw new ArgumentException("Unsupported file media type.");
        if (bytes.Length == 0 || bytes.Length > MaxBytes) throw new ArgumentException("File must contain 1 byte to 20 MiB.");
        // Named after the content, so sending a file again does not take more space.
        var path = $"{owner:D}/{new Guid(SHA256.HashData(bytes).AsSpan(0, 16)):D}.{extension}";
        using var request = CreateRequest(HttpMethod.Post, $"object/{Bucket}/{path}");
        request.Headers.Add("x-upsert", "true");
        request.Content = new ByteArrayContent(bytes);
        request.Content.Headers.ContentType = new MediaTypeHeaderValue(mime);
        using var response = await SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var reason = await response.Content.ReadAsStringAsync(ct);
            throw new StorageUnavailableException(
                $"Supabase private file upload failed (HTTP {(int)response.StatusCode}: {reason[..Math.Min(reason.Length, 300)]}).", 502);
        }
        return Prefix + path;
    }

    public async Task<List<UserFileDto>> ResolveAsync(IReadOnlyList<string> references, CancellationToken ct = default)
    {
        if (references == null || references.Count > 100) throw new ArgumentException("At most 100 references are accepted.");
        foreach (var reference in references) ValidateReference(reference);
        var results = new List<UserFileDto>();
        foreach (var reference in references) results.Add(await ResolveOneAsync(reference, ct));
        return results;
    }

    private string ValidateReference(string reference)
    {
        var owner = RequireOwner();
        if (string.IsNullOrEmpty(reference) || !reference.StartsWith(Prefix, StringComparison.Ordinal))
            throw new ArgumentException("Invalid Supabase file reference.");
        var path = reference[Prefix.Length..];
        var parts = path.Split('/');
        if (parts.Length != 2 || !Guid.TryParseExact(parts[0], "D", out var pathOwner))
            throw new ArgumentException("Invalid Supabase file path.");
        if (pathOwner != owner) throw new SecurityException("File does not belong to the authenticated user.");
        var name = parts[1].Split('.');
        if (parts[0] != owner.ToString("D") || name.Length != 2 || !Guid.TryParseExact(name[0], "D", out _)
            || !Extensions.Values.Contains(name[1]))
            throw new ArgumentException("Invalid Supabase file path.");
        return path;
    }

    private async Task<UserFileDto> ResolveOneAsync(string reference, CancellationToken ct, int expiresIn = LinkSeconds)
    {
        var path = ValidateReference(reference);
        using var request = CreateRequest(HttpMethod.Post, $"object/sign/{Bucket}/{path}");
        request.Content = JsonContent.Create(new { expiresIn });
        using var response = await SendAsync(request, ct);
        if (!response.IsSuccessStatusCode) throw new StorageUnavailableException("Supabase private file signing failed.", 502);
        try
        {
            using var json = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
            var signed = json.RootElement.GetProperty("signedURL").GetString();
            if (string.IsNullOrWhiteSpace(signed)) throw new JsonException();
            var baseUrl = configuration["SUPABASE_URL"]!.TrimEnd('/');
            var url = signed.StartsWith("https://", StringComparison.Ordinal)
                ? new Uri(signed) : new Uri(baseUrl + "/storage/v1" + (signed.StartsWith('/') ? signed : "/" + signed));
            if (url.Scheme != "https" || url.Host != new Uri(baseUrl).Host) throw new JsonException();
            return new(reference, url.AbsoluteUri);
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or UriFormatException)
        { throw new StorageUnavailableException("Supabase returned an invalid signed file URL.", 502); }
    }

    private Guid RequireOwner() => user.UserId is Guid id && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException("Authenticated owner required.");

    private HttpRequestMessage CreateRequest(HttpMethod method, string route)
    {
        var url = configuration["SUPABASE_URL"];
        var key = configuration["SUPABASE_PUBLISHABLE_KEY"];
        if (!Uri.TryCreate(url, UriKind.Absolute, out var baseUrl) || baseUrl.Scheme != "https" || string.IsNullOrWhiteSpace(key))
            throw new StorageUnavailableException("Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for private Storage.");
        var authorization = accessor.HttpContext?.Request.Headers.Authorization.ToString();
        if (authorization == null || !authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException("User JWT required for Supabase Storage.");
        var request = new HttpRequestMessage(method, baseUrl.AbsoluteUri.TrimEnd('/') + "/storage/v1/" + route);
        request.Headers.TryAddWithoutValidation("apikey", key);
        request.Headers.Authorization = AuthenticationHeaderValue.Parse(authorization);
        return request;
    }

    private async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        try { return await http.SendAsync(request, ct); }
        catch (HttpRequestException) { throw new StorageUnavailableException("Supabase Storage is unreachable."); }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested) { throw new StorageUnavailableException("Supabase Storage timed out."); }
    }
}
