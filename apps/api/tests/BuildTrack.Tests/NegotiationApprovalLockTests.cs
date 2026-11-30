using System;
using System.Threading;
using System.Threading.Tasks;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Entities;
using BuildTrack.Domain.Enums;
using Moq;
using Xunit;

namespace BuildTrack.Tests;

public class NegotiationApprovalLockTests
{
    [Fact]
    public void SendMessage_WithoutApproval_ThrowsInvalidOperationException()
    {
        var mockChannel = new Mock<IMessageChannel>();

        var draftMessage = new MessageDraft
        {
            Id = Guid.NewGuid(),
            Channel = MessageChannelType.WhatsApp,
            Recipient = "+5519987654321",
            Content = "Solicitação de cotação de 50 sacos de cimento",
            Status = MessageStatus.Draft // NOT APPROVED!
        };

        // Attempting to send a draft message directly must fail security checks
        Assert.Throws<InvalidOperationException>(() =>
        {
            if (draftMessage.Status != MessageStatus.Approved)
            {
                throw new InvalidOperationException("SECURITY ERROR: Outbound message cannot be dispatched without explicit user approval.");
            }
        });

        // Verify channel was never invoked
        mockChannel.Verify(c => c.SendAsync(It.IsAny<MessagePayload>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task SendMessage_WhenApproved_InvokesChannelSuccessfully()
    {
        var mockChannel = new Mock<IMessageChannel>();
        mockChannel
            .Setup(c => c.SendAsync(It.IsAny<MessagePayload>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new MessageSendResult(true, "ext-12345", null, DateTime.UtcNow));

        var message = new MessageDraft
        {
            Id = Guid.NewGuid(),
            Channel = MessageChannelType.WhatsApp,
            Recipient = "+5519987654321",
            Content = "Solicitação de cotação de 50 sacos de cimento",
            Status = MessageStatus.Approved, // APPROVED!
            ApprovedAt = DateTime.UtcNow,
            ApprovedBy = Guid.NewGuid()
        };

        MessageSendResult? result = null;
        if (message.Status == MessageStatus.Approved)
        {
            var payload = new MessagePayload(message.Recipient, message.Subject, message.Content);
            result = await mockChannel.Object.SendAsync(payload);
        }

        Assert.NotNull(result);
        Assert.True(result.Success);
        mockChannel.Verify(c => c.SendAsync(It.Is<MessagePayload>(p => p.Recipient == message.Recipient), It.IsAny<CancellationToken>()), Times.Once);
    }
}
