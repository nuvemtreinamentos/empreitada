using BuildTrack.Application.Contracts;
using BuildTrack.Application.Procurement;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WebhooksController : ControllerBase
{
    private readonly IProcurementService _procurementService;
    private readonly IContractService _contractService;

    public WebhooksController(
        IProcurementService procurementService,
        IContractService contractService)
    {
        _procurementService = procurementService;
        _contractService = contractService;
    }

    public record InboundMessageWebhookRequest(
        string From,      // e.g. "+55 19 3788-1000" or email
        string Text,      // e.g. "Preço do concreto R$ 425,00/m³ com entrega em 2 dias."
        string Channel    // "whatsapp" or "email"
    );

    public record WhatsAppContractWebhookRequest(
        string From,               // "+55 19 99821-4321"
        Guid ProjectId,
        string? Text,              // "Segue contrato assinado pelo Gov.BR"
        string? PdfBase64,         // Base64 of signed PDF
        string? GovBrHash          // Hash or certification code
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

    [HttpPost("whatsapp-contract-reply")]
    public async Task<ActionResult> ReceiveWhatsAppContractReply(
        [FromBody] WhatsAppContractWebhookRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.PdfBase64))
        {
            return BadRequest(new { error = "No signed PDF document attachment detected in WhatsApp message." });
        }

        var contract = await _contractService.ReceiveClientSignedContractAsync(new ReceiveClientSignedRequest(
            ProjectId: request.ProjectId,
            PdfBase64: request.PdfBase64,
            SenderPhone: request.From,
            GovBrHash: request.GovBrHash ?? $"GOVBR-WA-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..8].ToUpper()}",
            Notes: $"Recebido via WhatsApp webhook de {request.From}: \"{request.Text}\""
        ), ct);

        return Ok(new
        {
            success = true,
            contractId = contract.Id,
            status = contract.Status,
            clientSignedAt = contract.ClientSignedAt,
            govBrVerification = contract.ClientGovBrVerification,
            message = "Contrato final assinado pelo cliente registrado com sucesso via WhatsApp."
        });
    }
}
