using BuildTrack.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace BuildTrack.Application.BaselinePrices;

public interface IBaselinePriceService
{
    Task<List<BaselinePriceItemDto>> SearchPricesAsync(SearchBaselinePriceQuery query, CancellationToken ct = default);
    Task<EstimatedCostResult> CalculateCostAsync(CalculateEstimatedCostRequest request, CancellationToken ct = default);
}

public class BaselinePriceService : IBaselinePriceService
{
    private readonly IApplicationDbContext _context;

    public BaselinePriceService(IApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<BaselinePriceItemDto>> SearchPricesAsync(SearchBaselinePriceQuery query, CancellationToken ct = default)
    {
        var dbQuery = _context.BaselinePriceItems
            .Include(i => i.PriceList)
            .AsNoTracking()
            .Where(i => i.PriceList != null && i.PriceList.Region == query.Region);

        if (query.IndexType.HasValue)
        {
            dbQuery = dbQuery.Where(i => i.PriceList!.IndexType == query.IndexType.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Category))
        {
            dbQuery = dbQuery.Where(i => i.Category.ToLower() == query.Category.ToLower());
        }

        if (!string.IsNullOrWhiteSpace(query.SearchTerm))
        {
            var term = query.SearchTerm.ToLower();
            dbQuery = dbQuery.Where(i => i.Description.ToLower().Contains(term) || i.Code.ToLower().Contains(term));
        }

        return await dbQuery
            .OrderBy(i => i.Category)
            .ThenBy(i => i.Description)
            .Take(query.Limit)
            .Select(i => new BaselinePriceItemDto(
                i.Id,
                i.PriceListId,
                i.PriceList!.Name,
                i.PriceList.IndexType,
                i.PriceList.Region,
                i.Code,
                i.Description,
                i.Category,
                i.Unit,
                i.MaterialUnitCost,
                i.LaborUnitCost,
                i.EquipmentUnitCost,
                i.TotalUnitCost,
                i.LaborProductivityHoursPerUnit,
                i.DefaultWasteFactor
            ))
            .ToListAsync(ct);
    }

    public async Task<EstimatedCostResult> CalculateCostAsync(CalculateEstimatedCostRequest request, CancellationToken ct = default)
    {
        var item = await _context.BaselinePriceItems
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.Id == request.BaselinePriceItemId, ct);

        if (item == null)
        {
            throw new ArgumentException($"Baseline price item {request.BaselinePriceItemId} not found.");
        }

        var wasteFactor = request.CustomWasteFactor ?? item.DefaultWasteFactor;
        var effectiveQuantity = request.Quantity * (1.0m + wasteFactor);

        var materialCost = Math.Round(effectiveQuantity * item.MaterialUnitCost, 2);
        var laborCost = Math.Round(request.Quantity * item.LaborUnitCost, 2); // Labor usually calculated on net quantity
        var equipmentCost = Math.Round(request.Quantity * item.EquipmentUnitCost, 2);
        var totalCost = materialCost + laborCost + equipmentCost;
        var totalLaborHours = Math.Round(request.Quantity * item.LaborProductivityHoursPerUnit, 2);

        return new EstimatedCostResult(
            item.Id,
            item.Code,
            item.Description,
            request.Quantity,
            wasteFactor,
            Math.Round(effectiveQuantity, 3),
            materialCost,
            laborCost,
            equipmentCost,
            totalCost,
            totalLaborHours
        );
    }
}
