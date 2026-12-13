using BuildTrack.Application.Snapshots;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SnapshotsController : ControllerBase
{
    private readonly ISnapshotService _snapshotService;

    public SnapshotsController(ISnapshotService snapshotService)
    {
        _snapshotService = snapshotService;
    }

    [HttpGet("project/{projectId:guid}")]
    public async Task<ActionResult<List<ProjectSnapshotDto>>> GetProjectSnapshots(Guid projectId, CancellationToken ct)
    {
        var list = await _snapshotService.GetSnapshotsByProjectAsync(projectId, ct);
        return Ok(list);
    }

    [HttpGet("{snapshotId:guid}")]
    public async Task<ActionResult<ProjectSnapshotDto>> GetSnapshot(Guid snapshotId, CancellationToken ct)
    {
        var item = await _snapshotService.GetSnapshotByIdAsync(snapshotId, ct);
        if (item == null) return NotFound();
        return Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<ProjectSnapshotDto>> CreateSnapshot([FromBody] CreateSnapshotRequest request, CancellationToken ct)
    {
        var created = await _snapshotService.CreateSnapshotAsync(request, ct);
        return Ok(created);
    }

    [HttpDelete("{snapshotId:guid}")]
    public async Task<ActionResult> DeleteSnapshot(Guid snapshotId, CancellationToken ct)
    {
        var success = await _snapshotService.DeleteSnapshotAsync(snapshotId, ct);
        if (!success) return NotFound();
        return Ok(new { success = true });
    }

    [HttpGet("compare")]
    public async Task<ActionResult<SnapshotComparisonDto>> CompareSnapshots(
        [FromQuery] Guid baselineId,
        [FromQuery] Guid comparisonId,
        CancellationToken ct)
    {
        var comp = await _snapshotService.CompareSnapshotsAsync(baselineId, comparisonId, ct);
        if (comp == null) return NotFound(new { error = "One or both snapshots could not be found." });
        return Ok(comp);
    }
}
