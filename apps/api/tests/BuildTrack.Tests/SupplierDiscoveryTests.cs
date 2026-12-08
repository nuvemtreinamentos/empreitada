using System.Net;
using System.Text;
using BuildTrack.Api.Controllers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace BuildTrack.Tests;

public class SupplierDiscoveryTests
{
    private sealed class Handler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(respond(request));
    }

    private static SuppliersController Controller(Func<HttpRequestMessage, HttpResponseMessage> respond)
    {
        var factory = new Mock<IHttpClientFactory>();
        factory.Setup(f => f.CreateClient("OpenStreetMap")).Returns(new HttpClient(new Handler(respond)));
        return new SuppliersController(factory.Object, NullLogger<SuppliersController>.Instance);
    }

    private static HttpResponseMessage Json(string content) => new(HttpStatusCode.OK)
    {
        Content = new StringContent(content, Encoding.UTF8, "application/json")
    };

    [Fact]
    public async Task Discovery_ReturnsOnlyMappedDataAndFiltersByRadiusAndKeyword()
    {
        var controller = Controller(request => request.RequestUri!.Host == "nominatim.openstreetmap.org"
            ? Json("""[{"lat":"-22.9","lon":"-47.0"}]""")
            : Json("""
                {"elements":[
                {"type":"node","id":123,"lat":-22.901,"lon":-47.0,"tags":{"name":"Loja Real","shop":"hardware","phone":"1234"}},
                {"type":"node","id":456,"lat":-23.9,"lon":-47.0,"tags":{"name":"Loja Longe","shop":"hardware","phone":"5678"}},
                {"type":"node","id":789,"lat":-22.901,"lon":-47.0,"tags":{"name":"Outro","shop":"hardware"}}
                ]}
                """));

        var response = await controller.DiscoverSuppliers(new() { City = "Campinas", State = "SP", RadiusKm = 5, Keywords = "Loja" }, default);
        var suppliers = Assert.IsType<List<DiscoveredSupplierDto>>(Assert.IsType<OkObjectResult>(response.Result).Value);
        var supplier = Assert.Single(suppliers);
        Assert.Equal("osm-node-123", supplier.Id);
        Assert.Equal("Telefone", supplier.ContactChannel);
        Assert.Equal("1234", supplier.Contact);
        Assert.Equal(0, supplier.LeadTimeDays);
        Assert.Equal("", supplier.PaymentTerms);
        Assert.Null(supplier.Address);
    }

    [Fact]
    public async Task Discovery_WhenProviderFails_ReturnsErrorRatherThanFabricatedData()
    {
        var controller = Controller(_ => new HttpResponseMessage(HttpStatusCode.ServiceUnavailable));
        var response = await controller.DiscoverSuppliers(new() { City = "Campinas", State = "SP" }, default);
        Assert.Equal(502, Assert.IsType<ObjectResult>(response.Result).StatusCode);
    }

    [Fact]
    public async Task Discovery_RejectsUnsupportedCategory()
    {
        var controller = Controller(_ => throw new Exception("Unexpected network request"));
        var response = await controller.DiscoverSuppliers(new() { City = "Campinas", State = "SP", Category = "Serviços & Empreitada" }, default);
        Assert.IsType<BadRequestObjectResult>(response.Result);
    }
}
