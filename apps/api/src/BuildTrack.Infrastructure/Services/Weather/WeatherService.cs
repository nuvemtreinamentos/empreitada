using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Caching.Memory;

namespace BuildTrack.Infrastructure.Services.Weather;

public record WeatherLocation(int Id, string Name, string Region, string Country, double Latitude, double Longitude);
public record WeatherDay(string Date, string Description, double MinimumTemperature, double MaximumTemperature,
    double RainProbability, double RainMillimeters, double WindSpeed, double WindGusts, string[] Impacts);
public record WeatherForecast(string Timezone, DateTimeOffset UpdatedAt, WeatherDay[] Days);

public class WeatherService(HttpClient http, IMemoryCache cache)
{
    private static readonly TimeSpan CacheTtl = TimeSpan.FromDays(1);

    public async Task<WeatherLocation[]> SearchAsync(string city, CancellationToken cancellationToken)
    {
        var key = $"weather:locations:{city.Trim().ToLowerInvariant()}";
        if (cache.TryGetValue(key, out WeatherLocation[]? cached)) return cached!;
        var locations = await FetchLocationsAsync(city, cancellationToken);
        return cache.Set(key, locations, CacheTtl);
    }

    public async Task<WeatherForecast> ForecastAsync(double latitude, double longitude, CancellationToken cancellationToken)
    {
        var key = FormattableString.Invariant($"weather:forecast:{latitude}:{longitude}");
        // "Today" changes at midnight on the site, which can happen before the TTL ends.
        if (cache.TryGetValue(key, out WeatherForecast? cached) && cached!.Days[0].Date == Today(cached.Timezone))
            return cached;
        var forecast = await FetchForecastAsync(latitude, longitude, cancellationToken);
        return cache.Set(key, forecast, CacheTtl);
    }

    private static string Today(string timezone)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(timezone);
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, zone).DateTime)
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
    }

    private async Task<WeatherLocation[]> FetchLocationsAsync(string city, CancellationToken cancellationToken)
    {
        var result = await http.GetFromJsonAsync<GeocodingResponse>(
            $"https://geocoding-api.open-meteo.com/v1/search?name={Uri.EscapeDataString(city)}&count=10&language=pt&format=json&countryCode=BR",
            cancellationToken) ?? throw new InvalidDataException("Resposta de localização vazia.");
        if (result.Results is null) return [];
        return result.Results.Select(location =>
        {
            if (string.IsNullOrWhiteSpace(location.Name) || location.Latitude is null || location.Longitude is null)
                throw new InvalidDataException("Localização incompleta.");
            return new WeatherLocation(location.Id, location.Name, location.Admin1 ?? "", location.Country ?? "",
                location.Latitude.Value, location.Longitude.Value);
        }).ToArray();
    }

    private async Task<WeatherForecast> FetchForecastAsync(double latitude, double longitude, CancellationToken cancellationToken)
    {
        var coordinates = FormattableString.Invariant($"latitude={latitude}&longitude={longitude}");
        var result = await http.GetFromJsonAsync<ForecastResponse>(
            $"https://api.open-meteo.com/v1/forecast?{coordinates}&daily=weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max&timezone=auto&forecast_days=2",
            cancellationToken) ?? throw new InvalidDataException("Previsão vazia.");
        var daily = result.Daily ?? throw new InvalidDataException("Previsão diária ausente.");
        if (string.IsNullOrWhiteSpace(result.Timezone) || daily.Time?.Length != 2)
            throw new InvalidDataException("Previsão deve incluir hoje e amanhã e o fuso da obra.");
        TimeZoneInfo zone;
        try { zone = TimeZoneInfo.FindSystemTimeZoneById(result.Timezone); }
        catch (TimeZoneNotFoundException ex) { throw new InvalidDataException("Fuso da previsão inválido.", ex); }
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, zone).DateTime);
        var days = Enumerable.Range(0, 2).Select(index =>
        {
            var date = today.AddDays(index).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            if (daily.Time[index] != date) throw new InvalidDataException("Previsão desatualizada.");
            var minimum = Value(daily.Minimum, index);
            var maximum = Value(daily.Maximum, index);
            var probability = Value(daily.Probability, index);
            var rain = Value(daily.Rain, index);
            var wind = Value(daily.Wind, index);
            var gusts = Value(daily.Gusts, index);
            if (minimum > maximum || probability is < 0 or > 100 || rain < 0 || wind < 0 || gusts < 0)
                throw new InvalidDataException("Medições climáticas inválidas.");
            return new WeatherDay(date, Describe((int)Value(daily.Code, index)), minimum, maximum,
                probability, rain, wind, gusts, Analyze(probability, rain, gusts, maximum));
        }).ToArray();
        return new WeatherForecast(result.Timezone, DateTimeOffset.UtcNow, days);
    }

    private static double Value(double?[]? values, int index)
    {
        if (values?.Length != 2 || values[index] is not double value || !double.IsFinite(value))
            throw new InvalidDataException("Previsão incompleta: medições indisponíveis.");
        return value;
    }

    public static string[] Analyze(double probability, double rain, double gusts, double maximum)
    {
        var impacts = new List<string>();
        if (probability >= 60 || rain >= 5)
            impacts.Add("Chuva: reavalie concretagem e pintura externa; proteja materiais e escavações.");
        if (gusts >= 40)
            impacts.Add("Rajadas: reavalie trabalho em altura, içamento e fixação de andaimes.");
        if (maximum >= 32)
            impacts.Add("Calor: programe hidratação, pausas e proteção da cura do concreto.");
        if (impacts.Count == 0)
            impacts.Add("Sem limiares de chuva, vento ou calor elevados nesta previsão; acompanhe as condições no canteiro.");
        return impacts.ToArray();
    }

    private static string Describe(int code) => code switch
    {
        0 => "Céu limpo",
        1 or 2 => "Parcialmente nublado",
        3 => "Nublado",
        45 or 48 => "Nevoeiro",
        51 or 53 or 55 or 56 or 57 => "Garoa",
        61 or 63 or 65 or 66 or 67 => "Chuva",
        71 or 73 or 75 or 77 or 85 or 86 => "Neve",
        80 or 81 or 82 => "Pancadas de chuva",
        95 or 96 or 99 => "Trovoadas",
        _ => "Condição não classificada"
    };

    private sealed class GeocodingResponse
    {
        public LocationResponse[]? Results { get; set; }
    }
    private sealed class LocationResponse
    {
        public int Id { get; set; }
        public string? Name { get; set; }
        public string? Admin1 { get; set; }
        public string? Country { get; set; }
        public double? Latitude { get; set; }
        public double? Longitude { get; set; }
    }
    private sealed class ForecastResponse
    {
        public string? Timezone { get; set; }
        public DailyResponse? Daily { get; set; }
    }
    private sealed class DailyResponse
    {
        public string[]? Time { get; set; }
        [JsonPropertyName("weather_code")] public double?[]? Code { get; set; }
        [JsonPropertyName("temperature_2m_min")] public double?[]? Minimum { get; set; }
        [JsonPropertyName("temperature_2m_max")] public double?[]? Maximum { get; set; }
        [JsonPropertyName("precipitation_probability_max")] public double?[]? Probability { get; set; }
        [JsonPropertyName("precipitation_sum")] public double?[]? Rain { get; set; }
        [JsonPropertyName("wind_speed_10m_max")] public double?[]? Wind { get; set; }
        [JsonPropertyName("wind_gusts_10m_max")] public double?[]? Gusts { get; set; }
    }
}
