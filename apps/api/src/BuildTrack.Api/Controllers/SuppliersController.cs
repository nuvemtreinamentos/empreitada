using System.Text.Json.Nodes;
using BuildTrack.Infrastructure.Services.Suppliers;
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
public class SuppliersController(SupplierDirectory directory) : ControllerBase
{
    [HttpGet]
    public async Task<SupplierList> List(CancellationToken ct) => await directory.ListAsync(ct);

    [HttpPut("{key}")]
    public async Task<ActionResult<JsonObject>> Save(string key, [FromBody] JsonObject supplier, CancellationToken ct)
    {
        try { return await directory.SaveAsync(key, supplier, ct); }
        catch (ArgumentException ex) { return Problem(ex.Message, statusCode: 400); }
    }

    [HttpPost("import")]
    public async Task<ActionResult<int>> Import([FromBody] List<JsonObject> suppliers, CancellationToken ct)
    {
        if (suppliers.Count > 2000) return Problem("Importe no máximo 2000 fornecedores.", statusCode: 400);
        try { return await directory.ImportAsync(suppliers, ct); }
        catch (ArgumentException ex) { return Problem(ex.Message, statusCode: 400); }
    }

    [HttpDelete("{key}")]
    public async Task<ActionResult> Delete(string key, CancellationToken ct) =>
        await directory.DeleteAsync(key, ct)
            ? NoContent()
            : Problem("O fornecedor tem cotações registradas e não pode ser excluído.", statusCode: 409);

    [HttpPost("discover")]
    public ActionResult<List<DiscoveredSupplierDto>> DiscoverSuppliers([FromBody] SupplierDiscoveryRequest request)
    {
        return Problem(
            statusCode: StatusCodes.Status503ServiceUnavailable,
            title: "Supplier discovery unavailable",
            detail: "No real supplier directory provider is configured. No supplier data was generated.");
    }
}
