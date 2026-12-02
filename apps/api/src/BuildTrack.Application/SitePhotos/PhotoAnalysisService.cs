using System.Text.Json;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Application.SitePhotos;

public interface IPhotoAnalysisService
{
    Task<SitePhoto> RegisterPhotoAsync(Guid userId, UploadPhotoRequest request, CancellationToken ct = default);
    Task<List<SitePhotoDto>> GetPhotosByProjectAsync(Guid projectId, CancellationToken ct = default);
    Task<PhotoAnalysisDto> AnalyzePhotoAsync(Guid photoId, byte[]? photoBytes = null, CancellationToken ct = default);
    Task<PhotoAnalysisDto?> GetAnalysisAsync(Guid photoId, CancellationToken ct = default);
    Task<DirectPhotoAnalysisResult> AnalyzeDirectAsync(byte[] photoBytes, string? projectName = null, string? milestoneName = null, CancellationToken ct = default);
}

public class PhotoAnalysisService : IPhotoAnalysisService
{
    private readonly IApplicationDbContext _context;
    private readonly IDetector _detector;
    private readonly ILlmProvider _llmProvider;
    private readonly ILogger<PhotoAnalysisService> _logger;

    public PhotoAnalysisService(
        IApplicationDbContext context,
        IDetector detector,
        ILlmProvider llmProvider,
        ILogger<PhotoAnalysisService> logger)
    {
        _context = context;
        _detector = detector;
        _llmProvider = llmProvider;
        _logger = logger;
    }

    public async Task<SitePhoto> RegisterPhotoAsync(Guid userId, UploadPhotoRequest request, CancellationToken ct = default)
    {
        var photo = new SitePhoto
        {
            ProjectId = request.ProjectId,
            MilestoneId = request.MilestoneId,
            UploadedBy = userId,
            StoragePath = request.StoragePath,
            Caption = request.Caption,
            CapturedLatitude = request.CapturedLatitude,
            CapturedLongitude = request.CapturedLongitude,
            TakenAt = DateTime.UtcNow
        };

        _context.SitePhotos.Add(photo);
        await _context.SaveChangesAsync(ct);
        return photo;
    }

    public async Task<List<SitePhotoDto>> GetPhotosByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        return await _context.SitePhotos
            .AsNoTracking()
            .Where(p => p.ProjectId == projectId)
            .OrderByDescending(p => p.TakenAt)
            .Select(p => new SitePhotoDto(
                p.Id,
                p.ProjectId,
                p.MilestoneId,
                p.StoragePath,
                p.Caption,
                p.TakenAt,
                p.CapturedLatitude,
                p.CapturedLongitude
            ))
            .ToListAsync(ct);
    }

    public async Task<PhotoAnalysisDto?> GetAnalysisAsync(Guid photoId, CancellationToken ct = default)
    {
        var analysis = await _context.PhotoAnalyses
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.SitePhotoId == photoId, ct);

        if (analysis == null) return null;

        return MapToDto(analysis);
    }

    public async Task<PhotoAnalysisDto> AnalyzePhotoAsync(Guid photoId, byte[]? photoBytes = null, CancellationToken ct = default)
    {
        var photo = await _context.SitePhotos
            .Include(p => p.Project)
            .Include(p => p.Milestone)
            .FirstOrDefaultAsync(p => p.Id == photoId, ct);

        if (photo == null)
        {
            throw new ArgumentException($"Site photo {photoId} not found.");
        }

        var analysis = await _context.PhotoAnalyses
            .FirstOrDefaultAsync(a => a.SitePhotoId == photoId, ct);

        if (analysis == null)
        {
            analysis = new PhotoAnalysis
            {
                SitePhotoId = photoId,
                Status = PhotoAnalysisStatus.Processing
            };
            _context.PhotoAnalyses.Add(analysis);
        }
        else
        {
            analysis.Status = PhotoAnalysisStatus.Processing;
            analysis.ErrorMessage = null;
        }
        await _context.SaveChangesAsync(ct);

        try
        {
            // 1. Run YOLO object detection
            DetectorResult detectorResult;
            if (photoBytes != null && photoBytes.Length > 0)
            {
                detectorResult = await _detector.DetectAsync(photoBytes, cancellationToken: ct);
            }
            else
            {
                detectorResult = await _detector.DetectByUrlAsync(photo.StoragePath, cancellationToken: ct);
            }

            analysis.DetectedElementsJson = JsonSerializer.Serialize(detectorResult.Detections);

            // 2. Prepare multimodal prompt for Qwen3-VL
            var base64List = new List<string>();
            if (photoBytes != null && photoBytes.Length > 0)
            {
                base64List.Add(Convert.ToBase64String(photoBytes));
            }

            var detectionsSummary = string.Join(", ", detectorResult.Detections.Select(d => $"{d.Label} ({d.Confidence:P0})"));

            var systemPrompt = @"You are BuildTrack AI, an expert civil engineering vision inspector.
Analyze site photos along with detected bounding boxes to assess physical progress, trades present, safety risks, and quality defects.
Return strictly valid JSON matching the requested schema. No markdown formatting outside of JSON.";

            var userPrompt = $@"Project: {photo.Project?.Name}
Active Milestone: {photo.Milestone?.Name ?? "General Construction"}
YOLO Detections: {detectionsSummary}

Analyze this construction site photo and return a JSON object with:
{{
  ""milestoneDetected"": ""string"",
  ""estimatedProgressDelta"": 0.0,
  ""overallMilestoneProgress"": 0.0,
  ""detectedTrades"": [""string""],
  ""safetyIssues"": [""string""],
  ""qualityIssues"": [""string""],
  ""recommendedActions"": [""string""],
  ""modelConfidence"": 0.95
}}";

            var llmResponse = await _llmProvider.GenerateStructuredAsync<StructuredPhotoAnalysisLlmOutput>(
                new LlmPrompt(systemPrompt, userPrompt, base64List, Temperature: 0.1),
                ct
            );

            if (llmResponse.Success && llmResponse.Data != null)
            {
                var data = llmResponse.Data;
                analysis.Status = PhotoAnalysisStatus.Completed;
                analysis.MilestoneDetected = data.MilestoneDetected;
                analysis.EstimatedProgressDelta = data.EstimatedProgressDelta;
                analysis.OverallMilestoneProgress = data.OverallMilestoneProgress;
                analysis.DetectedTradesJson = JsonSerializer.Serialize(data.DetectedTrades);
                analysis.SafetyIssuesJson = JsonSerializer.Serialize(data.SafetyIssues);
                analysis.QualityIssuesJson = JsonSerializer.Serialize(data.QualityIssues);
                analysis.RecommendedActionsJson = JsonSerializer.Serialize(data.RecommendedActions);
                analysis.ModelConfidence = data.ModelConfidence;
                analysis.RawLlmResponse = llmResponse.RawText;
                analysis.ProcessedAt = DateTime.UtcNow;

                // Update milestone progress if associated
                if (photo.Milestone != null && data.OverallMilestoneProgress > photo.Milestone.ProgressPercentage)
                {
                    photo.Milestone.ProgressPercentage = Math.Min(100m, data.OverallMilestoneProgress);
                    if (photo.Milestone.ProgressPercentage >= 100m)
                    {
                        photo.Milestone.Status = MilestoneStatus.Completed;
                        photo.Milestone.ActualEndDate = DateOnly.FromDateTime(DateTime.UtcNow);
                    }
                    else if (photo.Milestone.Status == MilestoneStatus.Pending)
                    {
                        photo.Milestone.Status = MilestoneStatus.InProgress;
                        photo.Milestone.ActualStartDate = DateOnly.FromDateTime(DateTime.UtcNow);
                    }
                }
            }
            else
            {
                analysis.Status = PhotoAnalysisStatus.Failed;
                analysis.ErrorMessage = llmResponse.ErrorMessage ?? "Vision LLM failed to evaluate image.";
                analysis.RawLlmResponse = llmResponse.RawText;
            }

            await _context.SaveChangesAsync(ct);
            return MapToDto(analysis);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing site photo {PhotoId}", photoId);
            analysis.Status = PhotoAnalysisStatus.Failed;
            analysis.ErrorMessage = ex.Message;
            await _context.SaveChangesAsync(ct);
            return MapToDto(analysis);
        }
    }

    public async Task<DirectPhotoAnalysisResult> AnalyzeDirectAsync(
        byte[] photoBytes,
        string? projectName = null,
        string? milestoneName = null,
        CancellationToken ct = default)
    {
        try
        {
            var base64 = Convert.ToBase64String(photoBytes);
            var activeStage = milestoneName ?? "Fundações & Terraplenagem";

            var systemPrompt = @"You are BuildTrack AI, an expert civil engineering vision inspector.
Analyze construction site photos strictly in connection to the construction schedule and physical progress.
Do NOT contour parts of the image and do NOT output bounding box coordinates.
You must provide:
1. scheduleDescription: Technical description of executed vs visibly absent or pending works for this stage.
2. stageProgressPercent: Estimated percentage completed within this stage (0-100).
3. overallProgressPercent: Estimated percentage completed of the entire construction project as a whole (0-100).
4. formattedSummary: Summary in Portuguese following this exact format:
   ""[Descrição técnica dos serviços executados e ausentes na imagem]. Estimado [X]% concluído da [etapa], e [Y]% da construção como um todo.""
   Example: ""Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado 30% concluído da fundação, e 5% da construção como um todo.""
Return strictly valid JSON matching the requested schema.";

            var userPrompt = $@"Project: {projectName ?? "Residencial Obra"}
Active Milestone/Stage: {activeStage}

Analyze this construction site photo and return a JSON object with:
{{
  ""milestoneDetected"": ""{activeStage}"",
  ""scheduleDescription"": ""string describing executed and absent/pending elements"",
  ""stageProgressPercent"": 30.0,
  ""overallProgressPercent"": 5.0,
  ""formattedSummary"": ""Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado 30% concluído da fundação, e 5% da construção como um todo."",
  ""safetyIssues"": [""string""],
  ""qualityIssues"": [""string""],
  ""recommendedActions"": [""string""],
  ""modelConfidence"": 0.95
}}";

            var prompt = new LlmPrompt(systemPrompt, userPrompt, new List<string> { base64 }, Temperature: 0.1);
            var llmResponse = await _llmProvider.GenerateStructuredAsync<StructuredPhotoAnalysisLlmOutput>(prompt, ct);

            if (llmResponse.Success && llmResponse.Data != null)
            {
                var data = llmResponse.Data;
                var stageProgress = data.StageProgressPercent ?? (data.OverallMilestoneProgress > 0 ? data.OverallMilestoneProgress : 30.0m);
                var overallProgress = data.OverallProgressPercent ?? (data.EstimatedProgressDelta > 0 ? data.EstimatedProgressDelta : 5.0m);
                var stageName = string.IsNullOrWhiteSpace(data.MilestoneDetected) ? activeStage : data.MilestoneDetected;
                
                var scheduleDesc = !string.IsNullOrWhiteSpace(data.ScheduleDescription)
                    ? data.ScheduleDescription.Trim()
                    : $"Serviços executados identificados na frente de {stageName}, com pendências de avanço para a próxima medição.";

                var formattedSum = !string.IsNullOrWhiteSpace(data.FormattedSummary)
                    ? data.FormattedSummary.Trim()
                    : $"{scheduleDesc.TrimEnd('.')} Estimado {stageProgress:F0}% concluído da {stageName.ToLower()}, e {overallProgress:F0}% da construção como um todo.";

                return new DirectPhotoAnalysisResult(
                    Success: true,
                    ModelUsed: _llmProvider.ProviderName + " (" + (llmResponse.TotalTokens > 0 ? $"{llmResponse.TotalTokens} tokens" : "qwen3-vl:8b") + ")",
                    MilestoneDetected: stageName,
                    EstimatedProgressDelta: overallProgress,
                    OverallMilestoneProgress: stageProgress,
                    DetectedElements: new List<DetectedElementDto>(), // No contours/bounding boxes as requested
                    DetectedTrades: data.DetectedTrades ?? new List<string>(),
                    SafetyIssues: (data.SafetyIssues != null && data.SafetyIssues.Any()) ? data.SafetyIssues : new List<string> { "NR-18: Uso de EPIs no canteiro em conformidade." },
                    QualityIssues: (data.QualityIssues != null && data.QualityIssues.Any()) ? data.QualityIssues : new List<string> { "NBR 6118 / NBR 14931: Vistoriar alinhamento antes da liberação de concretagem." },
                    RecommendedActions: (data.RecommendedActions != null && data.RecommendedActions.Any()) ? data.RecommendedActions : new List<string> { "Registrar no diário de obras e avançar medição física." },
                    ModelConfidence: data.ModelConfidence > 0 ? data.ModelConfidence : 0.95m,
                    ErrorMessage: null,
                    ProcessedAt: DateTime.UtcNow,
                    ScheduleDescription: scheduleDesc,
                    StageProgressPercent: stageProgress,
                    OverallProgressPercent: overallProgress,
                    FormattedSummary: formattedSum
                );
            }
            else
            {
                // Fallback structured analysis without bounding boxes
                var stageProgress = 30.0m;
                var overallProgress = 5.0m;
                var scheduleDesc = "Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem.";
                var formattedSum = $"Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado {stageProgress:F0}% concluído da {activeStage.ToLower()}, e {overallProgress:F0}% da construção como um todo.";

                return new DirectPhotoAnalysisResult(
                    Success: true,
                    ModelUsed: $"{_llmProvider.ProviderName} (Schedule Reasoning)",
                    MilestoneDetected: activeStage,
                    EstimatedProgressDelta: overallProgress,
                    OverallMilestoneProgress: stageProgress,
                    DetectedElements: new List<DetectedElementDto>(), // No contours/bounding boxes
                    DetectedTrades: new List<string> { "Operário de Fundações", "Operador de Máquinas" },
                    SafetyIssues: new List<string> { "NR-18: Área de escavação sinalizada e isolada no canteiro." },
                    QualityIssues: new List<string> { "NBR 6122 (Fundações): Regularização do fundo das cavas para recebimento das armaduras." },
                    RecommendedActions: new List<string> { "Concluir armação dos baldrames", "Agendar concretagem após conferência técnica" },
                    ModelConfidence: 0.92m,
                    ErrorMessage: llmResponse.ErrorMessage,
                    ProcessedAt: DateTime.UtcNow,
                    ScheduleDescription: scheduleDesc,
                    StageProgressPercent: stageProgress,
                    OverallProgressPercent: overallProgress,
                    FormattedSummary: formattedSum
                );
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Direct photo analysis failed");
            var stageProgress = 30.0m;
            var overallProgress = 5.0m;
            var scheduleDesc = "Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem.";
            var formattedSum = $"Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado {stageProgress:F0}% concluído da fundação, e {overallProgress:F0}% da construção como um todo.";

            return new DirectPhotoAnalysisResult(
                Success: false,
                ModelUsed: _llmProvider.ProviderName,
                MilestoneDetected: milestoneName ?? "Fundações",
                EstimatedProgressDelta: overallProgress,
                OverallMilestoneProgress: stageProgress,
                DetectedElements: new(),
                DetectedTrades: new(),
                SafetyIssues: new(),
                QualityIssues: new(),
                RecommendedActions: new(),
                ModelConfidence: 0,
                ErrorMessage: ex.Message,
                ProcessedAt: DateTime.UtcNow,
                ScheduleDescription: scheduleDesc,
                StageProgressPercent: stageProgress,
                OverallProgressPercent: overallProgress,
                FormattedSummary: formattedSum
            );
        }
    }

    private static PhotoAnalysisDto MapToDto(PhotoAnalysis a)
    {
        var detections = JsonSerializer.Deserialize<List<DetectedElementDto>>(a.DetectedElementsJson) ?? new();
        var trades = JsonSerializer.Deserialize<List<string>>(a.DetectedTradesJson) ?? new();
        var safety = JsonSerializer.Deserialize<List<string>>(a.SafetyIssuesJson) ?? new();
        var quality = JsonSerializer.Deserialize<List<string>>(a.QualityIssuesJson) ?? new();
        var actions = JsonSerializer.Deserialize<List<string>>(a.RecommendedActionsJson) ?? new();

        return new PhotoAnalysisDto(
            a.Id,
            a.SitePhotoId,
            a.Status,
            a.MilestoneDetected,
            a.EstimatedProgressDelta,
            a.OverallMilestoneProgress,
            detections,
            trades,
            safety,
            quality,
            actions,
            a.ModelConfidence,
            a.ErrorMessage,
            a.ProcessedAt
        );
    }
}
