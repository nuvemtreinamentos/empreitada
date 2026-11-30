using BuildTrack.Domain.Enums;

namespace BuildTrack.Application.Common.Interfaces;

public record MessagePayload(
    string Recipient, // email address or E.164 phone number
    string? Subject,
    string Content,
    string? TemplateName = null,
    Dictionary<string, string>? TemplateParams = null
);

public record MessageSendResult(
    bool Success,
    string? ExternalMessageId,
    string? ErrorMessage,
    DateTime SentAt
);

public interface IMessageChannel
{
    MessageChannelType ChannelType { get; }
    Task<MessageSendResult> SendAsync(MessagePayload payload, CancellationToken cancellationToken = default);
}
