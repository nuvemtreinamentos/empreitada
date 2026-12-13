using System.Text;
using BuildTrack.Application.Crews;
using BuildTrack.Application.Procurement;
using BuildTrack.Application.Scheduling;

namespace BuildTrack.Application.Reporting;

public record WeeklySiteSummaryDto(
    Guid ProjectId,
    string ProjectName,
    string Address,
    string EngineerName,
    DateOnly ReportWeekEnd,
    decimal OverallProgressPercentage,
    string ScheduleHealth, // "On Track", "Delayed", "Critical"
    int ScheduleVarianceDays,
    DateOnly ProjectedCompletionDate,
    int ActiveWorkersCount,
    int SafetyAlertsCount,
    int PendingPurchasesCount,
    List<string> KeyMilestoneStatuses,
    List<string> CriticalTasks,
    List<string> MaterialAlerts,
    List<string> CrewScalingActions,
    List<string> SafetyNotes
);

public interface IWeeklyReportGenerator
{
    WeeklySiteSummaryDto GenerateSummaryData(
        Guid projectId,
        string projectName,
        string address,
        string engineerName,
        DateOnly reportDate,
        ScheduleReforecastResult scheduleResult,
        CrewLookaheadForecastResult crewResult,
        List<ProcurementScheduleItem> procurementItems,
        decimal currentOverallProgress
    );

    string GenerateHtmlReport(WeeklySiteSummaryDto summary);
}

public class WeeklyReportGenerator : IWeeklyReportGenerator
{
    public WeeklySiteSummaryDto GenerateSummaryData(
        Guid projectId,
        string projectName,
        string address,
        string engineerName,
        DateOnly reportDate,
        ScheduleReforecastResult scheduleResult,
        CrewLookaheadForecastResult crewResult,
        List<ProcurementScheduleItem> procurementItems,
        decimal currentOverallProgress)
    {
        var scheduleHealth = scheduleResult.ScheduleVarianceDays <= 0
            ? "No Prazo (On Track)"
            : (scheduleResult.ScheduleVarianceDays <= 7 ? "Atenção (At Risk)" : "Atrasado (Delayed)");

        var criticalTasks = scheduleResult.Nodes
            .Where(n => n.IsCritical)
            .Select(n => $"{n.Name} (Término previsto: {n.ProjectedFinishDate:dd/MM/yyyy}, Folga: {n.TotalFloatDays}d)")
            .ToList();

        var materialAlerts = procurementItems
            .Where(p => p.UrgencyStatus == ProcurementUrgencyStatus.Urgent || p.UrgencyStatus == ProcurementUrgencyStatus.DueSoon)
            .Select(p => $"[{p.UrgencyStatus}] {p.ItemName} ({p.Quantity} {p.Unit}): Limite para pedido {p.OrderByDate:dd/MM/yyyy}")
            .ToList();

        return new WeeklySiteSummaryDto(
            projectId,
            projectName,
            address,
            engineerName,
            reportDate,
            currentOverallProgress,
            scheduleHealth,
            scheduleResult.ScheduleVarianceDays,
            scheduleResult.ProjectedEndDate,
            crewResult.TotalActiveWorkers,
            crewResult.SafetyComplianceAlerts.Count,
            materialAlerts.Count,
            new List<string> { "Estrutura & Alvenaria: 65% concluída", "Fundações: 100% concluída" },
            criticalTasks,
            materialAlerts,
            crewResult.ScalingRecommendations,
            crewResult.SafetyComplianceAlerts
        );
    }

    public string GenerateHtmlReport(WeeklySiteSummaryDto summary)
    {
        var sb = new StringBuilder();
        sb.AppendLine("<!DOCTYPE html>");
        sb.AppendLine("<html lang=\"pt-BR\">");
        sb.AppendLine("<head>");
        sb.AppendLine("  <meta charset=\"UTF-8\" />");
        sb.AppendLine($"  <title>Relatório Semanal da Obra - {summary.ProjectName}</title>");
        sb.AppendLine("  <style>");
        sb.AppendLine("    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.5; padding: 30px; }");
        sb.AppendLine("    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }");
        sb.AppendLine("    .title { font-size: 24px; font-weight: bold; color: #0f172a; margin: 0; }");
        sb.AppendLine("    .subtitle { color: #64748b; font-size: 14px; margin-top: 4px; }");
        sb.AppendLine("    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 25px; }");
        sb.AppendLine("    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }");
        sb.AppendLine("    .card-title { font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: 600; }");
        sb.AppendLine("    .card-value { font-size: 20px; font-weight: bold; color: #0f172a; margin-top: 4px; }");
        sb.AppendLine("    .section-title { font-size: 16px; font-weight: bold; color: #0f172a; margin-top: 20px; margin-bottom: 10px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }");
        sb.AppendLine("    ul { margin-top: 4px; padding-left: 20px; }");
        sb.AppendLine("    li { margin-bottom: 6px; font-size: 14px; }");
        sb.AppendLine("    .alert { color: #dc2626; font-weight: 500; }");
        sb.AppendLine("  </style>");
        sb.AppendLine("</head>");
        sb.AppendLine("<body>");

        sb.AppendLine("  <div class=\"header\">");
        sb.AppendLine($"    <h1 class=\"title\">BuildTrack - Relatório Semanal de Canteiro</h1>");
        sb.AppendLine($"    <div class=\"subtitle\">Obra: <strong>{summary.ProjectName}</strong> | Responsável Técnico: {summary.EngineerName} | Data: {summary.ReportWeekEnd:dd/MM/yyyy}</div>");
        sb.AppendLine("  </div>");

        sb.AppendLine("  <div class=\"grid\">");
        sb.AppendLine($"    <div class=\"card\"><div class=\"card-title\">Progresso Físico</div><div class=\"card-value\">{summary.OverallProgressPercentage:F1}%</div></div>");
        sb.AppendLine($"    <div class=\"card\"><div class=\"card-title\">Saúde do Cronograma</div><div class=\"card-value\">{summary.ScheduleHealth}</div></div>");
        sb.AppendLine($"    <div class=\"card\"><div class=\"card-title\">Efetivo Ativo</div><div class=\"card-value\">{summary.ActiveWorkersCount} operários</div></div>");
        sb.AppendLine($"    <div class=\"card\"><div class=\"card-title\">Previsão de Término</div><div class=\"card-value\">{summary.ProjectedCompletionDate:dd/MM/yyyy}</div></div>");
        sb.AppendLine("  </div>");

        sb.AppendLine("  <div class=\"section-title\">Atividades no Caminho Crítico (CPM)</div>");
        sb.AppendLine("  <ul>");
        foreach (var task in summary.CriticalTasks)
        {
            sb.AppendLine($"    <li>{task}</li>");
        }
        sb.AppendLine("  </ul>");

        sb.AppendLine("  <div class=\"section-title\">Alertas de Suprimentos & Compras (Lead Time)</div>");
        sb.AppendLine("  <ul>");
        foreach (var mat in summary.MaterialAlerts)
        {
            sb.AppendLine($"    <li class=\"alert\">{mat}</li>");
        }
        sb.AppendLine("  </ul>");

        sb.AppendLine("  <div class=\"section-title\">Dimensionamento de Mão de Obra (Lookahead 4 Semanas)</div>");
        sb.AppendLine("  <ul>");
        foreach (var act in summary.CrewScalingActions)
        {
            sb.AppendLine($"    <li>{act}</li>");
        }
        sb.AppendLine("  </ul>");

        if (summary.SafetyNotes.Count > 0)
        {
            sb.AppendLine("  <div class=\"section-title\">Segurança do Trabalho & Normas Regulamentadoras (NR-18 / NR-35)</div>");
            sb.AppendLine("  <ul>");
            foreach (var note in summary.SafetyNotes)
            {
                sb.AppendLine($"    <li class=\"alert\">{note}</li>");
            }
            sb.AppendLine("  </ul>");
        }

        sb.AppendLine("</body>");
        sb.AppendLine("</html>");

        return sb.ToString();
    }
}
