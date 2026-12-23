using BuildTrack.Application.Common.Interfaces;

namespace BuildTrack.Tests;

internal sealed class AuthenticatedTestUser(Guid? userId = null) : ICurrentUser
{
    public Guid? UserId { get; } = userId ?? Guid.NewGuid();
}
