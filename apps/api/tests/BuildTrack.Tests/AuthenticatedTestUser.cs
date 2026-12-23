using BuildTrack.Application.Common.Interfaces;

namespace BuildTrack.Tests;

internal sealed class AuthenticatedTestUser : ICurrentUser
{
    public Guid? UserId { get; } = Guid.NewGuid();
}
