using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

public class SupplierDiscoveryRequest
{
    public string City { get; set; } = "";
    public string State { get; set; } = "";
    public string? Neighborhood { get; set; }
    public string? PostalCode { get; set; }
    public double RadiusKm { get; set; } = 25;
    public string? Category { get; set; }
    public string? Keywords { get; set; }
}

public record DiscoveredSupplierDto(
    string Id, string Name, string Category, string ContactChannel, string Contact,
    int LeadTimeDays, string PaymentTerms, string? City, string? State,
    string? Neighborhood, string? Address, double DistanceKm, List<string> Specialties);

[ApiController]
[Route("api/[controller]")]
public class SuppliersController(IHttpClientFactory clients, ILogger<SuppliersController> logger) : ControllerBase
{
    private static readonly Dictionary<string, string[]> Categories = new()
    {
        ["Materiais Básicos / Cimento & Areia"] = ["building_materials", "hardware", "doityourself"],
        ["Aço & Armações"] = ["metal"],
        ["Elétrica & Iluminação"] = ["electrical", "lighting"],
        ["Hidrossanitário"] = ["plumbing"],
        ["Acabamentos & Revestimentos"] = ["tiles"],
        ["Madeiras & Formas"] = ["timber"],
        ["Esquadrias & Vidros"] = ["glaziery", "doors", "windows"],
        ["Tintas & Impermeabilização"] = ["paint"]
    };

    [HttpPost("discover")]
    public async Task<ActionResult<List<DiscoveredSupplierDto>>> DiscoverSuppliers(
        [FromBody] SupplierDiscoveryRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.City) || string.IsNullOrWhiteSpace(request.State) ||
            request.State.Trim().Length != 2 || !double.IsFinite(request.RadiusKm) ||
            request.RadiusKm <= 0 || request.RadiusKm > 100)
            return BadRequest("Informe cidade, UF e raio entre 0 e 100 km.");

        var category = request.Category?.Trim() ?? "Todos";
        if (category != "Todos" && !Categories.ContainsKey(category))
            return BadRequest("Esta categoria não está disponível na busca OpenStreetMap.");

        var client = clients.CreateClient("OpenStreetMap");
        try
        {
            var location = string.Join(", ", new[] { request.Neighborhood, request.PostalCode, request.City, request.State, "Brasil" }
                .Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x!.Trim()));
            using var geoResponse = await client.GetAsync(
                $"https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q={Uri.EscapeDataString(location)}", ct);
            geoResponse.EnsureSuccessStatusCode();
            using var geo = JsonDocument.Parse(await geoResponse.Content.ReadAsStringAsync(ct));
            if (geo.RootElement.GetArrayLength() == 0)
                return NotFound("Localização não encontrada no OpenStreetMap.");

            var point = geo.RootElement[0];
            var lat = double.Parse(point.GetProperty("lat").GetString()!, CultureInfo.InvariantCulture);
            var lon = double.Parse(point.GetProperty("lon").GetString()!, CultureInfo.InvariantCulture);
            var shops = category == "Todos" ? Categories.Values.SelectMany(x => x).Distinct() : Categories[category];
            var tags = string.Join("|", shops);
            var query = FormattableString.Invariant($"[out:json][timeout:25];nwr[shop~\"^({tags})$\"](around:{request.RadiusKm * 1000},{lat},{lon});out center tags;");
            using var overpassResponse = await client.GetAsync(
                $"https://overpass-api.de/api/interpreter?data={Uri.EscapeDataString(query)}", ct);
            overpassResponse.EnsureSuccessStatusCode();
            using var result = JsonDocument.Parse(await overpassResponse.Content.ReadAsStringAsync(ct));
            var suppliers = new List<DiscoveredSupplierDto>();
            foreach (var element in result.RootElement.GetProperty("elements").EnumerateArray())
            {
                if (!element.TryGetProperty("tags", out var t)) continue;
                string? Tag(string key) => t.TryGetProperty(key, out var value) ? value.GetString() : null;
                var name = Tag("name");
                var shop = Tag("shop");
                if (string.IsNullOrWhiteSpace(name) || shop == null) continue;
                var coordinates = element.TryGetProperty("center", out var center) ? center : element;
                if (!coordinates.TryGetProperty("lat", out var latValue) || !coordinates.TryGetProperty("lon", out var lonValue)) continue;
                var distance = DistanceKm(lat, lon, latValue.GetDouble(), lonValue.GetDouble());
                if (distance > request.RadiusKm) continue;
                var supplierCategory = Categories.First(pair => pair.Value.Contains(shop)).Key;
                if (!string.IsNullOrWhiteSpace(request.Keywords) &&
                    !t.EnumerateObject().Any(p => p.Value.ValueKind == JsonValueKind.String &&
                        p.Value.GetString()!.Contains(request.Keywords.Trim(), StringComparison.OrdinalIgnoreCase))) continue;
                var whatsapp = Tag("contact:whatsapp");
                var email = Tag("contact:email") ?? Tag("email");
                var phone = Tag("contact:phone") ?? Tag("phone");
                var channel = !string.IsNullOrWhiteSpace(whatsapp) ? "WhatsApp" :
                    !string.IsNullOrWhiteSpace(email) ? "Email" : "Telefone";
                var contact = channel switch { "WhatsApp" => whatsapp!, "Email" => email!, _ => phone ?? "" };
                var address = string.Join(", ", new[] { Tag("addr:street"), Tag("addr:housenumber"), Tag("addr:suburb"),
                    Tag("addr:city"), Tag("addr:state") }.Where(x => !string.IsNullOrWhiteSpace(x)));
                suppliers.Add(new DiscoveredSupplierDto(
                    $"osm-{element.GetProperty("type").GetString()}-{element.GetProperty("id").GetInt64()}",
                    name, supplierCategory, channel, contact, 0, "",
                    Tag("addr:city"), Tag("addr:state"), Tag("addr:suburb"),
                    string.IsNullOrEmpty(address) ? null : address, Math.Round(distance, 1), []));
            }
            return Ok(suppliers.OrderBy(s => s.DistanceKm).ToList());
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or FormatException or InvalidOperationException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "OpenStreetMap supplier search failed");
            return StatusCode(502, "Não foi possível consultar o OpenStreetMap. Tente novamente.");
        }
    }

    private static double DistanceKm(double lat1, double lon1, double lat2, double lon2)
    {
        static double Rad(double degrees) => degrees * Math.PI / 180;
        var dLat = Rad(lat2 - lat1);
        var dLon = Rad(lon2 - lon1);
        var a = Math.Pow(Math.Sin(dLat / 2), 2) +
            Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Pow(Math.Sin(dLon / 2), 2);
        return 6371 * 2 * Math.Asin(Math.Sqrt(Math.Clamp(a, 0, 1)));
    }
}
