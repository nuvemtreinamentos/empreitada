using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Procurement;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/material-list/extractions")]
public class MaterialExtractionController(MaterialExtractionService extractions) : ControllerBase
{
    // Multipart overhead on top of the file limit.
    private const long RequestLimit = MaterialExtractionService.MaxTotalBytes + 1024 * 1024;

    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(RequestLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = RequestLimit)]
    public async Task<ActionResult<MaterialExtractionDto>> Start([FromForm] StartExtractionForm form, CancellationToken ct)
    {
        var files = new List<AgentInputFile>();
        foreach (var (file, index) in (form.Files ?? []).Take(MaterialExtractionService.MaxFiles + 1).Select((f, i) => (f, i)))
        {
            using var stream = new MemoryStream();
            await file.CopyToAsync(stream, ct);
            var category = form.Categories?.ElementAtOrDefault(index);
            files.Add(new AgentInputFile(
                file.FileName, string.IsNullOrWhiteSpace(category) ? "Projeto" : category, string.Empty, stream.ToArray()));
        }

        try
        {
            return Accepted(await extractions.StartAsync(
                files, new(form.ProjectName, form.Typology, form.TotalAreaM2, form.FloorsCount), ct));
        }
        catch (ArgumentException ex) { return BadRequest(new { error = ex.Message }); }
        catch (LlmException ex) { return StatusCode(StatusCodes.Status502BadGateway, new { error = ex.Message }); }
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<MaterialExtractionDto>> Get(Guid id, CancellationToken ct)
    {
        try
        {
            var extraction = await extractions.GetAsync(id, ct);
            return extraction == null ? NotFound() : Ok(extraction);
        }
        catch (LlmException ex) { return StatusCode(StatusCodes.Status502BadGateway, new { error = ex.Message }); }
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
}
