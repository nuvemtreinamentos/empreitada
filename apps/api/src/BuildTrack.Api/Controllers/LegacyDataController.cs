using BuildTrack.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController, Authorize, Route("api/legacy-data")]
public class LegacyDataController(LegacyQuarantineWriter writer) : ControllerBase
{
    [HttpPost("quarantine"), RequestSizeLimit(24 * 1024 * 1024)]
    public async Task<ActionResult<QuarantineLegacyDataResult>> Quarantine(QuarantineLegacyDataRequest request, CancellationToken ct)
    {
        try { return await writer.WriteAsync(request, ct); }
        catch (ArgumentException exception) { return Problem(statusCode: 400, detail: exception.Message); }
    }
}
