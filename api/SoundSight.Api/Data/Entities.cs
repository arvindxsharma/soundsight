using Microsoft.AspNetCore.Identity;

namespace SoundSight.Api.Data;

// Design rule: there is no audio column anywhere in this schema.
// The server stores settings and what the user sees in History, nothing else.

public class AppUser : IdentityUser
{
    public string? DisplayName { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>Home, Workplace, Sports... Each profile has its own rule for every sound.</summary>
public class Profile
{
    public Guid Id { get; set; }
    public required string UserId { get; set; }
    public required string Name { get; set; }
    public bool IsActive { get; set; }
    public TimeOnly? QuietStart { get; set; }
    public TimeOnly? QuietEnd { get; set; }
    public List<AlertRule> Rules { get; set; } = [];
}

/// <summary>A sound the app can recognise. OwnerUserId is null for built-in sounds.</summary>
public class SoundClass
{
    public required string Id { get; set; } // "doorbell" or "custom_<guid>"
    public string? OwnerUserId { get; set; }
    public required string Name { get; set; }
    public required string Icon { get; set; }
    public string? ModelLabels { get; set; } // YAMNet labels for built-in sounds
    public CustomSoundPrototype? Prototype { get; set; }
}

/// <summary>Few-shot "teach my own sound": the average fingerprint of the user's samples. Numbers only, never audio.</summary>
public class CustomSoundPrototype
{
    public Guid Id { get; set; }
    public required string SoundClassId { get; set; }
    public required float[] Embedding { get; set; }
    public int SampleCount { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class Priorities
{
    public const string Low = "low", Normal = "normal", Critical = "critical";
    public static readonly string[] All = [Low, Normal, Critical];
}

public class AlertRule
{
    public Guid Id { get; set; }
    public Guid ProfileId { get; set; }
    public required string SoundClassId { get; set; }
    public bool Enabled { get; set; }
    public required string Priority { get; set; }
    public double Threshold { get; set; }
    public int DurationS { get; set; }
    public int CooldownS { get; set; }
    public required string Colour { get; set; }
    public string? VibrationPattern { get; set; }
}

public class SoundEvent
{
    public Guid Id { get; set; }
    public required string UserId { get; set; }
    public Guid? ProfileId { get; set; }
    public required string SoundClassId { get; set; }
    public SoundClass? SoundClass { get; set; }
    public double Confidence { get; set; }
    public DateTimeOffset DetectedAt { get; set; }
    public DateTimeOffset? AcknowledgedAt { get; set; }
    public int LatencyMs { get; set; }
    public bool MarkedFalseAlarm { get; set; }
}

public static class LinkStatus
{
    public const string Pending = "pending", Active = "active", Revoked = "revoked";
}

/// <summary>A caregiver link. The owner creates an invite code (consent); the viewer redeems it.</summary>
public class ViewerLink
{
    public Guid Id { get; set; }
    public required string OwnerUserId { get; set; }
    public AppUser? Owner { get; set; }
    public string? ViewerUserId { get; set; }
    public AppUser? Viewer { get; set; }
    public string? InviteCode { get; set; }
    public required string Status { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? RevokedAt { get; set; }
}
