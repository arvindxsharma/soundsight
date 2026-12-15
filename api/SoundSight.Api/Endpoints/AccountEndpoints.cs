using Microsoft.AspNetCore.Identity;
using SoundSight.Api.Data;

namespace SoundSight.Api.Endpoints;

public static class AccountEndpoints
{
    public static void MapAccount(this IEndpointRouteBuilder api)
    {
        api.MapGet("/me", (HttpContext http) => new { Id = http.User.UserId(), Email = http.User.Identity?.Name })
            .RequireAuthorization();

        // Right to be forgotten: the database cascades to profiles, rules, custom sounds, events and links.
        api.MapDelete("/me", async (HttpContext http, UserManager<AppUser> users) =>
        {
            var user = await users.FindByIdAsync(http.User.UserId());
            if (user is null) return Results.NotFound();
            var result = await users.DeleteAsync(user);
            return result.Succeeded ? Results.NoContent() : Results.Problem("Could not delete the account.");
        }).RequireAuthorization();
    }
}
