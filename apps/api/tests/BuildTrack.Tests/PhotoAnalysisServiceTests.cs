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
    [Fact]
    public async Task AnalyzeDirect_ModelFailureDoesNotInventProgressOrFindings()
    {
        using var context = CreateInMemoryDbContext();
        var llm = new Mock<ILlmProvider>();
        llm.Setup(provider => provider.GenerateStructuredAsync<StructuredPhotoAnalysisLlmOutput>(
            It.IsAny<LlmPrompt>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new LlmStructuredResponse<StructuredPhotoAnalysisLlmOutput>(false, null, "", "Model unavailable"));
        var service = new PhotoAnalysisService(context, new Mock<IDetector>().Object, llm.Object,
            NullLogger<PhotoAnalysisService>.Instance);
        var result = await service.AnalyzeDirectAsync([1, 2, 3]);
        Assert.False(result.Success);
        Assert.Null(result.StageProgressPercent);
        Assert.Null(result.OverallProgressPercent);
        Assert.Empty(result.DetectedTrades);
        Assert.Empty(result.SafetyIssues);
        Assert.Equal("", result.FormattedSummary);
        Assert.Contains("Model unavailable", result.ErrorMessage);
    }

    private ApplicationDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(options, new AuthenticatedTestUser());
    }

    [Fact]
    public async Task AnalyzePhoto_ExecutesYoloAndLlm_UpdatesMilestoneProgress()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var organization = new Organization { Name = "Test organization" };
        context.Organizations.Add(organization);
        await context.SaveChangesAsync();
        var project = new Project { Name = "Casa Alvorada", OrganizationId = organization.Id };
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
        mockDetector.Setup(d => d.DetectAsync(It.IsAny<byte[]>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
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
        var result = await service.AnalyzePhotoAsync(photo.Id, [0xFF, 0xD8, 0xFF]);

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

    [Fact]
    public async Task AnalyzeDirect_ReturnsScheduleDescriptionAndDualProgressPercentages_WithoutBoundingBoxes()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var mockDetector = new Mock<IDetector>();
        var mockLlm = new Mock<ILlmProvider>();

        var fakeLlmOutput = new StructuredPhotoAnalysisLlmOutput(
            MilestoneDetected: "Fundações & Terraplenagem",
            EstimatedProgressDelta: 5.0m,
            OverallMilestoneProgress: 30.0m,
            DetectedTrades: new List<string> { "Operador de Perfuratriz", "Servente" },
            SafetyIssues: new List<string>(),
            QualityIssues: new List<string> { "Locação das estacas conforme projeto estrutural" },
            RecommendedActions: new List<string> { "Concluir fôrmas e armaduras das vigas baldrame" },
            ModelConfidence: 0.95m,
            ScheduleDescription: "Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem.",
            StageProgressPercent: 30.0m,
            OverallProgressPercent: 5.0m,
            FormattedSummary: "Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado 30% concluído da fundação, e 5% da construção como um todo."
        );

        mockLlm.Setup(l => l.GenerateStructuredAsync<StructuredPhotoAnalysisLlmOutput>(It.IsAny<LlmPrompt>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new LlmStructuredResponse<StructuredPhotoAnalysisLlmOutput>(
                Success: true,
                Data: fakeLlmOutput,
                RawText: "{\"milestoneDetected\": \"Fundações & Terraplenagem\"}",
                ErrorMessage: null,
                TotalTokens: 120
            ));

        var service = new PhotoAnalysisService(
            context,
            mockDetector.Object,
            mockLlm.Object,
            NullLogger<PhotoAnalysisService>.Instance
        );

        var photoBytes = new byte[] { 0x89, 0x50, 0x4E, 0x47 };

        // Act
        var result = await service.AnalyzeDirectAsync(photoBytes, "Residencial Bamboo", "Fundações & Terraplenagem");

        // Assert
        Assert.NotNull(result);
        Assert.Equal("Fundações & Terraplenagem", result.MilestoneDetected);
        Assert.Equal(30.0m, result.StageProgressPercent);
        Assert.Equal(5.0m, result.OverallProgressPercent);
        Assert.Contains("Perfurações realizadas", result.ScheduleDescription);
        Assert.Contains("Estimado 30% concluído da fundação, e 5% da construção como um todo", result.FormattedSummary);
        Assert.Empty(result.DetectedElements); // No contours or bounding boxes
    }
}

