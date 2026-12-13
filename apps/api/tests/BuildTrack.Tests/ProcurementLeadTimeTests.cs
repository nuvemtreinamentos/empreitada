using System;
using System.Collections.Generic;
using BuildTrack.Application.Procurement;
using Xunit;

namespace BuildTrack.Tests;

public class ProcurementLeadTimeTests
{
    private readonly ProcurementLeadTimeService _leadTimeService = new();

    [Fact]
    public void CalculateOrderByDate_ComputesExactOrderByDate()
    {
        var needDate = new DateOnly(2026, 12, 10);
        var evaluationDate = new DateOnly(2026, 11, 25);

        // OrderByDate = NeedDate - (5 + 2) = 10 - 7 = 3 Dec 2026
        var result = _leadTimeService.CalculateOrderByDate(
            Guid.NewGuid(),
            "Concreto Usinado fck 30 MPa",
            "Concreto",
            12m,
            "m³",
            needDate,
            supplierLeadTimeDays: 5,
            safetyBufferDays: 2,
            evaluationDate: evaluationDate
        );

        Assert.Equal(new DateOnly(2026, 12, 3), result.OrderByDate);
        Assert.Equal(8, result.DaysUntilOrderBy); // from 25 Nov to 3 Dec = 8 days
        Assert.Equal(ProcurementUrgencyStatus.OnTrack, result.UrgencyStatus);
    }

    [Theory]
    [InlineData("2026-12-04", ProcurementUrgencyStatus.Urgent)] // 1 day past order date
    [InlineData("2026-12-03", ProcurementUrgencyStatus.Urgent)] // exact order date
    [InlineData("2026-11-28", ProcurementUrgencyStatus.DueSoon)] // 5 days left
    [InlineData("2026-11-20", ProcurementUrgencyStatus.OnTrack)] // 13 days left
    public void CalculateOrderByDate_AssignsCorrectUrgencyLevels(string evalDateStr, ProcurementUrgencyStatus expectedUrgency)
    {
        var needDate = new DateOnly(2026, 12, 10);
        var evalDate = DateOnly.Parse(evalDateStr);

        var result = _leadTimeService.CalculateOrderByDate(
            Guid.NewGuid(),
            "Aço CA-50 10mm",
            "Aço",
            1500m,
            "kg",
            needDate,
            supplierLeadTimeDays: 5,
            safetyBufferDays: 2,
            evaluationDate: evalDate
        );

        Assert.Equal(expectedUrgency, result.UrgencyStatus);
    }

    [Fact]
    public void RankSuppliers_RanksByCompositeScoreProperly()
    {
        var quotes = new List<SupplierQuoteEvaluationInput>
        {
            // Supplier A: cheap but slow and lower rating
            new SupplierQuoteEvaluationInput(
                Guid.NewGuid(),
                "Fornecedor Econômico",
                QuotedUnitPrice: 50.0m,
                DeliveryDays: 15,
                Rating: 3.5m
            ),
            // Supplier B: very fast and high rating with close price
            new SupplierQuoteEvaluationInput(
                Guid.NewGuid(),
                "Fornecedor Rápido & Confiável",
                QuotedUnitPrice: 52.0m,
                DeliveryDays: 2,
                Rating: 4.9m
            )
        };

        var ranked = _leadTimeService.RankSuppliers(quotes, targetBudgetUnitPrice: 50.0m);

        Assert.Equal(2, ranked.Count);
        Assert.Equal(1, ranked[0].Rank);
        Assert.True(ranked[0].Score > ranked[1].Score);
    }
}
