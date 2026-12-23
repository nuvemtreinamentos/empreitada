using System.Security;
using BuildTrack.Infrastructure.Services.Storage;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

public record UploadUserFileRequest(string DataUrl);
public record ResolveUserFilesRequest(List<string> References);

[ApiController, Authorize, Route("api/user-files")]
public class UserFilesController(SupabaseFileStorage storage) : ControllerBase
{
    [HttpPost, RequestSizeLimit(30 * 1024 * 1024)]
    public Task<ActionResult<UserFileDto>> Upload(UploadUserFileRequest request, CancellationToken ct) =>
        Execute(() => storage.UploadAsync(request.DataUrl, ct));

    [HttpPost("resolve")]
    public Task<ActionResult<List<UserFileDto>>> Resolve(ResolveUserFilesRequest request, CancellationToken ct) =>
        Execute(() => storage.ResolveAsync(request.References, ct));

    private async Task<ActionResult<T>> Execute<T>(Func<Task<T>> operation)
    {
        try { return await operation(); }
        catch (ArgumentException e) { return Problem(statusCode: 400, detail: e.Message); }
        catch (SecurityException e) { return Problem(statusCode: 403, detail: e.Message); }
        catch (UnauthorizedAccessException e) { return Problem(statusCode: 401, detail: e.Message); }
        catch (StorageUnavailableException e) { return Problem(statusCode: e.StatusCode, detail: e.Message); }
    }
}
