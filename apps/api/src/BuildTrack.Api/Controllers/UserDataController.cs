using BuildTrack.Application.UserData;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController, Authorize, Route("api/user-data")]
public class UserDataController(UserDataRepository documents) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<UserDataDto>>> List(CancellationToken ct) =>
        (await documents.ListAsync(ct: ct)).Where(d => !d.Key.StartsWith("server:", StringComparison.OrdinalIgnoreCase)).ToList();

    [HttpPut, RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<UserDataDto>> Put(PutUserDataRequest request, CancellationToken ct)
    {
        try
        {
            UserDataRepository.Validate(request.Key, request.Value, frontend: true);
            return await documents.PutAsync(request.Key, request.Value, request.ExpectedRevision, ct);
        }
        catch (ArgumentException e) { return Problem(statusCode: 400, detail: e.Message); }
        catch (DocumentConflictException e) { return Problem(statusCode: 409, detail: e.Message); }
    }

    [HttpDelete]
    public async Task<IActionResult> Delete([FromQuery] string key, [FromQuery] Guid expectedRevision, CancellationToken ct)
    {
        try
        {
            UserDataRepository.Validate(key, "", frontend: true);
            if (expectedRevision == Guid.Empty) return Problem(statusCode: 400, detail: "expectedRevision is required.");
            await documents.DeleteAsync(key, expectedRevision, ct);
            return NoContent();
        }
        catch (ArgumentException e) { return Problem(statusCode: 400, detail: e.Message); }
        catch (DocumentConflictException e) { return Problem(statusCode: 409, detail: e.Message); }
    }
}
