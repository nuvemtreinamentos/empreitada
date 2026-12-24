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

public class DocumentFilePayload
{
    public string DocumentType { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string? Base64Content { get; set; }
}

public class ExtractBomDocumentsRequest
{
    public string? ProjectName { get; set; }
    public string? Typology { get; set; }
    public double? TotalAreaM2 { get; set; }
    public int? FloorsCount { get; set; }
    public List<DocumentFilePayload> Documents { get; set; } = new();
}

public class ExtractedBomItemResult
{
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public double Quantity { get; set; }
    public string Unit { get; set; } = string.Empty;
    public double EstimatedUnitCost { get; set; }
    public double WastePercent { get; set; }
    public string SourceDocument { get; set; } = string.Empty;
}

public class PageExtractionLogDto
{
    public int PageNumber { get; set; }
    public double Width { get; set; }
    public double Height { get; set; }
    public int WordCount { get; set; }
    public string SampleText { get; set; } = string.Empty;
    public string? ScheduleDetected { get; set; }
}

public class PdfPigLogDto
{
    public string FileName { get; set; } = string.Empty;
    public string DocumentType { get; set; } = string.Empty;
    public int TotalPages { get; set; }
    public int ExtractedCharCount { get; set; }
    public long ExtractionDurationMs { get; set; }
    public bool Success { get; set; }
    public string? ErrorMessage { get; set; }
    public List<PageExtractionLogDto> Pages { get; set; } = new();
    public string RawExtractedText { get; set; } = string.Empty;
    public string CadReconstructionOutput { get; set; } = string.Empty;
}

public class LlmLogDto
{
    public string ModelUsed { get; set; } = string.Empty;
    public string Provider { get; set; } = string.Empty;
    public string SystemPrompt { get; set; } = string.Empty;
    public string UserPrompt { get; set; } = string.Empty;
    public string RawResponse { get; set; } = string.Empty;
    public long DurationMs { get; set; }
    public bool Success { get; set; }
    public int ItemsParsedCount { get; set; }
    public List<string> Warnings { get; set; } = new();
}

public class DocumentExtractionLogDto
{
    public string DocumentId { get; set; } = Guid.NewGuid().ToString();
    public string FileName { get; set; } = string.Empty;
    public string DocumentType { get; set; } = string.Empty;
    public DateTime ProcessedAt { get; set; } = DateTime.UtcNow;
    public PdfPigLogDto? PdfPigLog { get; set; }
    public LlmLogDto? LlmLog { get; set; }
    public int ItemsExtractedCount { get; set; }
}

public class ExtractedBomResponse
{
    public List<ExtractedBomItemResult> Items { get; set; } = new();
    public List<DocumentExtractionLogDto> Logs { get; set; } = new();
    public string? ErrorMessage { get; set; }
}

