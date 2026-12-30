using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Procurement;
using BuildTrack.Infrastructure.Services.Storage;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/material-list/extractions")]
public class MaterialExtractionController(AsyncMaterialExtractionService extractions) : ControllerBase
{
    // Multipart overhead on top of the file limit.
    private const long RequestLimit = AsyncMaterialExtractionService.MaxTotalBytes + 1024 * 1024;

    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(RequestLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = RequestLimit)]
    public async Task<ActionResult<AsyncExtractionJobDto>> Start([FromForm] StartExtractionForm form, CancellationToken ct)
    {
        var files = new List<AsyncExtractionInputFile>();
        foreach (var (file, index) in (form.Files ?? []).Take(AsyncMaterialExtractionService.MaxFiles + 1).Select((f, i) => (f, i)))
        {
            using var stream = new MemoryStream();
            await file.CopyToAsync(stream, ct);
            var category = form.Categories?.ElementAtOrDefault(index);
            files.Add(new AsyncExtractionInputFile(
                file.FileName,
                string.IsNullOrWhiteSpace(category) ? "Projeto" : category,
                file.ContentType,
                stream.ToArray()));
        }

        try
        {
            return Accepted(await extractions.StartAsync(
                files,
                new(form.ProjectId, form.ProjectName, form.Typology, form.TotalAreaM2, form.FloorsCount, form.DraftId),
                ct));
        }
        catch (ArgumentException ex) { return BadRequest(new { error = ex.Message }); }
        catch (StorageUnavailableException ex) { return StatusCode(ex.StatusCode, new { error = ex.Message }); }
    }

    [HttpGet]
    public async Task<ActionResult<List<AsyncExtractionJobDto>>> List([FromQuery] Guid? projectId, CancellationToken ct)
    {
        var jobs = await extractions.ListAsync(projectId, ct);
        return Ok(jobs);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<AsyncExtractionJobDto>> Get(Guid id, CancellationToken ct)
    {
        var extraction = await extractions.GetAsync(id, ct);
        return extraction == null ? NotFound() : Ok(extraction);
    }
}

public class StartExtractionForm
{
    public List<IFormFile>? Files { get; set; }
    public List<string>? Categories { get; set; }
    public string? ProjectName { get; set; }
    public string? Typology { get; set; }
    public double? TotalAreaM2 { get; set; }
    public int? FloorsCount { get; set; }
    public Guid? ProjectId { get; set; }
    public Guid? DraftId { get; set; }
}
