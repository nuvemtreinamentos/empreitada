using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Infrastructure.Services.Messaging;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace BuildTrack.Tests;

public class MessageChannelAvailabilityTests
{
    [Fact]
    public async Task UnconfiguredChannels_DoNotClaimMessagesWereSent()
    {
        var config = new ConfigurationBuilder().Build();
        IMessageChannel[] channels =
        [
            new EmailMessageChannel(NullLogger<EmailMessageChannel>.Instance, config),
            new WhatsAppMessageChannel(NullLogger<WhatsAppMessageChannel>.Instance, config)
        ];
        foreach (var channel in channels)
        {
            var result = await channel.SendAsync(new MessagePayload("recipient", null, "content"));
            Assert.False(result.Success);
            Assert.Null(result.ExternalMessageId);
            Assert.NotEmpty(result.ErrorMessage!);
        }
    }
}
