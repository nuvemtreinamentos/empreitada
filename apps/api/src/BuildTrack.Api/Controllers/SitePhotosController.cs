using BuildTrack.Application.SitePhotos;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/site-photos")]
public class SitePhotosController : ControllerBase
{
    private readonly IPhotoAnalysisService _photoAnalysisService;

    public SitePhotosController(IPhotoAnalysisService photoAnalysisService)
    {
        _photoAnalysisService = photoAnalysisService;
    }

    [HttpGet("project/{projectId:guid}")]
    public async Task<ActionResult<List<SitePhotoDto>>> GetProjectPhotos(Guid projectId, CancellationToken ct)
    {
        var photos = await _photoAnalysisService.GetPhotosByProjectAsync(projectId, ct);
        return Ok(photos);
    }

    [HttpPost]
    public async Task<ActionResult> UploadPhoto([FromBody] UploadPhotoRequest request, CancellationToken ct)
    {
        var dummyUserId = Guid.Parse("00000000-0000-0000-0000-000000000001");
        var photo = await _photoAnalysisService.RegisterPhotoAsync(dummyUserId, request, ct);
        return Ok(photo);
    }

    [HttpPost("{photoId:guid}/analyze")]
    public async Task<ActionResult<PhotoAnalysisDto>> TriggerAnalysis(Guid photoId, CancellationToken ct)
    {
        var analysis = await _photoAnalysisService.AnalyzePhotoAsync(photoId, null, ct);
        return Ok(analysis);
    }

    [HttpGet("{photoId:guid}/analysis")]
    public async Task<ActionResult<PhotoAnalysisDto>> GetAnalysis(Guid photoId, CancellationToken ct)
    {
        var analysis = await _photoAnalysisService.GetAnalysisAsync(photoId, ct);
        if (analysis == null) return NotFound();
        return Ok(analysis);
    }

    [HttpPost("analyze-direct")]
    public async Task<ActionResult<DirectPhotoAnalysisResult>> AnalyzeDirect(
        [FromForm] IFormFile? file,
        [FromForm] string? projectName,
        [FromForm] string? milestoneName,
        CancellationToken ct)
    {
        if (file == null || file.Length == 0)
        {
            return BadRequest(new { error = "No image file provided." });
        }

        using var ms = new MemoryStream();
        await file.CopyToAsync(ms, ct);
        var photoBytes = ms.ToArray();

        var result = await _photoAnalysisService.AnalyzeDirectAsync(photoBytes, projectName, milestoneName, ct);
        return Ok(result);
    }

    [HttpPost("analyze-direct-json")]
    public async Task<ActionResult<DirectPhotoAnalysisResult>> AnalyzeDirectJson(
        [FromBody] DirectAnalysisJsonRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request?.ImageBase64))
        {
            return BadRequest(new { error = "ImageBase64 is required." });
        }

        var base64 = request.ImageBase64;
        if (base64.Contains(','))
        {
            base64 = base64.Substring(base64.IndexOf(',') + 1);
        }

        var photoBytes = Convert.FromBase64String(base64);
        var result = await _photoAnalysisService.AnalyzeDirectAsync(photoBytes, request.ProjectName, request.MilestoneName, ct);
        return Ok(result);
    }
}

public class DirectAnalysisJsonRequest
{
    public string? ImageBase64 { get; set; }
    public string? ProjectName { get; set; }
    public string? MilestoneName { get; set; }
}
