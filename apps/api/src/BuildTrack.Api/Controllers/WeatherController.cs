using System.Text.Json;
using BuildTrack.Infrastructure.Services.Weather;
using Microsoft.AspNetCore.Mvc;

namespace BuildTrack.Api.Controllers;

[ApiController]
[Route("api/weather")]
public class WeatherController(WeatherService weather, ILogger<WeatherController> logger) : ControllerBase
{
    [HttpGet("locations")]
    public async Task<IActionResult> Locations([FromQuery] string city, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(city) || city.Trim().Length is < 2 or > 100)
            return BadRequest(new { message = "Informe uma cidade com 2 a 100 caracteres." });
        return await QueryAsync(async () => await weather.SearchAsync(city.Trim(), cancellationToken), cancellationToken);
    }

    [HttpGet("forecast")]
    public async Task<IActionResult> Forecast([FromQuery] double? latitude, [FromQuery] double? longitude,
        CancellationToken cancellationToken)
    {
        if (latitude is null || longitude is null || !double.IsFinite(latitude.Value) || !double.IsFinite(longitude.Value)
            || latitude is < -90 or > 90 || longitude is < -180 or > 180)
            return BadRequest(new { message = "Informe latitude e longitude válidas." });
        return await QueryAsync(async () => await weather.ForecastAsync(latitude.Value, longitude.Value, cancellationToken),
            cancellationToken);
    }

    private async Task<IActionResult> QueryAsync<T>(Func<Task<T>> query, CancellationToken cancellationToken)
    {
        try { return Ok(await query()); }
        catch (OperationCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Tempo limite do provedor climático.");
            return StatusCode(504, new { message = "O provedor climático demorou a responder. Tente novamente." });
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or InvalidDataException)
        {
            logger.LogWarning(ex, "Falha ao consultar o provedor climático.");
            return StatusCode(502, new { message = "Previsão indisponível no provedor climático. Tente novamente." });
        }
    }
}
