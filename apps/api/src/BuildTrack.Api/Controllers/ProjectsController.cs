using BuildTrack.Application.Projects;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProjectsController : ControllerBase
{
    private readonly IProjectService _projectService;

    public ProjectsController(IProjectService projectService)
    {
        _projectService = projectService;
    }

    [HttpGet]
    public async Task<ActionResult<List<ProjectSummaryDto>>> GetProjects([FromQuery] Guid? organizationId, CancellationToken ct)
    {
        // For development/demo, default to a known organization GUID if not provided
        var orgId = organizationId ?? Guid.Parse("11111111-1111-1111-1111-111111111111");
        var projects = await _projectService.GetProjectsByOrgAsync(orgId, ct);
        return Ok(projects);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult> GetProject(Guid id, CancellationToken ct)
    {
        var project = await _projectService.GetProjectByIdAsync(id, ct);
        if (project == null) return NotFound();
        return Ok(project);
    }

    [HttpPost]
    public async Task<ActionResult> CreateProject([FromBody] CreateProjectRequest request, CancellationToken ct)
    {
        var project = await _projectService.CreateProjectAsync(request, ct);
        return CreatedAtAction(nameof(GetProject), new { id = project.Id }, project);
    }

    [HttpGet("{id:guid}/milestones")]
    public async Task<ActionResult<List<MilestoneDto>>> GetMilestones(Guid id, CancellationToken ct)
    {
        var milestones = await _projectService.GetMilestonesAsync(id, ct);
        return Ok(milestones);
    }
}
