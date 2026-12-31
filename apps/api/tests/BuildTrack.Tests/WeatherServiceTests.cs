using System.Net;
using System.Text.Json;
using BuildTrack.Api.Controllers;
using BuildTrack.Infrastructure.Services.Weather;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;

namespace BuildTrack.Tests;

public class WeatherServiceTests
{
    [Fact]
    public void AnalysisIncludesEachConstructionRiskAtItsThreshold()
    {
        var impacts = WeatherService.Analyze(60, 5, 40, 32);
        Assert.Contains(impacts, impact => impact.Contains("concretagem"));
        Assert.Contains(impacts, impact => impact.Contains("altura"));
        Assert.Contains(impacts, impact => impact.Contains("hidratação"));
        Assert.Single(WeatherService.Analyze(59, 4.9, 39.9, 31.9));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ForecastRejectsMissingMeasurementsAndStaleDates(bool stale)
    {
        using var client = Client(stale, !stale);
        await Assert.ThrowsAsync<InvalidDataException>(() => Service(client).ForecastAsync(0, 0, default));
    }

    [Fact]
    public async Task ForecastReturnsTodayAndTomorrowWithRealMeasurements()
    {
        using var client = Client(false, false);
        var forecast = await Service(client).ForecastAsync(-23.55, -46.63, default);
        Assert.Equal(2, forecast.Days.Length);
        Assert.Equal(DateTime.UtcNow.ToString("yyyy-MM-dd"), forecast.Days[0].Date);
        Assert.Equal(5, forecast.Days[0].RainMillimeters);
        Assert.Equal("Chuva", forecast.Days[0].Description);
        Assert.Contains(forecast.Days[1].Impacts, impact => impact.Contains("altura"));
    }

    [Fact]
    public async Task ControllerRejectsMissingOrOutOfRangeCoordinates()
    {
        using var client = Client(false, false);
        var controller = new WeatherController(Service(client), NullLogger<WeatherController>.Instance);
        Assert.IsType<BadRequestObjectResult>(await controller.Forecast(null, 0, default));
        Assert.IsType<BadRequestObjectResult>(await controller.Forecast(91, 0, default));
        Assert.IsType<BadRequestObjectResult>(await controller.Forecast(double.NaN, 0, default));
    }

    [Fact]
    public async Task ControllerReportsProviderFailureInsteadOfInventingForecast()
    {
        using var client = new HttpClient(new ResponseHandler("{}", HttpStatusCode.ServiceUnavailable));
        var controller = new WeatherController(Service(client), NullLogger<WeatherController>.Instance);
        var result = Assert.IsType<ObjectResult>(await controller.Forecast(0, 0, default));
        Assert.Equal(502, result.StatusCode);
    }

    [Fact]
    public async Task RepeatedQueriesAreServedFromCache()
    {
        using var client = Client(false, false);
        var service = Service(client);
        var first = await service.ForecastAsync(-23.55, -46.63, default);
        Assert.Same(first, await service.ForecastAsync(-23.55, -46.63, default));
        Assert.NotSame(first, await service.ForecastAsync(-22.9, -47.06, default));
    }

    private static WeatherService Service(HttpClient client) =>
        new(client, new MemoryCache(new MemoryCacheOptions()));

    private static HttpClient Client(bool stale, bool missing)
    {
        var today = DateTime.UtcNow.Date.AddDays(stale ? -1 : 0);
        var payload = JsonSerializer.Serialize(new
        {
            timezone = "UTC",
            daily = new
            {
                time = new[] { today.ToString("yyyy-MM-dd"), today.AddDays(1).ToString("yyyy-MM-dd") },
                weather_code = new[] { 61, 0 },
                temperature_2m_min = new[] { 20, 21 },
                temperature_2m_max = new[] { 30, 32 },
                precipitation_probability_max = new[] { 60, 10 },
                precipitation_sum = missing ? new double?[] { null, 0 } : [5, 0],
                wind_speed_10m_max = new[] { 20, 25 },
                wind_gusts_10m_max = new[] { 30, 40 }
            }
        });
        return new HttpClient(new ResponseHandler(payload, HttpStatusCode.OK));
    }

    private sealed class ResponseHandler(string payload, HttpStatusCode status) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(payload) });
    }
}
