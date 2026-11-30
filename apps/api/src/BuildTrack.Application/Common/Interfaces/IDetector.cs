namespace BuildTrack.Application.Common.Interfaces;

public record BoundingBox(float XMin, float YMin, float XMax, float YMax);

public record DetectedElementDto(
    string Label,
    float Confidence,
    BoundingBox BoundingBox,
    Dictionary<string, object>? Attributes = null
);

public record DetectorResult(
    string ImageId,
    List<DetectedElementDto> Detections,
    int TotalDetected,
    long InferenceTimeMs
);

public interface IDetector
{
    Task<DetectorResult> DetectAsync(byte[] imageBytes, string contentType = "image/jpeg", CancellationToken cancellationToken = default);
    Task<DetectorResult> DetectByUrlAsync(string imageUrl, CancellationToken cancellationToken = default);
}
