using BuildTrack.Domain.Enums;

namespace BuildTrack.Application.Procurement;

public record BomItemDto(
    Guid Id,
    Guid ProjectId,
    Guid? MilestoneId,
    string? MilestoneName,
    Guid? BaselinePriceItemId,
    string Name,
    string? Specification,
    string Category,
    string Unit,
    decimal EstimatedQuantity,
    decimal PurchasedQuantity,
    decimal ConsumedQuantity,
    decimal? TargetPricePerUnit,
    DateOnly? RequiredDate,
    BomItemStatus Status
);

public record CreateBomItemRequest(
    Guid ProjectId,
    Guid? MilestoneId,
    Guid? BaselinePriceItemId,
    string Name,
    string? Specification,
    string Category,
    string Unit,
    decimal EstimatedQuantity,
    decimal? TargetPricePerUnit = null,
    DateOnly? RequiredDate = null
);

public record MessageDraftDto(
    Guid Id,
    Guid ProjectId,
    Guid? SupplierId,
    string? SupplierName,
    MessageChannelType Channel,
    string Recipient,
    string? Subject,
    string Content,
    MessageStatus Status,
    DateTime? ApprovedAt,
    DateTime? SentAt
);

public record DraftProcurementMessageRequest(
    Guid ProjectId,
    Guid SupplierId,
    List<Guid> BomItemIds,
    MessageChannelType Channel,
    string Language = "pt-BR"
);

