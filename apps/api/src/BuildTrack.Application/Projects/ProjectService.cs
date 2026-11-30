using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Application.Projects;

public interface IProjectService
{
    Task<List<ProjectSummaryDto>> GetProjectsByOrgAsync(Guid organizationId, CancellationToken ct = default);
    Task<Project?> GetProjectByIdAsync(Guid projectId, CancellationToken ct = default);
    Task<Project> CreateProjectAsync(CreateProjectRequest request, CancellationToken ct = default);
    Task<List<MilestoneDto>> GetMilestonesAsync(Guid projectId, CancellationToken ct = default);
}

public class ProjectService : IProjectService
{
    private readonly IApplicationDbContext _context;

    public ProjectService(IApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<ProjectSummaryDto>> GetProjectsByOrgAsync(Guid organizationId, CancellationToken ct = default)
    {
        var projects = await _context.Projects
            .AsNoTracking()
            .Where(p => p.OrganizationId == organizationId)
            .Include(p => p.Milestones)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync(ct);

        return projects.Select(p =>
        {
            var totalWeight = p.Milestones.Sum(m => m.WeightPercentage);
            var weightedProgress = totalWeight > 0
                ? p.Milestones.Sum(m => (m.ProgressPercentage * m.WeightPercentage) / 100m)
                : (p.Milestones.Count > 0 ? p.Milestones.Average(m => m.ProgressPercentage) : 0m);

            return new ProjectSummaryDto(
                p.Id,
                p.OrganizationId,
                p.Name,
                p.Description,
                p.City,
                p.State,
                p.Status,
                p.Budget,
                p.Currency,
                p.TotalAreaM2,
                Math.Round(weightedProgress, 2),
                p.Milestones.Count
            );
        }).ToList();
    }

    public async Task<Project?> GetProjectByIdAsync(Guid projectId, CancellationToken ct = default)
    {
        return await _context.Projects
            .Include(p => p.Milestones.OrderBy(m => m.SequenceOrder))
            .FirstOrDefaultAsync(p => p.Id == projectId, ct);
    }

    public async Task<Project> CreateProjectAsync(CreateProjectRequest request, CancellationToken ct = default)
    {
        var project = new Project
        {
            OrganizationId = request.OrganizationId,
            Name = request.Name,
            Description = request.Description,
            Address = request.Address,
            City = request.City,
            State = request.State,
            Budget = request.Budget,
            Currency = request.Currency,
            TotalAreaM2 = request.TotalAreaM2,
            CubRegionalCode = request.CubRegionalCode,
            StartDate = request.StartDate,
            TargetCompletionDate = request.TargetCompletionDate,
            Status = ProjectStatus.Planning
        };

        // Create standard Brazilian construction phases/milestones as default setup
        var defaultPhases = new (string Name, string Description, int Order, decimal Weight)[]
        {
            ("Serviços Preliminares & Canteiro", "Mobilização, terraplenagem, contenções e locação da obra", 1, 5m),
            ("Fundações & Baldrame", "Estacas, sapatas, vigas baldrame e impermeabilização", 2, 12m),
            ("Estrutura & Alvenaria", "Pilares, vigas, lajes maciças/treliçadas e paredes de vedação", 3, 25m),
            ("Cobertura & Telhado", "Madeiramento/estrutura metálica, telhas e calhas", 4, 8m),
            ("Instalações Hidráulicas & Sanitárias", "Tubulações de água fria/quente, esgoto e águas pluviais", 5, 10m),
            ("Instalações Elétricas & Dados", "Eletrodutos, fiação, quadro de distribuição e cabeamento", 6, 8m),
            ("Revestimentos & Acabamentos", "Chapisco, reboco, pisos, azulejos e gesso", 7, 20m),
            ("Pintura, Louças & Entrega", "Emassamento, pintura interna/externa, metais e limpeza final", 8, 12m)
        };

        foreach (var phase in defaultPhases)
        {
            project.Milestones.Add(new Milestone
            {
                ProjectId = project.Id,
                Name = phase.Name,
                Description = phase.Description,
                SequenceOrder = phase.Order,
                WeightPercentage = phase.Weight,
                ProgressPercentage = 0m,
                Status = MilestoneStatus.Pending
            });
        }

        _context.Projects.Add(project);
        await _context.SaveChangesAsync(ct);

        return project;
    }

    public async Task<List<MilestoneDto>> GetMilestonesAsync(Guid projectId, CancellationToken ct = default)
    {
        return await _context.Milestones
            .AsNoTracking()
            .Where(m => m.ProjectId == projectId)
            .OrderBy(m => m.SequenceOrder)
            .Select(m => new MilestoneDto(
                m.Id,
                m.ProjectId,
                m.Name,
                m.Description,
                m.SequenceOrder,
                m.WeightPercentage,
                m.ProgressPercentage,
                m.Status,
                m.TargetStartDate,
                m.TargetEndDate
            ))
            .ToListAsync(ct);
    }
}
