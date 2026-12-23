using BuildTrack.Application.BaselinePrices;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace BuildTrack.Tests;

public class BaselinePriceServiceTests
{
    private ApplicationDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(options, new AuthenticatedTestUser());
    }

    [Fact]
    public async Task CalculateCost_AppliesWasteFactorAndProductivityCorrectly()
    {
        // Arrange
        using var context = CreateInMemoryDbContext();
        var priceList = new BaselinePriceList
        {
            Name = "SINAPI SP 2026-10",
            IndexType = PriceIndexType.Sinapi,
            Region = "SP",
            ReferenceMonth = "2026-10"
        };
        context.BaselinePriceLists.Add(priceList);

        var item = new BaselinePriceItem
        {
            PriceListId = priceList.Id,
            Code = "88262",
            Description = "Alvenaria de vedação de blocos cerâmicos furados 9x19x19cm",
            Category = "alvenaria",
            Unit = "m2",
            MaterialUnitCost = 45.00m,
            LaborUnitCost = 30.00m,
            EquipmentUnitCost = 5.00m,
            LaborProductivityHoursPerUnit = 1.25m, // 1.25 hours per m2
            DefaultWasteFactor = 0.08m // 8% waste
        };
        context.BaselinePriceItems.Add(item);
        await context.SaveChangesAsync();

        var service = new BaselinePriceService(context);

        // Act - request 100 m2
        var request = new CalculateEstimatedCostRequest(item.Id, 100m);
        var result = await service.CalculateCostAsync(request);

        // Assert
        // Net: 100, Waste: 8% -> Effective material qty: 108 m2
        Assert.Equal(100m, result.RequestedQuantity);
        Assert.Equal(0.08m, result.WasteFactorUsed);
        Assert.Equal(108m, result.EffectiveQuantity);

        // Material: 108 * 45 = 4860.00
        Assert.Equal(4860.00m, result.MaterialCost);

        // Labor: 100 * 30 = 3000.00
        Assert.Equal(3000.00m, result.LaborCost);

        // Equipment: 100 * 5 = 500.00
        Assert.Equal(500.00m, result.EquipmentCost);

        // Total: 4860 + 3000 + 500 = 8360.00
        Assert.Equal(8360.00m, result.TotalCost);

        // Hours: 100 * 1.25 = 125.00h
        Assert.Equal(125.00m, result.LaborHoursEstimated);
    }
}
