using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Crews;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CrewsController : ControllerBase
{
    private readonly ICrewCapacityForecastService _crewService;
    private readonly IApplicationDbContext _context;

    public CrewsController(ICrewCapacityForecastService crewService, IApplicationDbContext context)
    {
        _crewService = crewService;
        _context = context;
    }

    [HttpGet("projects/{projectId:guid}/forecast")]
    public async Task<ActionResult<CrewLookaheadForecastResult>> Get4WeekForecast(
        Guid projectId,
        CancellationToken ct)
    {
        var project = await _context.Projects
            .Include(p => p.Organization)
            .FirstOrDefaultAsync(p => p.Id == projectId, ct);

        if (project == null) return NotFound("Project not found");

        var workersFromDb = await _context.CrewMembers
            .Include(c => c.Trade)
            .Where(c => c.OrganizationId == project.OrganizationId)
            .ToListAsync(ct);

        var workers = workersFromDb.Select(w => new WorkerCapacityInfo(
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
            w.HasSafetyBlock ? (!w.Nr18Certified ? "Pendente reciclagem NR-18" : "ASO periódico vencido") : null
        )).ToList();

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        return StatusCode(503, new { error = "Cadastre demandas semanais reais antes de gerar a previsão de equipes." });
    }

    [HttpGet("organization/{orgId:guid}")]
    public async Task<ActionResult> GetOrganizationCrews(Guid orgId, CancellationToken ct)
    {
        var crew = await _context.CrewMembers
            .AsNoTracking()
            .Include(c => c.Trade)
            .Where(c => c.OrganizationId == orgId)
            .Select(c => new
            {
                c.Id,
                c.FullName,
                Trade = c.Trade != null ? c.Trade.Name : null,
                TradeCode = c.Trade != null ? c.Trade.Code : null,
                c.HourlyRate,
                c.Active,
                c.Nr18Certified,
                c.Nr35Certified,
                c.MedicalExamValidUntil,
                c.HasSafetyBlock
            })
            .ToListAsync(ct);

        return Ok(crew);
    }
}
