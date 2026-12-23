using BuildTrack.Application.Procurement;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/procurement")]
public class BomController : ControllerBase
{
    private readonly IProcurementService _procurementService;

    public BomController(IProcurementService procurementService)
    {
        _procurementService = procurementService;
    }

    [HttpGet("projects/{projectId:guid}/bom")]
    public async Task<ActionResult<List<BomItemDto>>> GetBom(Guid projectId, CancellationToken ct)
    {
        var items = await _procurementService.GetBomByProjectAsync(projectId, ct);
        return Ok(items);
    }

    [HttpPost("bom")]
    public async Task<ActionResult> CreateBomItem([FromBody] CreateBomItemRequest request, CancellationToken ct)
    {
        var item = await _procurementService.CreateBomItemAsync(request, ct);
        return Ok(item);
    }

    [HttpPost("draft-message")]
    public async Task<ActionResult<MessageDraftDto>> DraftMessage([FromBody] DraftProcurementMessageRequest request, CancellationToken ct)
    {
        var draft = await _procurementService.DraftNegotiationMessageAsync(request, ct);
        return Ok(draft);
    }

    [HttpPost("messages/{messageId:guid}/approve")]
    public async Task<ActionResult> ApproveMessage(Guid messageId, CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var success = await _procurementService.ApproveAndSendMessageAsync(messageId, userId, ct);
        return Ok(new { success });
    }

    [HttpGet("projects/{projectId:guid}/messages")]
    public async Task<ActionResult<List<MessageDraftDto>>> GetMessages(Guid projectId, CancellationToken ct)
    {
        var messages = await _procurementService.GetMessagesByProjectAsync(projectId, ct);
        return Ok(messages);
    }

    [HttpGet("/api/bom/logs")]
    [HttpGet("logs")]
    public async Task<ActionResult<List<DocumentExtractionLogDto>>> GetLogs(CancellationToken ct)
    {
        var logs = await _procurementService.GetRecentExtractionLogsAsync(ct);
        return Ok(logs);
    }

    [HttpPost("/api/bom/extract-from-documents")]
    [HttpPost("extract-from-documents")]
    public async Task<ActionResult<ExtractedBomResponse>> ExtractFromDocuments(
        [FromBody] ExtractBomDocumentsRequest request,
        CancellationToken ct)
    {
        if (request == null)
        {
            return BadRequest(new { error = "Request payload cannot be null" });
        }

        var results = await _procurementService.ExtractBomFromDocumentsWithLogsAsync(request, ct);
        return Ok(results);
    }

    [HttpPost("/api/bom/extract-from-files")]
    [HttpPost("extract-from-files")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<ExtractedBomResponse>> ExtractFromFiles(
        [FromForm] ExtractBomFilesFormRequest form,
        CancellationToken ct)
    {
        var request = new ExtractBomDocumentsRequest
        {
            ProjectName = form.ProjectName,
            Typology = form.Typology,
            TotalAreaM2 = form.TotalAreaM2,
            FloorsCount = form.FloorsCount,
            Documents = new List<DocumentFilePayload>()
        };

        async Task AddDoc(IFormFile? file, string type)
        {
            if (file != null && file.Length > 0)
            {
                using var ms = new MemoryStream();
                await file.CopyToAsync(ms, ct);
                request.Documents.Add(new DocumentFilePayload
                {
                    DocumentType = type,
                    FileName = file.FileName,
                    Base64Content = Convert.ToBase64String(ms.ToArray())
                });
            }
        }

        await AddDoc(form.ExecutiveFile, "Projeto Executivo / Arquitetônico");
        await AddDoc(form.StructuralFile, "Projeto Estrutural / Fundações");
        await AddDoc(form.ElectricalFile, "Projeto Elétrico");
        await AddDoc(form.PlumbingFile, "Projeto Hidrossanitário");

        var results = await _procurementService.ExtractBomFromDocumentsWithLogsAsync(request, ct);
        return Ok(results);
    }
}

public class ExtractBomFilesFormRequest
{
    public string? ProjectName { get; set; }
    public string? Typology { get; set; }
    public double? TotalAreaM2 { get; set; }
    public int? FloorsCount { get; set; }
    public IFormFile? ExecutiveFile { get; set; }
    public IFormFile? StructuralFile { get; set; }
    public IFormFile? ElectricalFile { get; set; }
    public IFormFile? PlumbingFile { get; set; }
}

