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
        _logger.LogWarning("Email delivery is unavailable: no provider is configured.");
        return Task.FromResult(new MessageSendResult(
            Success: false,
            ExternalMessageId: null,
            ErrorMessage: "Envio de e-mail indisponível: provedor não configurado.",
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
        _logger.LogWarning("WhatsApp delivery is unavailable: no provider is configured.");
        return Task.FromResult(new MessageSendResult(
            Success: false,
            ExternalMessageId: null,
            ErrorMessage: "Envio de WhatsApp indisponível: provedor não configurado.",
            SentAt: default
        ));
    }
}
