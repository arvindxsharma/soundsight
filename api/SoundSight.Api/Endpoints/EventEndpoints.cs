using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using SoundSight.Api.Data;
using SoundSight.Api.Hubs;

namespace SoundSight.Api.Endpoints;

public static class EventEndpoints
{
    public static void MapEvents(this IEndpointRouteBuilder api)
    {
        var g = api.MapGroup("/events").RequireAuthorization();

        g.MapGet("/", async (HttpContext http, AppDb db, int? limit, string? soundId) =>
        {
            var userId = http.User.UserId();
            var q = db.Events.Include(e => e.SoundClass).Where(e => e.UserId == userId);
            if (!string.IsNullOrEmpty(soundId)) q = q.Where(e => e.SoundClassId == soundId);
            var take = Math.Clamp(limit ?? 200, 1, 1000);
            var rows = await q.OrderByDescending(e => e.DetectedAt).Take(take).ToListAsync();
            return rows.Select(e => e.ToDto());
        });

        g.MapPost("/", async (NewEventDto dto, HttpContext http, AppDb db, IHubContext<AlertsHub> hub) =>
        {
            var userId = http.User.UserId();
            if (dto.Confidence is < 0 or > 1)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["confidence"] = ["Must be between 0 and 1."] });

            var sound = await db.SoundClasses.FirstOrDefaultAsync(s =>
                s.Id == dto.SoundId && (s.OwnerUserId == null || s.OwnerUserId == userId));
            if (sound is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["soundId"] = ["Unknown sound."] });

            Guid? profileId = Guid.TryParse(dto.ProfileId, out var pid)
                && await db.Profiles.AnyAsync(p => p.Id == pid && p.UserId == userId) ? pid : null;

            var ev = new SoundEvent
            {
                UserId = userId,
                ProfileId = profileId,
                SoundClassId = sound.Id,
                SoundClass = sound,
                Confidence = dto.Confidence,
                DetectedAt = dto.DetectedAt,
                LatencyMs = Math.Clamp(dto.LatencyMs, 0, 60_000),
            };
            db.Events.Add(ev);
            await db.SaveChangesAsync();

            await NotifyViewers(ev, sound, userId, http.User.Identity?.Name ?? "", db, hub);
            return Results.Created($"/api/events/{ev.Id}", ev.ToDto());
        });

        g.MapPatch("/{id:guid}", async (Guid id, EventPatchDto dto, HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var ev = await db.Events.FirstOrDefaultAsync(e => e.Id == id && e.UserId == userId);
            if (ev is null) return Results.NotFound();
            if (dto.Acknowledged == true) ev.AcknowledgedAt ??= DateTimeOffset.UtcNow;
            if (dto.MarkedFalseAlarm is { } f) ev.MarkedFalseAlarm = f;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        g.MapDelete("/{id:guid}", async (Guid id, HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var n = await db.Events.Where(e => e.Id == id && e.UserId == userId).ExecuteDeleteAsync();
            return n == 0 ? Results.NotFound() : Results.NoContent();
        });

        g.MapDelete("/", async (HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            await db.Events.Where(e => e.UserId == userId).ExecuteDeleteAsync();
            return Results.NoContent();
        });
    }

    /// <summary>Pushes the alert to every caregiver with an active link. Only metadata is sent.</summary>
    private static async Task NotifyViewers(
        SoundEvent ev, SoundClass sound, string userId, string ownerEmail, AppDb db, IHubContext<AlertsHub> hub)
    {
        var viewers = await db.ViewerLinks
            .Where(l => l.OwnerUserId == userId && l.Status == LinkStatus.Active && l.ViewerUserId != null)
            .Select(l => l.ViewerUserId!).ToListAsync();
        if (viewers.Count == 0) return;

        // Use the profile the event came from, or the owner's active profile.
        var profileId = ev.ProfileId ?? await db.Profiles
            .Where(p => p.UserId == userId && p.IsActive).Select(p => (Guid?)p.Id).FirstOrDefaultAsync();
        var rule = profileId is null
            ? null
            : await db.AlertRules.FirstOrDefaultAsync(r => r.ProfileId == profileId && r.SoundClassId == sound.Id);

        var alert = new RemoteAlertDto(ownerEmail, sound.Id, sound.Name, rule?.Priority ?? Priorities.Normal,
            rule?.Colour ?? "#1d4ed8", ev.Confidence, ev.DetectedAt);
        await hub.Clients.Users(viewers).SendAsync("alert", alert);
    }
}
