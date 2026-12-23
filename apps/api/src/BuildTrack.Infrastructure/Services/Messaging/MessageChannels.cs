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
        cancellationToken.ThrowIfCancellationRequested();
        _logger.LogWarning("Email dispatch unavailable: no transport is implemented");
        return Task.FromResult(new MessageSendResult(
            Success: false,
            ExternalMessageId: null,
            ErrorMessage: "Email transport is unavailable. No message was sent.",
            SentAt: default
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
        cancellationToken.ThrowIfCancellationRequested();
        _logger.LogWarning("WhatsApp dispatch unavailable: no transport is implemented");
        return Task.FromResult(new MessageSendResult(
            Success: false,
            ExternalMessageId: null,
            ErrorMessage: "WhatsApp transport is unavailable. No message was sent.",
            SentAt: default
        ));
    }
}
