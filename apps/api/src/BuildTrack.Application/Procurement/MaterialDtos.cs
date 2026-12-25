using BuildTrack.Domain.Enums;

namespace BuildTrack.Application.Procurement;

public record MaterialItemDto(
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
    MaterialItemStatus Status
);

public record CreateMaterialItemRequest(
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
    List<Guid> MaterialItemIds,
    MessageChannelType Channel,
    string Language = "pt-BR"
);

