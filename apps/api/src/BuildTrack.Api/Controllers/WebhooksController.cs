using BuildTrack.Application.Procurement;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WebhooksController : ControllerBase
{
    private readonly IProcurementService _procurementService;

    public WebhooksController(IProcurementService procurementService)
    {
        _procurementService = procurementService;
    }

    public record InboundMessageWebhookRequest(
        string From,      // e.g. "+55 19 3788-1000" or email
        string Text,      // e.g. "Preço do concreto R$ 425,00/m³ com entrega em 2 dias."
        string Channel    // "whatsapp" or "email"
    );

    [HttpPost("inbound-message")]
    public async Task<ActionResult> ReceiveInboundMessage(
        [FromBody] InboundMessageWebhookRequest request,
        CancellationToken ct)
    {
        var quote = await _procurementService.ProcessInboundWebhookReplyAsync(
            request.From,
            request.Text,
            ct
        );

        return Ok(new
        {
            success = true,
            quoteParsed = quote != null,
            quoteId = quote?.Id,
            quotedPrice = quote?.QuotedUnitPrice,
            deliveryDays = quote?.DeliveryDays,
            status = quote?.Status
        });
    }
}
