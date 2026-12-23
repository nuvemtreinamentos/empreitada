using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

public class HousingSearchRequest
{
    public string City { get; set; } = "Campinas";
    public string State { get; set; } = "SP";
    public string? Address { get; set; }
    public double RadiusKm { get; set; } = 10.0;
    public decimal MaxRent { get; set; } = 3500m;
    public int MinCapacity { get; set; } = 2;
    public List<string>? PropertyTypes { get; set; }
    public string? Keywords { get; set; }
}

public class WorkerHousingPropertyDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? PropertyType { get; set; }
    public string Address { get; set; } = string.Empty;
    public string Neighborhood { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public double? DistanceKm { get; set; }
    public int? WalkingMinutes { get; set; }
    public int? DrivingMinutes { get; set; }
    public decimal? MonthlyRent { get; set; }
    public decimal? CondoFee { get; set; }
    public decimal? IptuMonthly { get; set; }
    public decimal? TotalMonthlyCost { get; set; }
    public int? MaxWorkersCapacity { get; set; }
    public int? AllocatedWorkersCount { get; set; }
    public int? Bedrooms { get; set; }
    public int? Bathrooms { get; set; }
    public int? ParkingSpaces { get; set; }
    public bool? IsFurnished { get; set; }
    public bool? HasAppliances { get; set; }
    public bool? HasLaundry { get; set; }
    public bool? UtilitiesIncluded { get; set; }
    public List<string> Photos { get; set; } = new();
    public string ContactName { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string? ContactEmail { get; set; }
    public string PortalSource { get; set; } = string.Empty;
    public string? ListingUrl { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? Status { get; set; }
    public List<string> AllocatedWorkerIds { get; set; } = new();
    public bool IsFavorite { get; set; }
}

[ApiController]
[Route("api/[controller]")]
public class HousingController : ControllerBase
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<HousingController> _logger;

    public HousingController(IHttpClientFactory httpClientFactory, ILogger<HousingController> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    [HttpPost("search")]
    public async Task<ActionResult<List<WorkerHousingPropertyDto>>> SearchProperties(
        [FromBody] HousingSearchRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.City) || string.IsNullOrWhiteSpace(request.State) || request.MaxRent <= 0)
            return BadRequest("City, state and a positive maximum rent are required.");

        // Listings alone cannot establish travel distances or safe worker capacity.
        if (request.RadiusKm > 0 || request.MinCapacity > 0)
            return Problem(
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Housing suitability search unavailable",
                detail: "No provider verifies travel distances or worker capacity. Set radius and minimum capacity to zero to search unverified rental listings only.");

        List<WorkerHousingPropertyDto> properties;
        try
        {
            properties = await FetchRealVivaRealListingsAsync(
                request.City.Trim(), request.State.Trim(), request.MaxRent, cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Housing listing provider unavailable");
            return ProviderUnavailable();
        }

        if (properties.Count == 0)
            return ProviderUnavailable();

        if (!string.IsNullOrWhiteSpace(request.Keywords))
        {
            var keywords = request.Keywords.Trim();
            properties = properties.Where(p =>
                p.Title.Contains(keywords, StringComparison.OrdinalIgnoreCase) ||
                p.Description.Contains(keywords, StringComparison.OrdinalIgnoreCase) ||
                p.Neighborhood.Contains(keywords, StringComparison.OrdinalIgnoreCase) ||
                p.Address.Contains(keywords, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        if (request.PropertyTypes is { Count: > 0 })
            properties = properties.Where(p => p.PropertyType != null &&
                request.PropertyTypes.Contains(p.PropertyType, StringComparer.OrdinalIgnoreCase)).ToList();

        return Ok(properties);
    }

    private ObjectResult ProviderUnavailable() => Problem(
        statusCode: StatusCodes.Status503ServiceUnavailable,
        title: "Housing listing provider unavailable",
        detail: "No real rental listings could be retrieved. No fallback properties were generated.");

    private async Task<List<WorkerHousingPropertyDto>> FetchRealVivaRealListingsAsync(
        string city, string state, decimal maxRent, CancellationToken cancellationToken)
    {
        var client = _httpClientFactory.CreateClient("HousingScraper");
        client.Timeout = TimeSpan.FromSeconds(15);
        var url = $"https://www.vivareal.com.br/aluguel/{Slugify(state)}/{Slugify(city)}/casa_residencial/?preco-ate={maxRent.ToString(CultureInfo.InvariantCulture)}";
        using var response = await client.GetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();
        var html = await response.Content.ReadAsStringAsync(cancellationToken);
        var blocks = Regex.Matches(html,
            @"<script[^>]*type=[""']application/ld\+json[""'][^>]*>(.*?)</script>",
            RegexOptions.Singleline | RegexOptions.IgnoreCase);
        var properties = new List<WorkerHousingPropertyDto>();

        foreach (Match block in blocks)
        {
            try
            {
                using var document = JsonDocument.Parse(block.Groups[1].Value);
                var root = document.RootElement;
                if (root.ValueKind != JsonValueKind.Object ||
                    !root.TryGetProperty("itemListElement", out var items) ||
                    items.ValueKind != JsonValueKind.Array)
                    continue;

                foreach (var entry in items.EnumerateArray())
                {
                    if (entry.ValueKind != JsonValueKind.Object ||
                        !entry.TryGetProperty("item", out var item) || item.ValueKind != JsonValueKind.Object)
                        continue;

                    var listingUrl = ReadString(item, "url") ?? ReadString(item, "@id");
                    var name = ReadString(item, "name");
                    if (!Uri.TryCreate(listingUrl, UriKind.Absolute, out var listingUri) ||
                        listingUri.Scheme != Uri.UriSchemeHttps ||
                        !(listingUri.Host.Equals("vivareal.com.br", StringComparison.OrdinalIgnoreCase) ||
                          listingUri.Host.EndsWith(".vivareal.com.br", StringComparison.OrdinalIgnoreCase)) ||
                        string.IsNullOrWhiteSpace(name))
                        continue;

                    decimal? rent = null;
                    if (item.TryGetProperty("offers", out var offers) && offers.ValueKind == JsonValueKind.Object &&
                        ReadString(offers, "priceCurrency") == "BRL")
                        rent = ReadDecimal(offers, "price");
                    // Do not claim a listing satisfies the price limit when its rent is unknown.
                    if (rent is null or <= 0 || rent > maxRent) continue;

                    var property = new WorkerHousingPropertyDto
                    {
                        Id = listingUrl!,
                        Title = name,
                        PropertyType = ReadString(item, "@type") switch
                        {
                            "House" => "house",
                            "Apartment" => "apartment",
                            _ => null
                        },
                        MonthlyRent = rent,
                        Bedrooms = ReadInt(item, "numberOfBedrooms"),
                        Bathrooms = ReadInt(item, "numberOfBathroomsTotal"),
                        PortalSource = "vivareal",
                        ListingUrl = listingUrl,
                        Description = ReadString(item, "description") ?? string.Empty
                    };

                    if (item.TryGetProperty("address", out var address) && address.ValueKind == JsonValueKind.Object)
                    {
                        property.Address = ReadString(address, "streetAddress") ?? string.Empty;
                        property.City = ReadString(address, "addressLocality") ?? string.Empty;
                        property.State = ReadString(address, "addressRegion") ?? string.Empty;
                    }

                    if (item.TryGetProperty("image", out var images))
                    {
                        if (images.ValueKind == JsonValueKind.String)
                            property.Photos.Add(images.GetString()!);
                        else if (images.ValueKind == JsonValueKind.Array)
                            property.Photos.AddRange(images.EnumerateArray()
                                .Where(image => image.ValueKind == JsonValueKind.String)
                                .Select(image => image.GetString()!).Where(image => !string.IsNullOrWhiteSpace(image)));
                    }

                    if (properties.All(existing => existing.Id != property.Id))
                        properties.Add(property);
                }
            }
            catch (JsonException ex)
            {
                _logger.LogWarning(ex, "Invalid housing listing JSON-LD");
            }
        }

        return properties.Take(12).ToList();
    }

    private static string? ReadString(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;

    private static decimal? ReadDecimal(JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out var value)) return null;
        if (value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number)) return number;
        if (value.ValueKind == JsonValueKind.String &&
            decimal.TryParse(value.GetString(), NumberStyles.Number, CultureInfo.InvariantCulture, out number))
            return number;
        return null;
    }

    private static int? ReadInt(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Number &&
        value.TryGetInt32(out var number) && number >= 0 ? number : null;

    private static string Slugify(string value)
    {
        var normalized = value.ToLowerInvariant().Normalize(System.Text.NormalizationForm.FormD);
        var withoutAccents = new string(normalized.Where(c =>
            CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark).ToArray());
        return Regex.Replace(withoutAccents, @"[^a-z0-9]+", "-").Trim('-');
    }
}
