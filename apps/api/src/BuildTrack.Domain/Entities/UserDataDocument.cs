using BuildTrack.Domain.Common;

namespace BuildTrack.Domain.Entities;

public class UserDataDocument : BaseEntity
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public Guid Revision { get; set; } = Guid.NewGuid();
}
