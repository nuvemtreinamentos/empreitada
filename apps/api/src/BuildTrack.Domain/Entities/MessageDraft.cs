using BuildTrack.Domain.Common;
using BuildTrack.Domain.Enums;

namespace BuildTrack.Domain.Entities;

public class MessageDraft : BaseEntity
{
    public Guid ProjectId { get; set; }
    public Project? Project { get; set; }
    public Guid? SupplierId { get; set; }
    public Supplier? Supplier { get; set; }
    public MessageChannelType Channel { get; set; }
    public string Recipient { get; set; } = string.Empty;
    public string? Subject { get; set; }
    public string Content { get; set; } = string.Empty;
    public string? TemplateName { get; set; }
    public string? TemplateParamsJson { get; set; }
    public MessageStatus Status { get; set; } = MessageStatus.Draft;
    public Guid? ApprovedBy { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? SentAt { get; set; }
    public string? ExternalMessageId { get; set; }
    public string? ErrorLog { get; set; }
}
