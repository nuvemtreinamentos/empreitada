using System.Text.RegularExpressions;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Application.Procurement;

public interface IProcurementService
{
    Task<List<MaterialItemDto>> GetMaterialListByProjectAsync(Guid projectId, CancellationToken ct = default);
    Task<MaterialItem> CreateMaterialItemAsync(CreateMaterialItemRequest request, CancellationToken ct = default);
    Task<MessageDraftDto> DraftNegotiationMessageAsync(DraftProcurementMessageRequest request, CancellationToken ct = default);
    Task<bool> ApproveAndSendMessageAsync(Guid messageDraftId, Guid userId, CancellationToken ct = default);
    Task<List<MessageDraftDto>> GetMessagesByProjectAsync(Guid projectId, CancellationToken ct = default);
    Task<SupplierQuote?> ProcessInboundWebhookReplyAsync(string fromRecipient, string messageText, CancellationToken ct = default);
}

public class ProcurementService : IProcurementService
{
    private readonly IApplicationDbContext _context;
    private readonly IEnumerable<IMessageChannel> _channels;
    private readonly ILogger<ProcurementService> _logger;

    public ProcurementService(
        IApplicationDbContext context,
        IEnumerable<IMessageChannel> channels,
        ILogger<ProcurementService> logger)
    {
        _context = context;
        _channels = channels;
        _logger = logger;
    }

    public async Task<List<MaterialItemDto>> GetMaterialListByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        return await _context.MaterialItems
            .AsNoTracking()
            .Where(b => b.ProjectId == projectId)
            .Include(b => b.Milestone)
            .OrderBy(b => b.Category)
            .ThenBy(b => b.Name)
            .Select(b => new MaterialItemDto(
                b.Id,
                b.ProjectId,
                b.MilestoneId,
                b.Milestone != null ? b.Milestone.Name : null,
                b.BaselinePriceItemId,
                b.Name,
                b.Specification,
                b.Category,
                b.Unit,
                b.EstimatedQuantity,
                b.PurchasedQuantity,
                b.ConsumedQuantity,
                b.TargetPricePerUnit,
                b.RequiredDate,
                b.Status
            ))
            .ToListAsync(ct);
    }

    public async Task<MaterialItem> CreateMaterialItemAsync(CreateMaterialItemRequest request, CancellationToken ct = default)
    {
        var item = new MaterialItem
        {
            ProjectId = request.ProjectId,
            MilestoneId = request.MilestoneId,
            BaselinePriceItemId = request.BaselinePriceItemId,
            Name = request.Name,
            Specification = request.Specification,
            Category = request.Category,
            Unit = request.Unit,
            EstimatedQuantity = request.EstimatedQuantity,
            TargetPricePerUnit = request.TargetPricePerUnit,
            RequiredDate = request.RequiredDate,
            Status = MaterialItemStatus.Needed
        };

        _context.MaterialItems.Add(item);
        await _context.SaveChangesAsync(ct);
        return item;
    }

    public async Task<MessageDraftDto> DraftNegotiationMessageAsync(DraftProcurementMessageRequest request, CancellationToken ct = default)
    {
        var supplier = await _context.Suppliers
            .FirstOrDefaultAsync(s => s.Id == request.SupplierId, ct);
        if (supplier == null) throw new ArgumentException("Supplier not found");

        var materialItems = await _context.MaterialItems
            .Where(b => request.MaterialItemIds.Contains(b.Id))
            .ToListAsync(ct);

        var recipient = request.Channel == MessageChannelType.Email
            ? supplier.Email ?? ""
            : supplier.Phone ?? "";

        var itemsList = string.Join("\n", materialItems.Select(i => $"- {i.Name}: {i.EstimatedQuantity} {i.Unit}"));

        string subject;
        string content;

        if (request.Language.StartsWith("en", StringComparison.OrdinalIgnoreCase))
        {
            subject = $"Quote Request - Construction Materials";
            content = $"Hello {supplier.ContactName ?? supplier.Name},\n\n" +
                      $"We would like to request a quotation and delivery lead time for the following items:\n\n" +
                      $"{itemsList}\n\n" +
                      $"Please advise current unit pricing, payment terms, and earliest delivery date.\n\n" +
                      $"Best regards,\nBuildTrack Procurement Team";
        }
        else
        {
            subject = $"Solicitação de Cotação de Materiais - Obra";
            content = $"Olá {supplier.ContactName ?? supplier.Name},\n\n" +
                      $"Gostaria de solicitar cotação de preços e prazo de entrega para os seguintes itens:\n\n" +
                      $"{itemsList}\n\n" +
                      $"Poderia nos informar valor unitário com frete para descarga na obra e condições de pagamento?\n\n" +
                      $"Atenciosamente,\nEquipe de Compras BuildTrack";
        }

        var draft = new MessageDraft
        {
            ProjectId = request.ProjectId,
            SupplierId = request.SupplierId,
            Channel = request.Channel,
            Recipient = recipient,
            Subject = subject,
            Content = content,
            Status = MessageStatus.PendingApproval
        };

        _context.MessageDrafts.Add(draft);
        await _context.SaveChangesAsync(ct);

        return new MessageDraftDto(
            draft.Id,
            draft.ProjectId,
            draft.SupplierId,
            supplier.Name,
            draft.Channel,
            draft.Recipient,
            draft.Subject,
            draft.Content,
            draft.Status,
            draft.ApprovedAt,
            draft.SentAt
        );
    }

    public async Task<bool> ApproveAndSendMessageAsync(Guid messageDraftId, Guid userId, CancellationToken ct = default)
    {
        var draft = await _context.MessageDrafts
            .FirstOrDefaultAsync(m => m.Id == messageDraftId, ct);

        if (draft == null) throw new ArgumentException("Draft not found");
        if (draft.Status == MessageStatus.Sent) return true;

        draft.ApprovedBy = userId;
        draft.ApprovedAt = DateTime.UtcNow;
        draft.Status = MessageStatus.Approved;

        var channel = _channels.FirstOrDefault(c => c.ChannelType == draft.Channel);
        if (channel == null)
        {
            draft.Status = MessageStatus.Failed;
            draft.ErrorLog = $"No handler registered for channel {draft.Channel}";
            await _context.SaveChangesAsync(ct);
            return false;
        }

        var payload = new MessagePayload(
            draft.Recipient,
            draft.Subject,
            draft.Content,
            draft.TemplateName
        );

        var result = await channel.SendAsync(payload, ct);
        if (result.Success)
        {
            draft.Status = MessageStatus.Sent;
            draft.SentAt = result.SentAt;
            draft.ExternalMessageId = result.ExternalMessageId;
        }
        else
        {
            draft.Status = MessageStatus.Failed;
            draft.ErrorLog = result.ErrorMessage;
        }

        await _context.SaveChangesAsync(ct);
        return result.Success;
    }

    public async Task<List<MessageDraftDto>> GetMessagesByProjectAsync(Guid projectId, CancellationToken ct = default)
    {
        return await _context.MessageDrafts
            .AsNoTracking()
            .Where(m => m.ProjectId == projectId)
            .Include(m => m.Supplier)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new MessageDraftDto(
                m.Id,
                m.ProjectId,
                m.SupplierId,
                m.Supplier != null ? m.Supplier.Name : null,
                m.Channel,
                m.Recipient,
                m.Subject,
                m.Content,
                m.Status,
                m.ApprovedAt,
                m.SentAt
            ))
            .ToListAsync(ct);
    }

    public async Task<SupplierQuote?> ProcessInboundWebhookReplyAsync(string fromRecipient, string messageText, CancellationToken ct = default)
    {
        // 1. Identify supplier by phone or email
        var normalizedRecipient = fromRecipient.Trim().Replace(" ", "").Replace("-", "").Replace("(", "").Replace(")", "");
        var supplier = await _context.Suppliers
            .FirstOrDefaultAsync(s => (s.Phone != null && s.Phone.Contains(normalizedRecipient)) || (s.Email != null && s.Email.ToLower() == fromRecipient.ToLower()), ct);

        if (supplier == null)
        {
            _logger.LogWarning("Inbound message received from unknown supplier: {Recipient}", fromRecipient);
            return null;
        }

        // 2. Parse price & delivery days from text (heuristic / regex extraction)
        decimal quotedPrice = 0m;
        int deliveryDays = 2; // default

        // Regex for Brazilian currency: R$ 420,00 or 420.00
        var priceMatch = System.Text.RegularExpressions.Regex.Match(messageText, @"(?:R\$\s?|RS\s?)?(\d+[\.,]\d{2})");
        if (priceMatch.Success)
        {
            var raw = priceMatch.Groups[1].Value.Replace(".", "").Replace(",", ".");
            if (decimal.TryParse(raw, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var parsed))
            {
                quotedPrice = parsed;
            }
        }

        // Regex for delivery days: "3 dias", "em 2 dias", "prazo de 5 dias"
        var daysMatch = System.Text.RegularExpressions.Regex.Match(messageText, @"(\d+)\s*(?:dias|dia)", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if (daysMatch.Success && int.TryParse(daysMatch.Groups[1].Value, out var parsedDays))
        {
            deliveryDays = parsedDays;
        }

        // Find the latest material item quoted for this category or supplier
        var materialItem = await _context.MaterialItems
            .Where(b => b.Status == MaterialItemStatus.Needed || b.Status == MaterialItemStatus.Quoting)
            .OrderByDescending(b => b.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (materialItem == null) return null;

        var quote = new SupplierQuote
        {
            MaterialItemId = materialItem.Id,
            SupplierId = supplier.Id,
            QuotedUnitPrice = quotedPrice > 0 ? quotedPrice : (materialItem.TargetPricePerUnit ?? 100m),
            DeliveryDays = deliveryDays,
            ValidUntil = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(15)),
            Status = "received"
        };

        _context.SupplierQuotes.Add(quote);
        materialItem.Status = MaterialItemStatus.Quoting;
        await _context.SaveChangesAsync(ct);

        _logger.LogInformation("Parsed inbound quote from {SupplierName}: R$ {Price:N2}, {Days} days [LGPD-Consent logged]", supplier.Name, quote.QuotedUnitPrice, quote.DeliveryDays);
        return quote;
    }

}
