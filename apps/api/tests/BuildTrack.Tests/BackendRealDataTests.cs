using BuildTrack.Api.Controllers;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Contracts;
using BuildTrack.Application.UserData;
using BuildTrack.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using BuildTrack.Domain.Enums;
using BuildTrack.Infrastructure.Services.Messaging;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace BuildTrack.Tests;

public class BackendRealDataTests
{
    private sealed class TestUser(Guid? id) : ICurrentUser
    {
        public Guid? UserId => id;
    }

    [Fact]
    public async Task ContractForSameProjectIsVisibleOnlyToItsCreator()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var user = new TestUser(Guid.NewGuid());
        var other = new TestUser(Guid.NewGuid());
        using var ownerContext = new ApplicationDbContext(options, user);
        using var otherContext = new ApplicationDbContext(options, other);
        var owner = new ContractService(new UserDataRepository(ownerContext), user);
        var otherUser = new ContractService(new UserDataRepository(otherContext), other);
        var projectId = Guid.NewGuid();
        var contract = await owner.GenerateContractAsync(new GenerateContractRequest(
            ProjectId: projectId,
            ContractorName: "Contractor supplied by owner",
            ContractorCnpjCpf: "Owner-supplied contractor document",
            ContractorCreaCau: "Owner-supplied registration",
            ClientName: "Client supplied by owner",
            ClientCpf: "Owner-supplied client document",
            ClientPhone: null,
            ClientEmail: null,
            TotalValue: 125000m,
            TotalAreaM2: 85m,
            FloorsCount: 1,
            Address: "Owner-supplied project address",
            Typology: "Owner-supplied typology"));

        Assert.Null(await otherUser.GetContractByProjectAsync(projectId));
        var ownedContract = await owner.GetContractByProjectAsync(projectId);
        Assert.NotNull(ownedContract);
        Assert.Equal(contract.Id, ownedContract.Id);
        Assert.Equal("Client supplied by owner", ownedContract.ClientName);
        using var freshContext = new ApplicationDbContext(options, user);
        var freshService = new ContractService(new UserDataRepository(freshContext), user);
        Assert.Equal(contract.Id, (await freshService.GetContractByProjectAsync(projectId))!.Id);
    }

    [Theory]
    [InlineData(MessageChannelType.Email)]
    [InlineData(MessageChannelType.WhatsApp)]
    public async Task MissingMessageTransportReturnsFailureWithoutDeliveryEvidence(MessageChannelType channelType)
    {
        var configuration = new ConfigurationBuilder().Build();
        IMessageChannel channel = channelType switch
        {
            MessageChannelType.Email => new EmailMessageChannel(
                NullLogger<EmailMessageChannel>.Instance, configuration),
            MessageChannelType.WhatsApp => new WhatsAppMessageChannel(
                NullLogger<WhatsAppMessageChannel>.Instance, configuration),
            _ => throw new ArgumentOutOfRangeException(nameof(channelType))
        };
        var recipient = channelType == MessageChannelType.Email
            ? "recipient@example.test" : "+5511999999999";

        var result = await channel.SendAsync(new MessagePayload(
            Recipient: recipient, Subject: "Request", Content: "User-approved message"));

        Assert.False(result.Success);
        Assert.Null(result.ExternalMessageId);
        Assert.False(string.IsNullOrWhiteSpace(result.ErrorMessage));
        Assert.Equal(default(DateTime), result.SentAt);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("specialty with no directory match")]
    public void SupplierDiscoveryWithoutProviderReturnsUnavailableInsteadOfCatalog(string? keywords)
    {
        var serviceCollection = new ServiceCollection();
        serviceCollection.AddLogging();
        serviceCollection.AddControllers();
        using var services = serviceCollection.BuildServiceProvider();
        var controller = new SuppliersController(null!)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { RequestServices = services }
            }
        };

        var response = controller.DiscoverSuppliers(new SupplierDiscoveryRequest
        {
            City = "Campinas",
            State = "SP",
            Keywords = keywords
        });

        var result = Assert.IsType<ObjectResult>(response.Result);
        Assert.Equal(StatusCodes.Status503ServiceUnavailable, result.StatusCode);
        var problem = Assert.IsType<ProblemDetails>(result.Value);
        Assert.Equal(StatusCodes.Status503ServiceUnavailable, problem.Status);
        Assert.False(string.IsNullOrWhiteSpace(problem.Detail));
    }
}
