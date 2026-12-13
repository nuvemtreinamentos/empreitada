using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Domain.Enums;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Infrastructure.Services.Messaging;

public class EmailMessageChannel : IMessageChannel
{
    private readonly ILogger<EmailMessageChannel> _logger;
    private readonly IConfiguration _configuration;

    public MessageChannelType ChannelType => MessageChannelType.Email;

    public EmailMessageChannel(ILogger<EmailMessageChannel> logger, IConfiguration configuration)
    {
        _logger = logger;
        _configuration = configuration;
    }

    public Task<MessageSendResult> SendAsync(MessagePayload payload, CancellationToken cancellationToken = default)
    {
        _logger.LogInformation("Sending Email to {Recipient}: {Subject}", payload.Recipient, payload.Subject);
        
        // Simulating SMTP / Resend dispatch
        var msgId = $"email-{Guid.NewGuid():N}";
        return Task.FromResult(new MessageSendResult(
            Success: true,
            ExternalMessageId: msgId,
            ErrorMessage: null,
            SentAt: DateTime.UtcNow
        ));
    }
}

public class WhatsAppMessageChannel : IMessageChannel
{
    private readonly ILogger<WhatsAppMessageChannel> _logger;
    private readonly IConfiguration _configuration;

    public MessageChannelType ChannelType => MessageChannelType.WhatsApp;

    public WhatsAppMessageChannel(ILogger<WhatsAppMessageChannel> logger, IConfiguration configuration)
    {
        _logger = logger;
        _configuration = configuration;
    }

    public Task<MessageSendResult> SendAsync(MessagePayload payload, CancellationToken cancellationToken = default)
    {
        _logger.LogInformation("Sending WhatsApp Business template message to {Recipient}", payload.Recipient);

        // Simulating WhatsApp Business Cloud API dispatch
        var wamid = $"wamid.HBgL{Guid.NewGuid():N}";
        return Task.FromResult(new MessageSendResult(
            Success: true,
            ExternalMessageId: wamid,
            ErrorMessage: null,
            SentAt: DateTime.UtcNow
        ));
    }
}
