using BuildTrack.Domain.Enums;

namespace BuildTrack.Application.BaselinePrices;

public record BaselinePriceItemDto(
    Guid Id,
    Guid PriceListId,
    string PriceListName,
    PriceIndexType IndexType,
    string Region,
    string Code,
    string Description,
    string Category,
    string Unit,
    decimal MaterialUnitCost,
    decimal LaborUnitCost,
    decimal EquipmentUnitCost,
    decimal TotalUnitCost,
    decimal LaborProductivityHoursPerUnit,
    decimal DefaultWasteFactor
);

public record SearchBaselinePriceQuery(
    string? SearchTerm,
    string? Category,
    string Region = "SP",
    PriceIndexType? IndexType = null,
    int Limit = 50
);

public record CalculateEstimatedCostRequest(
    Guid BaselinePriceItemId,
    decimal Quantity,
    decimal? CustomWasteFactor = null
);

public record EstimatedCostResult(
    Guid BaselinePriceItemId,
    string Code,
    string Description,
    decimal RequestedQuantity,
    decimal WasteFactorUsed,
    decimal EffectiveQuantity,
    decimal MaterialCost,
    decimal LaborCost,
    decimal EquipmentCost,
    decimal TotalCost,
    decimal LaborHoursEstimated
);
