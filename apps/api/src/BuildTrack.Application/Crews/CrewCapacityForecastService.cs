namespace BuildTrack.Application.Crews;

public record WorkerCapacityInfo(
    Guid WorkerId,
    string FullName,
    string TradeCode,
    string TradeName,
    decimal HourlyRate,
    bool Active,
    bool Nr18Certified,
    bool Nr35Certified,
    DateOnly? MedicalExamValidUntil,
    bool HasSafetyBlock,
    string? SafetyBlockReason
);

public record WeeklyTradeDemand(
    string TradeCode,
    string TradeName,
    int WeekNumber, // 1 to 4
    DateOnly WeekStartDate,
    DateOnly WeekEndDate,
    decimal RequiredLaborHours
);

public record TradeCapacityAnalysis(
    string TradeCode,
    string TradeName,
    int WeekNumber,
    DateOnly WeekStartDate,
    int ActiveWorkersCount,
    int BlockedWorkersCount,
    decimal AvailableCapacityHours,
    decimal DemandedHours,
    decimal VarianceHours, // Positive = Surplus, Negative = Shortfall
    string Status,         // "Balanced", "Shortfall", "Surplus", "BlockedRisk"
    string Recommendation,
    decimal EstimatedWeeklyLaborCost
);

public record CrewLookaheadForecastResult(
    int TotalActiveWorkers,
    int TotalBlockedWorkers,
    decimal Total4WeekLaborCostForecast,
    List<TradeCapacityAnalysis> WeeklyAnalysis,
    List<string> SafetyComplianceAlerts,
    List<string> ScalingRecommendations
);

public interface ICrewCapacityForecastService
{
    CrewLookaheadForecastResult Calculate4WeekForecast(
        List<WorkerCapacityInfo> workers,
        List<WeeklyTradeDemand> demands,
        DateOnly lookaheadStartDate
    );
}

public class CrewCapacityForecastService : ICrewCapacityForecastService
{
    private const decimal StandardWeeklyHoursPerWorker = 44.0m; // Brazilian standard 44h work week (or 40h standard)

    public CrewLookaheadForecastResult Calculate4WeekForecast(
        List<WorkerCapacityInfo> workers,
        List<WeeklyTradeDemand> demands,
        DateOnly lookaheadStartDate)
    {
        var safetyAlerts = new List<string>();
        var scalingRecommendations = new List<string>();

        // 1. Audit safety compliance
        var activeWorkers = new List<WorkerCapacityInfo>();
        var blockedCount = 0;

        foreach (var w in workers)
        {
            if (!w.Active) continue;

            if (w.HasSafetyBlock)
            {
                blockedCount++;
                var reason = w.SafetyBlockReason ?? "Certificação NR-18 ou Exame Médico (ASO) pendente/vencido";
                safetyAlerts.Add($"BLOQUEIO DE SEGURANÇA: {w.FullName} ({w.TradeName}) está impedido de atuar no canteiro. Motivo: {reason}.");
            }
            else
            {
                activeWorkers.Add(w);
            }
        }

        // Group workers by trade
        var workersByTrade = activeWorkers.GroupBy(w => w.TradeCode).ToDictionary(g => g.Key, g => g.ToList());
        var blockedByTrade = workers.Where(w => w.Active && w.HasSafetyBlock).GroupBy(w => w.TradeCode).ToDictionary(g => g.Key, g => g.Count());

        var weeklyAnalyses = new List<TradeCapacityAnalysis>();
        decimal grandTotalLaborCost = 0m;

        // 4-week lookahead
        for (int week = 1; week <= 4; week++)
        {
            var weekStart = lookaheadStartDate.AddDays((week - 1) * 7);
            var weekEnd = weekStart.AddDays(6);

            // Get all trades involved either in workers or demand
            var weekDemands = demands.Where(d => d.WeekNumber == week).ToList();
            var allTradeCodes = workersByTrade.Keys
                .Union(weekDemands.Select(d => d.TradeCode))
                .Distinct()
                .OrderBy(t => t);

            foreach (var tradeCode in allTradeCodes)
            {
                var tradeWorkers = workersByTrade.TryGetValue(tradeCode, out var tw) ? tw : new List<WorkerCapacityInfo>();
                var tradeName = tradeWorkers.FirstOrDefault()?.TradeName
                    ?? weekDemands.FirstOrDefault(d => d.TradeCode == tradeCode)?.TradeName
                    ?? tradeCode;

                var activeCount = tradeWorkers.Count;
                var blockedInTrade = blockedByTrade.TryGetValue(tradeCode, out var bc) ? bc : 0;

                var availableHours = activeCount * StandardWeeklyHoursPerWorker;
                var demandedHours = weekDemands.Where(d => d.TradeCode == tradeCode).Sum(d => d.RequiredLaborHours);
                var variance = availableHours - demandedHours;

                // Average hourly rate for cost
                var avgRate = tradeWorkers.Count > 0 ? tradeWorkers.Average(w => w.HourlyRate) : 30.0m;
                var weeklyCost = activeCount * StandardWeeklyHoursPerWorker * avgRate;
                grandTotalLaborCost += weeklyCost;

                string status;
                string recommendation;

                if (demandedHours > 0 && activeCount == 0)
                {
                    status = "Shortfall";
                    var needed = (int)Math.Ceiling(demandedHours / StandardWeeklyHoursPerWorker);
                    recommendation = $"CRÍTICO: Demanda de {demandedHours:N0}h sem nenhum {tradeName} ativo. Contratar ou alocar {needed} profissionais para a Semana {week}.";
                    scalingRecommendations.Add($"Semana {week}: Contratar/Mobilizar {needed}x {tradeName}");
                }
                else if (variance < -8.0m) // Deficit > 8 hours
                {
                    status = "Shortfall";
                    var extraWorkers = (int)Math.Ceiling(Math.Abs(variance) / StandardWeeklyHoursPerWorker);
                    recommendation = $"Déficit de {Math.Abs(variance):N0}h de {tradeName} na Semana {week}. Sugestão: Mobilizar +{extraWorkers} profissional(is) ou autorizar horas extras.";
                    scalingRecommendations.Add($"Semana {week}: Escalar +{extraWorkers}x {tradeName} (Déficit: {Math.Abs(variance):N0}h)");
                }
                else if (variance > 40.0m && demandedHours > 0) // Excessive surplus
                {
                    status = "Surplus";
                    var excessWorkers = (int)Math.Floor(variance / StandardWeeklyHoursPerWorker);
                    recommendation = $"Capacidade ociosa de {variance:N0}h de {tradeName} na Semana {week}. Sugestão: Realocar {excessWorkers} profissional(is) para outra frente de serviço.";
                    scalingRecommendations.Add($"Semana {week}: Desmobilizar ou remanejar {excessWorkers}x {tradeName}");
                }
                else
                {
                    status = "Balanced";
                    recommendation = $"Capacidade balanceada ({availableHours:N0}h disponíveis vs {demandedHours:N0}h demandadas).";
                }

                if (blockedInTrade > 0)
                {
                    recommendation += $" [Atenção: {blockedInTrade} operário(s) com bloqueio de segurança nesta função].";
                }

                weeklyAnalyses.Add(new TradeCapacityAnalysis(
                    tradeCode,
                    tradeName,
                    week,
                    weekStart,
                    activeCount,
                    blockedInTrade,
                    availableHours,
                    demandedHours,
                    variance,
                    status,
                    recommendation,
                    weeklyCost
                ));
            }
        }

        return new CrewLookaheadForecastResult(
            activeWorkers.Count,
            blockedCount,
            grandTotalLaborCost,
            weeklyAnalyses,
            safetyAlerts,
            scalingRecommendations.Distinct().ToList()
        );
    }
}
