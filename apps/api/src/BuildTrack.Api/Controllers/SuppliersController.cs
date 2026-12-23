using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

public class SupplierDiscoveryRequest
{
    public string City { get; set; } = "São Paulo";
    public string State { get; set; } = "SP";
    public string? Neighborhood { get; set; }
    public string? PostalCode { get; set; }
    public double RadiusKm { get; set; } = 25.0;
    public string? Category { get; set; }
    public string? Keywords { get; set; }
}

public class DiscoveredSupplierDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? TradeName { get; set; }
    public string? Cnpj { get; set; }
    public string Category { get; set; } = string.Empty;
    public string? ContactChannel { get; set; }
    public string Contact { get; set; } = string.Empty;
    public string? ContactPerson { get; set; }
    public int? LeadTimeDays { get; set; }
    public string? PaymentTerms { get; set; }
    public string City { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string? Neighborhood { get; set; }
    public string? Address { get; set; }
    public double? DistanceKm { get; set; }
    public List<string> Specialties { get; set; } = new();
    public decimal? Rating { get; set; }
    public string? Notes { get; set; }
}

[ApiController]
[Route("api/[controller]")]
public class SuppliersController : ControllerBase
{
    [HttpPost("discover")]
    public ActionResult<List<DiscoveredSupplierDto>> DiscoverSuppliers([FromBody] SupplierDiscoveryRequest request)
    {
        return Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Supplier discovery unavailable",
            detail: "No real supplier directory provider is configured. No supplier data was generated.");
    }
}
