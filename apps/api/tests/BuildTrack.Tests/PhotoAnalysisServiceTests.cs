using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.SitePhotos;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace BuildTrack.Tests;

public class PhotoAnalysisServiceTests
{
    private ApplicationDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(options);
    }

    [Fact]
    public async Task AnalyzePhoto_ExecutesYoloAndQwenLlm_UpdatesMilestoneProgress()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var project = new Project { Name = "Casa Alvorada" };
        var milestone = new Milestone
        {
            ProjectId = project.Id,
            Name = "Estrutura & Alvenaria",
            ProgressPercentage = 15m,
            Status = MilestoneStatus.InProgress
        };
        project.Milestones.Add(milestone);
        context.Projects.Add(project);

        var photo = new SitePhoto
        {
            ProjectId = project.Id,
            MilestoneId = milestone.Id,
            UploadedBy = Guid.NewGuid(),
            StoragePath = "photos/site-photo-1.jpg"
        };
        context.SitePhotos.Add(photo);
        await context.SaveChangesAsync();

        var mockDetector = new Mock<IDetector>();
        mockDetector.Setup(d => d.DetectByUrlAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new DetectorResult(
                "img-1",
                new List<DetectedElementDto>
                {
                    new("rebar", 0.92f, new BoundingBox(10, 20, 200, 300)),
                    new("hard_hat", 0.88f, new BoundingBox(50, 60, 100, 120))
                },
                2,
                45
            ));

        var mockLlm = new Mock<ILlmProvider>();
        var fakeLlmOutput = new StructuredPhotoAnalysisLlmOutput(
            MilestoneDetected: "Estrutura & Alvenaria",
            EstimatedProgressDelta: 10m,
            OverallMilestoneProgress: 35m,
            DetectedTrades: new List<string> { "Armador", "Carpinteiro" },
            SafetyIssues: new List<string>(),
            QualityIssues: new List<string> { "Verificar espaçamento de estribos na viga V102" },
            RecommendedActions: new List<string> { "Liberar concretagem após conferência do responsável técnico" },
            ModelConfidence: 0.94m
        );

        mockLlm.Setup(l => l.GenerateStructuredAsync<StructuredPhotoAnalysisLlmOutput>(It.IsAny<LlmPrompt>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new LlmStructuredResponse<StructuredPhotoAnalysisLlmOutput>(
                Success: true,
                Data: fakeLlmOutput,
                RawText: "{\"milestoneDetected\": \"Estrutura & Alvenaria\"}",
                ErrorMessage: null
            ));

        var service = new PhotoAnalysisService(
            context,
            mockDetector.Object,
            mockLlm.Object,
            NullLogger<PhotoAnalysisService>.Instance
        );

        // Act
        var result = await service.AnalyzePhotoAsync(photo.Id);

        // Assert
        Assert.NotNull(result);
        Assert.Equal(PhotoAnalysisStatus.Completed, result.Status);
        Assert.Equal("Estrutura & Alvenaria", result.MilestoneDetected);
        Assert.Equal(35m, result.OverallMilestoneProgress);
        Assert.Equal(2, result.DetectedElements.Count);
        Assert.Contains("Armador", result.DetectedTrades);

        // Verify that the milestone progress in database was updated from 15% to 35%
        var updatedMilestone = await context.Milestones.FindAsync(milestone.Id);
        Assert.NotNull(updatedMilestone);
        Assert.Equal(35m, updatedMilestone.ProgressPercentage);
    }
}
