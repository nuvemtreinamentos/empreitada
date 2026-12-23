using BuildTrack.Domain.Common;

namespace BuildTrack.Domain.Entities;

public class LegacyQuarantine : BaseEntity
{
    public Guid SubmitterUserId { get; set; }
    public string SourceKey { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string ContentHash { get; set; } = string.Empty;
}
