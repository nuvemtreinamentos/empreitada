using System.Security.Claims;
using BuildTrack.Application.Common.Interfaces;
using Microsoft.AspNetCore.Http;

namespace BuildTrack.Infrastructure.Security;

public sealed class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public Guid? UserId => accessor.HttpContext?.User.Identity?.IsAuthenticated == true
        && Guid.TryParse(accessor.HttpContext.User.FindFirstValue("sub"), out var id) ? id : null;
}
