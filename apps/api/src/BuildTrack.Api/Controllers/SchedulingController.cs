using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Scheduling;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SchedulingController : ControllerBase
{
    private readonly ICriticalPathService _criticalPathService;
    private readonly IApplicationDbContext _context;

    public SchedulingController(ICriticalPathService criticalPathService, IApplicationDbContext context)
    {
        _criticalPathService = criticalPathService;
        _context = context;
    }

    public record ReforecastRequest(
        Guid? SlippingTaskId = null,
        int AdditionalSlipDays = 0
    );

    [HttpPost("projects/{projectId:guid}/reforecast")]
    public async Task<ActionResult<ScheduleReforecastResult>> ReforecastSchedule(
        Guid projectId,
        [FromBody] ReforecastRequest? request,
        CancellationToken ct)
    {
        var project = await _context.Projects
            .Include(p => p.Milestones)
            .FirstOrDefaultAsync(p => p.Id == projectId, ct);

        if (project == null) return NotFound("Project not found");

        var startDate = project.StartDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var targetEndDate = project.TargetCompletionDate ?? startDate.AddDays(180);

        // Convert milestones into CPM schedule nodes
        var orderedMilestones = project.Milestones.OrderBy(m => m.SequenceOrder).ToList();
        var scheduleTasks = new List<ScheduleTaskInput>();

        for (int i = 0; i < orderedMilestones.Count; i++)
        {
            var m = orderedMilestones[i];
            var predecessors = i > 0
                ? new List<Guid> { orderedMilestones[i - 1].Id }
                : new List<Guid>();

            // Approximate duration from weight or 20 days default
            var duration = (int)Math.Max(5, m.WeightPercentage * 2);

            scheduleTasks.Add(new ScheduleTaskInput(
                m.Id,
                m.Name,
                duration,
                predecessors,
                m.ActualStartDate,
                (int)m.ProgressPercentage
            ));
        }

        var result = _criticalPathService.CalculateCriticalPath(
            startDate,
            targetEndDate,
            scheduleTasks,
            request?.AdditionalSlipDays ?? 0,
            request?.SlippingTaskId
        );

        return Ok(result);
    }
}
