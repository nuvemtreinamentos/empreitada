using BuildTrack.Domain.Common;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Domain.Entities;

public class MaterialItem : BaseEntity
{
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid? MilestoneId { get; set; }
    public Milestone? Milestone { get; set; }
    public Guid? BaselinePriceItemId { get; set; }
    public BaselinePriceItem? BaselinePriceItem { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public string Category { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public decimal EstimatedQuantity { get; set; }
    public decimal PurchasedQuantity { get; set; }
    public decimal ConsumedQuantity { get; set; }
    public decimal? TargetPricePerUnit { get; set; }
    public DateOnly? RequiredDate { get; set; }
    public MaterialItemStatus Status { get; set; } = MaterialItemStatus.Needed;

    public ICollection<SupplierQuote> Quotes { get; set; } = new List<SupplierQuote>();
}

public class Supplier : BaseEntity
{
    public Guid? OrganizationId { get; set; }
    public Organization? Organization { get; set; }
    /// <summary>Identificador usado pela tela e pelas cotações (ex.: "sup-123").</summary>
    public string? ClientKey { get; set; }
    /// <summary>Objeto completo editado na tela, incluindo campos sem coluna própria.</summary>
    public string? DetailsJson { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? DocumentCnpj { get; set; }
    public string? ContactName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string Category { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? State { get; set; }
    public decimal Rating { get; set; } = 5.0m;
    public string? Notes { get; set; }

    public ICollection<SupplierQuote> Quotes { get; set; } = new List<SupplierQuote>();
    public ICollection<MessageDraft> MessageDrafts { get; set; } = new List<MessageDraft>();
}

public class SupplierQuote : BaseEntity
{
    public Guid MaterialItemId { get; set; }
    public MaterialItem? MaterialItem { get; set; }
    public Guid SupplierId { get; set; }
    public Supplier? Supplier { get; set; }
    public decimal QuotedUnitPrice { get; set; }
    public int DeliveryDays { get; set; } = 1;
    public DateOnly? ValidUntil { get; set; }
    public string Status { get; set; } = "received"; // received, selected, rejected
}
