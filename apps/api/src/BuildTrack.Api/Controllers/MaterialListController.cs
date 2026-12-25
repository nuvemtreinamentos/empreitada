using BuildTrack.Application.Procurement;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/procurement")]
public class MaterialListController : ControllerBase
{
    private readonly IProcurementService _procurementService;

    public MaterialListController(IProcurementService procurementService)
    {
        _procurementService = procurementService;
    }

    [HttpGet("projects/{projectId:guid}/materials")]
    public async Task<ActionResult<List<MaterialItemDto>>> GetMaterialList(Guid projectId, CancellationToken ct)
    {
        var items = await _procurementService.GetMaterialListByProjectAsync(projectId, ct);
        return Ok(items);
    }

    [HttpPost("materials")]
    public async Task<ActionResult> CreateMaterialItem([FromBody] CreateMaterialItemRequest request, CancellationToken ct)
    {
        var item = await _procurementService.CreateMaterialItemAsync(request, ct);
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
}

