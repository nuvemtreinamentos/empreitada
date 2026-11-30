using BuildTrack.Api.Controllers;
using Microsoft.AspNetCore.Mvc;
using Xunit;

namespace BuildTrack.Tests;

public class HealthControllerTests
{
    [Fact]
    public void HealthCheck_ReturnsHealthyStatus()
    {
        // Arrange
        var controller = new HealthController();

        // Act
        var result = controller.Get() as OkObjectResult;

        // Assert
        Assert.NotNull(result);
        Assert.Equal(200, result.StatusCode);
    }
}
