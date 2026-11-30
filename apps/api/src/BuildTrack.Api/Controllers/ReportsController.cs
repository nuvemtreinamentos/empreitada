using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Crews;
using BuildTrack.Application.Procurement;
using BuildTrack.Application.Reporting;
using BuildTrack.Application.Scheduling;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReportsController : ControllerBase
{
    private readonly IWeeklyReportGenerator _reportGenerator;
    private readonly ICriticalPathService _criticalPathService;
    private readonly ICrewCapacityForecastService _crewService;
    private readonly IProcurementLeadTimeService _leadTimeService;
    private readonly IApplicationDbContext _context;

    public ReportsController(
        IWeeklyReportGenerator reportGenerator,
        ICriticalPathService criticalPathService,
        ICrewCapacityForecastService crewService,
        IProcurementLeadTimeService leadTimeService,
        IApplicationDbContext context)
    {
        _reportGenerator = reportGenerator;
        _criticalPathService = criticalPathService;
        _crewService = crewService;
        _leadTimeService = leadTimeService;
        _context = context;
    }

    [HttpGet("projects/{projectId:guid}/weekly-summary")]
    public async Task<ActionResult<WeeklySiteSummaryDto>> GetWeeklySummary(Guid projectId, CancellationToken ct)
    {
        var summary = await BuildSummaryDataAsync(projectId, ct);
        if (summary == null) return NotFound("Project not found");
        return Ok(summary);
    }

    [HttpGet("projects/{projectId:guid}/weekly-summary/html")]
    public async Task<IActionResult> GetWeeklySummaryHtml(Guid projectId, CancellationToken ct)
    {
        var summary = await BuildSummaryDataAsync(projectId, ct);
        if (summary == null) return NotFound("Project not found");

        var html = _reportGenerator.GenerateHtmlReport(summary);
        return Content(html, "text/html; charset=utf-8");
    }

    private async Task<WeeklySiteSummaryDto?> BuildSummaryDataAsync(Guid projectId, CancellationToken ct)
    {
        var project = await _context.Projects
            .Include(p => p.Milestones)
            .Include(p => p.BomItems)
            .FirstOrDefaultAsync(p => p.Id == projectId, ct);

        if (project == null) return null;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var startDate = project.StartDate ?? today.AddDays(-60);
        var targetEndDate = project.TargetCompletionDate ?? today.AddDays(120);

        // Schedule CPM
        var tasks = project.Milestones.OrderBy(m => m.SequenceOrder).Select((m, i) => new ScheduleTaskInput(
            m.Id,
            m.Name,
            (int)Math.Max(5, m.WeightPercentage * 2),
            i > 0 ? new List<Guid> { project.Milestones.ElementAt(i - 1).Id } : new List<Guid>(),
            m.ActualStartDate,
            (int)m.ProgressPercentage
        )).ToList();

        var scheduleResult = _criticalPathService.CalculateCriticalPath(startDate, targetEndDate, tasks);

        // Crew Lookahead
        var workersDb = await _context.CrewMembers
            .Include(w => w.Trade)
            .Where(w => w.OrganizationId == project.OrganizationId)
            .ToListAsync(ct);

        var workers = workersDb.Select(w => new WorkerCapacityInfo(
            w.Id,
            w.FullName,
            w.Trade?.Code ?? "GEN",
            w.Trade?.Name ?? "Operário Geral",
            w.HourlyRate,
            w.Active,
            w.Nr18Certified,
            w.Nr35Certified,
            w.MedicalExamValidUntil,
            w.HasSafetyBlock,
            null
        )).ToList();

        var demands = new List<WeeklyTradeDemand>
        {
            new("PED", "Pedreiro", 1, today, today.AddDays(6), 88m),
            new("SRV", "Servente", 1, today, today.AddDays(6), 88m)
        };

        var crewResult = _crewService.Calculate4WeekForecast(workers, demands, today);

        // Procurement Items
        var procurementItems = project.BomItems.Select(b => _leadTimeService.CalculateOrderByDate(
            b.Id,
            b.Name,
            b.Category,
            b.EstimatedQuantity,
            b.Unit,
            b.RequiredDate ?? today.AddDays(10),
            supplierLeadTimeDays: 5,
            safetyBufferDays: 2,
            evaluationDate: today
        )).ToList();

        var overallProgress = project.Milestones.Count > 0
            ? project.Milestones.Average(m => m.ProgressPercentage)
            : 0m;

        return _reportGenerator.GenerateSummaryData(
            project.Id,
            project.Name,
            project.Address ?? "Canteiro de Obras",
            "Eng. Thiago Alencar (CREA-SP)",
            today,
            scheduleResult,
            crewResult,
            procurementItems,
            overallProgress
        );
    }
}
