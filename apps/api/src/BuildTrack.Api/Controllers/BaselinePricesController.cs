using BuildTrack.Application.BaselinePrices;
using BuildTrack.Domain.Enums;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/baseline-prices")]
public class BaselinePricesController : ControllerBase
{
    private readonly IBaselinePriceService _baselinePriceService;

    public BaselinePricesController(IBaselinePriceService baselinePriceService)
    {
        _baselinePriceService = baselinePriceService;
    }

    [HttpGet]
    public async Task<ActionResult<List<BaselinePriceItemDto>>> SearchPrices(
        [FromQuery] string? query,
        [FromQuery] string? category,
        [FromQuery] string region = "SP",
        [FromQuery] PriceIndexType? indexType = null,
        [FromQuery] int limit = 50,
        CancellationToken ct = default)
    {
        var searchQuery = new SearchBaselinePriceQuery(query, category, region, indexType, limit);
        var results = await _baselinePriceService.SearchPricesAsync(searchQuery, ct);
        return Ok(results);
    }

    [HttpPost("calculate-cost")]
    public async Task<ActionResult<EstimatedCostResult>> CalculateCost(
        [FromBody] CalculateEstimatedCostRequest request,
        CancellationToken ct)
    {
        var result = await _baselinePriceService.CalculateCostAsync(request, ct);
        return Ok(result);
    }
}
