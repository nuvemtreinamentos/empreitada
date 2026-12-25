using BuildTrack.Domain.Enums;

namespace BuildTrack.Application.Procurement;

public enum ProcurementUrgencyStatus
{
    Urgent,    // Order date is today or already overdue
    DueSoon,   // Order date is within the next 7 days
    OnTrack,   // Plenty of lead time remaining
    Ordered,   // Already purchased
    Received   // On site
}

public record ProcurementScheduleItem(
    Guid MaterialItemId,
    string ItemName,
    string Category,
    decimal Quantity,
    string Unit,
    DateOnly NeedDate,
    int SupplierLeadTimeDays,
    int SafetyBufferDays,
    DateOnly OrderByDate,
    int DaysUntilOrderBy,
    ProcurementUrgencyStatus UrgencyStatus,
    string Recommendation
);

public record RankedSupplierQuote(
    Guid SupplierId,
    string SupplierName,
    decimal QuotedUnitPrice,
    int DeliveryDays,
    decimal SupplierRating,
    decimal Score, // 0.0 - 100.0
    int Rank,
    string Justification
);

public interface IProcurementLeadTimeService
{
    ProcurementScheduleItem CalculateOrderByDate(
        Guid materialItemId,
        string itemName,
        string category,
        decimal quantity,
        string unit,
        DateOnly needDate,
        int supplierLeadTimeDays,
        int safetyBufferDays = 3,
        DateOnly? evaluationDate = null
    );

    List<RankedSupplierQuote> RankSuppliers(
        List<SupplierQuoteEvaluationInput> quotes,
        decimal targetBudgetUnitPrice
    );
}

public record SupplierQuoteEvaluationInput(
    Guid SupplierId,
    string SupplierName,
    decimal QuotedUnitPrice,
    int DeliveryDays,
    decimal Rating
);

public class ProcurementLeadTimeService : IProcurementLeadTimeService
{
    public ProcurementScheduleItem CalculateOrderByDate(
        Guid materialItemId,
        string itemName,
        string category,
        decimal quantity,
        string unit,
        DateOnly needDate,
        int supplierLeadTimeDays,
        int safetyBufferDays = 3,
        DateOnly? evaluationDate = null)
    {
        var today = evaluationDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var totalBufferDays = supplierLeadTimeDays + safetyBufferDays;
        var orderByDate = needDate.AddDays(-totalBufferDays);
        var daysUntilOrderBy = orderByDate.DayNumber - today.DayNumber;

        ProcurementUrgencyStatus status;
        string recommendation;

        if (daysUntilOrderBy <= 0)
        {
            status = ProcurementUrgencyStatus.Urgent;
            recommendation = $"CRÍTICO: O pedido de {itemName} deve ser emitido IMEDIATAMENTE. O prazo de entrega do fornecedor ({supplierLeadTimeDays} dias) já compromete a data de necessidade ({needDate:dd/MM/yyyy}).";
        }
        else if (daysUntilOrderBy <= 7)
        {
            status = ProcurementUrgencyStatus.DueSoon;
            recommendation = $"ATENÇÃO: Emitir pedido para {itemName} nos próximos {daysUntilOrderBy} dias (limite: {orderByDate:dd/MM/yyyy}) para garantir entrega com margem de segurança.";
        }
        else
        {
            status = ProcurementUrgencyStatus.OnTrack;
            recommendation = $"Planejado: Compra prevista para {orderByDate:dd/MM/yyyy}. Cotações preliminares podem ser coletadas.";
        }

        return new ProcurementScheduleItem(
            materialItemId,
            itemName,
            category,
            quantity,
            unit,
            needDate,
            supplierLeadTimeDays,
            safetyBufferDays,
            orderByDate,
            daysUntilOrderBy,
            status,
            recommendation
        );
    }

    public List<RankedSupplierQuote> RankSuppliers(
        List<SupplierQuoteEvaluationInput> quotes,
        decimal targetBudgetUnitPrice)
    {
        if (quotes == null || quotes.Count == 0)
        {
            return new List<RankedSupplierQuote>();
        }

        var minPrice = quotes.Min(q => q.QuotedUnitPrice);
        var maxPrice = quotes.Max(q => q.QuotedUnitPrice);
        var minDelivery = quotes.Min(q => q.DeliveryDays);
        var maxDelivery = quotes.Max(q => q.DeliveryDays);

        var scored = quotes.Select(q =>
        {
            // Price score (50% weight): lower price gets higher score
            double priceScore = 50.0;
            if (maxPrice > minPrice)
            {
                var priceRatio = (double)(maxPrice - q.QuotedUnitPrice) / (double)(maxPrice - minPrice);
                priceScore = priceRatio * 50.0;
            }

            // Lead time score (30% weight): shorter lead time gets higher score
            double deliveryScore = 30.0;
            if (maxDelivery > minDelivery)
            {
                var deliveryRatio = (double)(maxDelivery - q.DeliveryDays) / (double)(maxDelivery - minDelivery);
                deliveryScore = deliveryRatio * 30.0;
            }

            // Rating score (20% weight): 5-star rating scale
            double ratingScore = Math.Min(20.0, ((double)q.Rating / 5.0) * 20.0);

            var totalScore = Math.Round((decimal)(priceScore + deliveryScore + ratingScore), 1);

            return new
            {
                Quote = q,
                Score = totalScore
            };
        })
        .OrderByDescending(x => x.Score)
        .ToList();

        var result = new List<RankedSupplierQuote>();
        for (int i = 0; i < scored.Count; i++)
        {
            var item = scored[i];
            var q = item.Quote;
            var rank = i + 1;

            var priceDiff = q.QuotedUnitPrice - targetBudgetUnitPrice;
            var priceComparison = priceDiff <= 0
                ? $"R$ {Math.Abs(priceDiff):N2} abaixo do orçamento"
                : $"R$ {priceDiff:N2} acima do orçamento";

            var justification = rank == 1
                ? $"Melhor combinação custo-benefício (Nota {item.Score}/100, entrega em {q.DeliveryDays}d, {priceComparison})."
                : $"Opção #{rank} (Nota {item.Score}/100, prazo de {q.DeliveryDays} dias).";

            result.Add(new RankedSupplierQuote(
                q.SupplierId,
                q.SupplierName,
                q.QuotedUnitPrice,
                q.DeliveryDays,
                q.Rating,
                item.Score,
                rank,
                justification
            ));
        }

        return result;
    }
}
