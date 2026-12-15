using Microsoft.EntityFrameworkCore;
using SoundSight.Api.Data;

namespace SoundSight.Api.Endpoints;

public static class SoundEndpoints
{
    public const int EmbeddingLength = 521; // YAMNet class scores

    public static void MapSounds(this IEndpointRouteBuilder api)
    {
        api.MapGet("/sounds", async (AppDb db) =>
            await db.SoundClasses.Where(s => s.OwnerUserId == null)
                .Select(s => new { s.Id, s.Name, s.Icon }).ToListAsync());

        var g = api.MapGroup("/sounds/custom").RequireAuthorization();

        g.MapGet("/", async (HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            return await db.SoundClasses.Where(s => s.OwnerUserId == userId && s.Prototype != null)
                .Select(s => new CustomSoundDto(s.Id, s.Name, s.Icon, s.Prototype!.Embedding, s.Prototype.SampleCount))
                .ToListAsync();
        });

        g.MapPost("/", async (NewCustomSoundDto dto, HttpContext http, AppDb db) =>
        {
            if (string.IsNullOrWhiteSpace(dto.Name) || dto.Name.Length > 40)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["name"] = ["Name must be 1 to 40 characters."] });
            if (dto.Prototype.Length != EmbeddingLength || dto.Prototype.Any(float.IsNaN))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["prototype"] = [$"Expected {EmbeddingLength} numbers."] });
            if (dto.SampleCount is < 1 or > 50)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["sampleCount"] = ["Between 1 and 50 samples."] });

            var userId = http.User.UserId();
            var sound = new SoundClass
            {
                Id = $"custom_{Guid.NewGuid():N}",
                OwnerUserId = userId,
                Name = dto.Name.Trim(),
                Icon = string.IsNullOrEmpty(dto.Icon) ? "🔊" : dto.Icon[..Math.Min(dto.Icon.Length, 16)],
                Prototype = new CustomSoundPrototype
                {
                    SoundClassId = "", // set by EF from the relationship
                    Embedding = dto.Prototype,
                    SampleCount = dto.SampleCount,
                },
            };
            db.SoundClasses.Add(sound);
            await db.SaveChangesAsync();
            return Results.Created($"/api/sounds/custom/{sound.Id}",
                new CustomSoundDto(sound.Id, sound.Name, sound.Icon, dto.Prototype, dto.SampleCount));
        });

        g.MapDelete("/{id}", async (string id, HttpContext http, AppDb db) =>
        {
            var userId = http.User.UserId();
            var deleted = await db.SoundClasses.Where(s => s.Id == id && s.OwnerUserId == userId).ExecuteDeleteAsync();
            return deleted == 0 ? Results.NotFound() : Results.NoContent();
        });
    }
}
