using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using SoundSight.Api.Data;

namespace SoundSight.Api.Services;

/// <summary>
/// Bearer tokens stay valid until they expire. This check makes sure the account still exists,
/// so a deleted account (right to be forgotten) loses access at once.
/// </summary>
public class ActiveUserRequirement : IAuthorizationRequirement;

public class ActiveUserHandler(UserManager<AppUser> users) : AuthorizationHandler<ActiveUserRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, ActiveUserRequirement requirement)
    {
        var user = await users.GetUserAsync(context.User);
        if (user is not null) context.Succeed(requirement);
    }
}
