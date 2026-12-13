using System;
using System.Collections.Generic;
using System.Linq;
using BuildTrack.Application.Crews;
using Xunit;

namespace BuildTrack.Tests;

public class CrewCapacityForecastTests
{
    private readonly CrewCapacityForecastService _forecastService = new();

    [Fact]
    public void Calculate4WeekForecast_CalculatesSurplusAndShortfallAccurately()
    {
        // 2 active Pedreiros -> 88h available
        var workers = new List<WorkerCapacityInfo>
        {
            new WorkerCapacityInfo(
                Guid.NewGuid(), "Pedreiro 1", "pedreiro", "Pedreiro", 32.0m,
                Active: true, Nr18Certified: true, Nr35Certified: true,
                MedicalExamValidUntil: DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(3)),
                HasSafetyBlock: false, SafetyBlockReason: null
            ),
            new WorkerCapacityInfo(
                Guid.NewGuid(), "Pedreiro 2", "pedreiro", "Pedreiro", 32.0m,
                Active: true, Nr18Certified: true, Nr35Certified: true,
                MedicalExamValidUntil: DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(3)),
                HasSafetyBlock: false, SafetyBlockReason: null
            )
        };

        var startDate = new DateOnly(2026, 12, 1);
        // Demand in week 1 = 132h (exceeds 88h -> shortfall of 44h)
        var demands = new List<WeeklyTradeDemand>
        {
            new WeeklyTradeDemand(
                "pedreiro", "Pedreiro", 1, startDate, startDate.AddDays(6), 132m
            )
        };

        var result = _forecastService.Calculate4WeekForecast(workers, demands, startDate);

        Assert.Equal(2, result.TotalActiveWorkers);
        Assert.Equal(0, result.TotalBlockedWorkers);

        var week1 = result.WeeklyAnalysis.First(w => w.WeekNumber == 1 && w.TradeCode == "pedreiro");

        Assert.Equal(88m, week1.AvailableCapacityHours);
        Assert.Equal(132m, week1.DemandedHours);
        Assert.Equal("Shortfall", week1.Status);
        Assert.Equal(-44m, week1.VarianceHours);
        Assert.Contains("+1", week1.Recommendation);
    }

    [Fact]
    public void Calculate4WeekForecast_IdentifiesSafetyBlockedWorkers()
    {
        var workers = new List<WorkerCapacityInfo>
        {
            new WorkerCapacityInfo(
                Guid.NewGuid(), "Antônio Silva", "servente", "Servente", 21.0m,
                Active: true, Nr18Certified: true, Nr35Certified: false,
                MedicalExamValidUntil: DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-10)),
                HasSafetyBlock: true, SafetyBlockReason: "Exame Médico (ASO) Vencido"
            )
        };

        var startDate = new DateOnly(2026, 12, 1);
        var result = _forecastService.Calculate4WeekForecast(workers, new List<WeeklyTradeDemand>(), startDate);

        Assert.Equal(1, result.TotalBlockedWorkers);
        Assert.Equal(0, result.TotalActiveWorkers);
        Assert.Single(result.SafetyComplianceAlerts);
        Assert.Contains("Antônio Silva", result.SafetyComplianceAlerts[0]);
        Assert.Contains("ASO", result.SafetyComplianceAlerts[0]);
    }
}
