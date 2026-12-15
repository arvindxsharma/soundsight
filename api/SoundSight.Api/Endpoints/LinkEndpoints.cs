using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using SoundSight.Api.Data;

namespace SoundSight.Api.Endpoints;

/// <summary>
/// Caregiver links. Consent model: only the person who owns the alerts can create an invite code,
/// a code works once, and either side can end the link at any time.
/// </summary>
public static class LinkEndpoints
{
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I to avoid mistakes

    public static void MapLinks(this IEndpointRouteBuilder api)
    {
        var g = api.MapGroup("/links").RequireAuthorization();

        g.MapGet("/", async (HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var links = await db.ViewerLinks.Include(l => l.Owner).Include(l => l.Viewer)
                .Where(l => (l.OwnerUserId == userId || l.ViewerUserId == userId) && l.Status != LinkStatus.Revoked)
                .OrderByDescending(l => l.CreatedAt).ToListAsync();
            return new
            {
                AsOwner = links.Where(l => l.OwnerUserId == userId).Select(l => l.ToDto()),
                AsViewer = links.Where(l => l.ViewerUserId == userId).Select(l => l.ToDto()),
            };
        });

        g.MapPost("/invite", async (HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var link = new ViewerLink
            {
                OwnerUserId = userId,
                InviteCode = RandomNumberGenerator.GetString(CodeAlphabet, 8),
                Status = LinkStatus.Pending,
            };
            db.ViewerLinks.Add(link);
            await db.SaveChangesAsync();
            await db.Entry(link).Reference(l => l.Owner).LoadAsync();
            return Results.Ok(link.ToDto());
        });

        g.MapPost("/accept", async (AcceptLinkDto dto, HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var code = dto.Code.Trim().ToUpperInvariant();
            var link = await db.ViewerLinks.Include(l => l.Owner)
                .FirstOrDefaultAsync(l => l.InviteCode == code && l.Status == LinkStatus.Pending);
            if (link is null) return Results.Problem("That code is not valid or was already used.", statusCode: 404);
            if (link.OwnerUserId == userId) return Results.Problem("You cannot link to yourself.", statusCode: 400);

            link.ViewerUserId = userId;
            link.Status = LinkStatus.Active;
            link.InviteCode = null; // single use
            await db.SaveChangesAsync();
            await db.Entry(link).Reference(l => l.Viewer).LoadAsync();
            return Results.Ok(link.ToDto());
        });

        g.MapDelete("/{id:guid}", async (Guid id, HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var link = await db.ViewerLinks.FirstOrDefaultAsync(l =>
                l.Id == id && (l.OwnerUserId == userId || l.ViewerUserId == userId));
            if (link is null) return Results.NotFound();
            link.Status = LinkStatus.Revoked;
            link.InviteCode = null;
            link.RevokedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }
}
