using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Projects;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace BuildTrack.Tests;

public class ProjectServiceTests
{
    private ApplicationDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(options, new AuthenticatedTestUser());
    }

    [Fact]
    public async Task CreateProject_InitializesStandardConstructionPhases()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var service = new ProjectService(context);
        var orgId = Guid.NewGuid();
        context.Organizations.Add(new Organization { Id = orgId, Name = "Test organization" });
        await context.SaveChangesAsync();

        var request = new CreateProjectRequest(
            OrganizationId: orgId,
            Name: "Casa Alvorada",
            Description: "Residência Unifamiliar em Campinas",
            Address: "Rua das Palmeiras, 100",
            City: "Campinas",
            State: "SP",
            Budget: 650000m,
            Currency: "BRL",
            TotalAreaM2: 220m
        );

        // Act
        var project = await service.CreateProjectAsync(request);

        // Assert
        Assert.NotNull(project);
        Assert.Equal("Casa Alvorada", project.Name);
        Assert.Equal(8, project.Milestones.Count);

        var milestones = await service.GetMilestonesAsync(project.Id);
        Assert.Equal(8, milestones.Count);

        // Weights sum up to 100%
        var totalWeight = milestones.Sum(m => m.WeightPercentage);
        Assert.Equal(100m, totalWeight);
    }

    [Fact]
    public async Task GetProjectsByOrg_CalculatesWeightedProgressCorrectly()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var orgId = Guid.NewGuid();
        context.Organizations.Add(new Organization { Id = orgId, Name = "Test organization" });
        await context.SaveChangesAsync();
        var project = new Project
        {
            OrganizationId = orgId,
            Name = "Edifício Horizonte",
            Budget = 2000000m
        };

        // Milestone 1: weight 40%, progress 100% -> contribution 40%
        project.Milestones.Add(new Milestone
        {
            ProjectId = project.Id,
            Name = "Fundações",
            SequenceOrder = 1,
            WeightPercentage = 40m,
            ProgressPercentage = 100m
        });

        // Milestone 2: weight 60%, progress 50% -> contribution 30%
        project.Milestones.Add(new Milestone
        {
            ProjectId = project.Id,
            Name = "Estrutura",
            SequenceOrder = 2,
            WeightPercentage = 60m,
            ProgressPercentage = 50m
        });

        context.Projects.Add(project);
        await context.SaveChangesAsync();

        var service = new ProjectService(context);

        // Act
        var summaries = await service.GetProjectsByOrgAsync(orgId);

        // Assert
        Assert.Single(summaries);
        var summary = summaries[0];
        // 40% * 100% + 60% * 50% = 40 + 30 = 70%
        Assert.Equal(70m, summary.OverallProgressPercentage);
    }
}
