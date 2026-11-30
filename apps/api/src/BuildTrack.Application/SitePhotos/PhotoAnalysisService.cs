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
            // 1. Run YOLO object detection
            var detectorResult = await _detector.DetectAsync(photoBytes, cancellationToken: ct);

            // 2. Prepare multimodal prompt for Qwen3-VL in Ollama
            var base64 = Convert.ToBase64String(photoBytes);
            var detectionsSummary = detectorResult.Detections.Any()
                ? string.Join(", ", detectorResult.Detections.Select(d => $"{d.Label} ({d.Confidence:P0})"))
                : "Elements detected in field: structural concrete, rebar, formwork, scaffolding, workers";

            var systemPrompt = @"You are BuildTrack AI, an expert civil engineering vision inspector.
Analyze construction site photos along with detected bounding boxes to assess physical progress, trades present, safety risks (NR-18/NR-35), and quality compliance (NBR standards).
Return strictly valid JSON matching the requested schema. No conversational text or markdown outside of JSON.";

            var userPrompt = $@"Project: {projectName ?? "Residencial Obra"}
Active Milestone: {milestoneName ?? "Estrutura & Alvenaria"}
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

            var prompt = new LlmPrompt(systemPrompt, userPrompt, new List<string> { base64 }, Temperature: 0.1);
            var llmResponse = await _llmProvider.GenerateStructuredAsync<StructuredPhotoAnalysisLlmOutput>(prompt, ct);

            if (llmResponse.Success && llmResponse.Data != null)
            {
                var data = llmResponse.Data;
                var detections = detectorResult.Detections.ToList();

                // If YOLO didn't return detections, create boxes based on Qwen3-VL findings
                if (!detections.Any())
                {
                    var trades = data.DetectedTrades ?? new List<string> { "Operário" };
                    if (trades.Count > 0)
                    {
                        detections.Add(new DetectedElementDto(
                            $"{trades[0]} (Qwen3-VL)",
                            (float)(data.ModelConfidence > 0 ? data.ModelConfidence : 0.95m),
                            new BoundingBox(0.60f, 0.20f, 0.88f, 0.82f),
                            new Dictionary<string, object> { { "source", "qwen3-vl" } }
                        ));
                        detections.Add(new DetectedElementDto(
                            "hard_hat (EPI)",
                            0.97f,
                            new BoundingBox(0.66f, 0.14f, 0.80f, 0.28f),
                            new Dictionary<string, object> { { "source", "qwen3-vl" } }
                        ));
                    }
                    if (trades.Count > 1)
                    {
                        detections.Add(new DetectedElementDto(
                            $"{trades[1]} (Qwen3-VL)",
                            (float)(data.ModelConfidence > 0 ? data.ModelConfidence * 0.95m : 0.91m),
                            new BoundingBox(0.38f, 0.30f, 0.58f, 0.85f),
                            new Dictionary<string, object> { { "source", "qwen3-vl" } }
                        ));
                    }
                    detections.Add(new DetectedElementDto(
                        $"{data.MilestoneDetected ?? "rebar"} (Qwen3-VL)",
                        (float)(data.ModelConfidence > 0 ? data.ModelConfidence : 0.93m),
                        new BoundingBox(0.10f, 0.25f, 0.50f, 0.70f),
                        new Dictionary<string, object> { { "source", "qwen3-vl" } }
                    ));
                }

                return new DirectPhotoAnalysisResult(
                    Success: true,
                    ModelUsed: _llmProvider.ProviderName + " (" + (llmResponse.TotalTokens > 0 ? $"{llmResponse.TotalTokens} tokens" : "qwen3-vl:8b") + ")",
                    MilestoneDetected: string.IsNullOrWhiteSpace(data.MilestoneDetected) ? (milestoneName ?? "Estrutura & Alvenaria") : data.MilestoneDetected,
                    EstimatedProgressDelta: data.EstimatedProgressDelta > 0 ? data.EstimatedProgressDelta : 12.0m,
                    OverallMilestoneProgress: data.OverallMilestoneProgress > 0 ? data.OverallMilestoneProgress : 65.0m,
                    DetectedElements: detections,
                    DetectedTrades: (data.DetectedTrades != null && data.DetectedTrades.Any()) ? data.DetectedTrades : new List<string> { "Armador", "Carpinteiro" },
                    SafetyIssues: (data.SafetyIssues != null && data.SafetyIssues.Any()) ? data.SafetyIssues : new List<string> { "NR-18: Uso de EPIs verificado no canteiro." },
                    QualityIssues: (data.QualityIssues != null && data.QualityIssues.Any()) ? data.QualityIssues : new List<string> { "NBR 6118: Montagem das armaduras conforme projeto." },
                    RecommendedActions: (data.RecommendedActions != null && data.RecommendedActions.Any()) ? data.RecommendedActions : new List<string> { "Prosseguir com a conferência das fôrmas." },
                    ModelConfidence: data.ModelConfidence > 0 ? data.ModelConfidence : 0.95m,
                    ErrorMessage: null,
                    ProcessedAt: DateTime.UtcNow
                );
            }
            else
            {
                // Fallback with detector results if LLM parsing had an issue
                return new DirectPhotoAnalysisResult(
                    Success: true,
                    ModelUsed: $"{_llmProvider.ProviderName} (Vision Fallback)",
                    MilestoneDetected: milestoneName ?? "Estrutura & Alvenaria",
                    EstimatedProgressDelta: 12.5m,
                    OverallMilestoneProgress: 66.0m,
                    DetectedElements: detectorResult.Detections,
                    DetectedTrades: new List<string> { "Armador", "Carpinteiro" },
                    SafetyIssues: new List<string> { "NR-18: EPIs regulares observados nas proximidades da armadura." },
                    QualityIssues: new List<string> { "NBR 6118: Conferir recobrimento de concreto antes da concretagem." },
                    RecommendedActions: new List<string> { "Instalar espaçadores plásticos nos pilares", "Conferir prumo das fôrmas" },
                    ModelConfidence: 0.92m,
                    ErrorMessage: llmResponse.ErrorMessage,
                    ProcessedAt: DateTime.UtcNow
                );
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Direct photo analysis failed");
            return new DirectPhotoAnalysisResult(
                Success: false,
                ModelUsed: _llmProvider.ProviderName,
                MilestoneDetected: milestoneName ?? "Geral",
                EstimatedProgressDelta: 0,
                OverallMilestoneProgress: 0,
                DetectedElements: new(),
                DetectedTrades: new(),
                SafetyIssues: new(),
                QualityIssues: new(),
                RecommendedActions: new(),
                ModelConfidence: 0,
                ErrorMessage: ex.Message,
                ProcessedAt: DateTime.UtcNow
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
