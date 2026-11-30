using BuildTrack.Domain.Common;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Domain.Entities;

public class BaselinePriceList : BaseEntity
{
    public Guid? OrganizationId { get; set; }
    public Organization? Organization { get; set; }
    public string Name { get; set; } = string.Empty;
    public PriceIndexType IndexType { get; set; } = PriceIndexType.Sinapi;
    public string Region { get; set; } = "SP";
    public string ReferenceMonth { get; set; } = "2026-10";
    public bool IsOfficial { get; set; } = false;
    public string Version { get; set; } = "1.0";

    public ICollection<BaselinePriceItem> Items { get; set; } = new List<BaselinePriceItem>();
}

public class BaselinePriceItem : BaseEntity
{
    public Guid PriceListId { get; set; }
    public BaselinePriceList? PriceList { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public decimal MaterialUnitCost { get; set; }
    public decimal LaborUnitCost { get; set; }
    public decimal EquipmentUnitCost { get; set; }
    public decimal TotalUnitCost => MaterialUnitCost + LaborUnitCost + EquipmentUnitCost;
    public decimal LaborProductivityHoursPerUnit { get; set; }
    public decimal DefaultWasteFactor { get; set; } = 0.05m;
    public string? MetadataJson { get; set; }
}
