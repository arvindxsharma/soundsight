using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using SoundSight.Api.Data;

namespace SoundSight.Api.Endpoints;

public static partial class ProfileEndpoints
{
    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex ColourRegex();

    public static void MapProfiles(this IEndpointRouteBuilder api)
    {
        var g = api.MapGroup("/profiles").RequireAuthorization();

        g.MapGet("/", async (HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var profiles = await db.Profiles.Include(p => p.Rules)
                .Where(p => p.UserId == userId).OrderBy(p => p.Name).ToListAsync();
            return profiles.Select(p => p.ToDto());
        });

        // Upsert: the client creates the default profiles on first sign-in, then saves changes here.
        g.MapPut("/{id:guid}", async (Guid id, ProfileDto dto, HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var errors = await Validate(dto, userId, db);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            var profile = await db.Profiles.Include(p => p.Rules).FirstOrDefaultAsync(p => p.Id == id);
            if (profile is not null && profile.UserId != userId) return Results.NotFound();

            if (profile is null)
            {
                var hasActive = await db.Profiles.AnyAsync(p => p.UserId == userId && p.IsActive);
                profile = new Profile { Id = id, UserId = userId, Name = dto.Name, IsActive = dto.IsActive && !hasActive };
                db.Profiles.Add(profile);
            }

            profile.Name = dto.Name.Trim();
            profile.QuietStart = Mapping.ParseTime(dto.QuietStart);
            profile.QuietEnd = Mapping.ParseTime(dto.QuietEnd);

            foreach (var r in dto.Rules)
            {
                var rule = profile.Rules.FirstOrDefault(x => x.SoundClassId == r.SoundId);
                if (rule is null)
                {
                    rule = new AlertRule { SoundClassId = r.SoundId, Priority = r.Priority, Colour = r.Colour };
                    profile.Rules.Add(rule);
                }
                rule.Enabled = r.Enabled;
                rule.Priority = r.Priority;
                rule.Threshold = r.Threshold;
                rule.DurationS = r.DurationS;
                rule.CooldownS = r.CooldownS;
                rule.Colour = r.Colour;
            }

            await db.SaveChangesAsync();
            return Results.Ok(profile.ToDto());
        });

        g.MapPost("/{id:guid}/activate", async (Guid id, HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var profiles = await db.Profiles.Where(p => p.UserId == userId).ToListAsync();
            if (profiles.All(p => p.Id != id)) return Results.NotFound();
            foreach (var p in profiles) p.IsActive = p.Id == id;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static async Task<Dictionary<string, string[]>> Validate(ProfileDto dto, string userId, AppDb db)
    {
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(dto.Name) || dto.Name.Length > 60)
            errors["name"] = ["Name must be 1 to 60 characters."];
        if (dto.QuietStart is not null && Mapping.ParseTime(dto.QuietStart) is null)
            errors["quietStart"] = ["Use HH:mm."];
        if (dto.QuietEnd is not null && Mapping.ParseTime(dto.QuietEnd) is null)
            errors["quietEnd"] = ["Use HH:mm."];

        var ids = dto.Rules.Select(r => r.SoundId).Distinct().ToList();
        var visible = await db.SoundClasses
            .Where(s => ids.Contains(s.Id) && (s.OwnerUserId == null || s.OwnerUserId == userId))
            .Select(s => s.Id).ToListAsync();
        foreach (var r in dto.Rules)
        {
            var problems = new List<string>();
            if (!visible.Contains(r.SoundId)) problems.Add("Unknown sound.");
            if (!Priorities.All.Contains(r.Priority)) problems.Add("Priority must be low, normal or critical.");
            if (r.Threshold is < 0 or > 1) problems.Add("Threshold must be between 0 and 1.");
            if (r.DurationS is < 0 or > 600 || r.CooldownS is < 0 or > 3600) problems.Add("Duration or cooldown out of range.");
            if (!ColourRegex().IsMatch(r.Colour)) problems.Add("Colour must look like #1d4ed8.");
            if (problems.Count > 0) errors[$"rules.{r.SoundId}"] = [.. problems];
        }
        if (ids.Count != dto.Rules.Count) errors["rules"] = ["Each sound can appear only once."];
        return errors;
    }
}
