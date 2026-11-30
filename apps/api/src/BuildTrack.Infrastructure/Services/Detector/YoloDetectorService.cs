using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using BuildTrack.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Infrastructure.Services.Detector;

public class YoloOptions
{
    public string ServiceUrl { get; set; } = "http://localhost:8000";
    public double ConfidenceThreshold { get; set; } = 0.40;
    public int TimeoutSeconds { get; set; } = 60;
}

public class YoloDetectorService : IDetector
{
    private readonly HttpClient _httpClient;
    private readonly YoloOptions _options;
    private readonly ILogger<YoloDetectorService> _logger;

    public YoloDetectorService(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<YoloDetectorService> logger)
    {
        _httpClient = httpClient;
        _logger = logger;

        _options = new YoloOptions();
        configuration.GetSection("Yolo").Bind(_options);

        if (_httpClient.BaseAddress == null && !string.IsNullOrEmpty(_options.ServiceUrl))
        {
            _httpClient.BaseAddress = new Uri(_options.ServiceUrl);
        }
        _httpClient.Timeout = TimeSpan.FromSeconds(_options.TimeoutSeconds);
    }

    public async Task<DetectorResult> DetectAsync(byte[] imageBytes, string contentType = "image/jpeg", CancellationToken cancellationToken = default)
    {
        using var content = new MultipartFormDataContent();
        var byteContent = new ByteArrayContent(imageBytes);
        byteContent.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
        content.Add(byteContent, "file", "photo.jpg");

        try
        {
            var response = await _httpClient.PostAsync($"/detect?confidence={_options.ConfidenceThreshold}", content, cancellationToken);
            response.EnsureSuccessStatusCode();

            var result = await response.Content.ReadFromJsonAsync<YoloApiResponse>(cancellationToken: cancellationToken);
            if (result == null)
            {
                return new DetectorResult(Guid.NewGuid().ToString(), new List<DetectedElementDto>(), 0, 0);
            }

            var detectedElements = result.Detections.Select(d => new DetectedElementDto(
                d.Label,
                d.Confidence,
                new BoundingBox(d.Box.XMin, d.Box.YMin, d.Box.XMax, d.Box.YMax),
                d.Attributes
            )).ToList();

            return new DetectorResult(result.ImageId, detectedElements, detectedElements.Count, result.InferenceTimeMs);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to run YOLO detection on image");
            return new DetectorResult(Guid.NewGuid().ToString(), new List<DetectedElementDto>(), 0, 0);
        }
    }

    public async Task<DetectorResult> DetectByUrlAsync(string imageUrl, CancellationToken cancellationToken = default)
    {
        try
        {
            var response = await _httpClient.PostAsJsonAsync($"/detect-url?confidence={_options.ConfidenceThreshold}", new { imageUrl }, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                return new DetectorResult(Guid.NewGuid().ToString(), new List<DetectedElementDto>(), 0, 0);
            }

            var result = await response.Content.ReadFromJsonAsync<YoloApiResponse>(cancellationToken: cancellationToken);
            if (result == null)
            {
                return new DetectorResult(Guid.NewGuid().ToString(), new List<DetectedElementDto>(), 0, 0);
            }

            var detectedElements = result.Detections.Select(d => new DetectedElementDto(
                d.Label,
                d.Confidence,
                new BoundingBox(d.Box.XMin, d.Box.YMin, d.Box.XMax, d.Box.YMax),
                d.Attributes
            )).ToList();

            return new DetectorResult(result.ImageId, detectedElements, detectedElements.Count, result.InferenceTimeMs);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to run YOLO detection by url {ImageUrl}", imageUrl);
            return new DetectorResult(Guid.NewGuid().ToString(), new List<DetectedElementDto>(), 0, 0);
        }
    }

    private class YoloApiResponse
    {
        [JsonPropertyName("image_id")]
        public string ImageId { get; set; } = string.Empty;

        [JsonPropertyName("detections")]
        public List<YoloDetectionItem> Detections { get; set; } = new();

        [JsonPropertyName("inference_time_ms")]
        public long InferenceTimeMs { get; set; }
    }

    private class YoloDetectionItem
    {
        [JsonPropertyName("label")]
        public string Label { get; set; } = string.Empty;

        [JsonPropertyName("confidence")]
        public float Confidence { get; set; }

        [JsonPropertyName("box")]
        public YoloBox Box { get; set; } = new();

        [JsonPropertyName("attributes")]
        public Dictionary<string, object>? Attributes { get; set; }
    }

    private class YoloBox
    {
        [JsonPropertyName("xmin")]
        public float XMin { get; set; }

        [JsonPropertyName("ymin")]
        public float YMin { get; set; }

        [JsonPropertyName("xmax")]
        public float XMax { get; set; }

        [JsonPropertyName("ymax")]
        public float YMax { get; set; }
    }
}
