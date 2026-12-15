using System.Globalization;
using System.Security.Claims;
using SoundSight.Api.Data;

namespace SoundSight.Api;

// Request and response shapes. They match web/src/data/types.ts.

public record AlertRuleDto(
    string SoundId, bool Enabled, string Priority, double Threshold, int DurationS, int CooldownS, string Colour);

public record ProfileDto(
    Guid Id, string Name, bool IsActive, string? QuietStart, string? QuietEnd, List<AlertRuleDto> Rules);

public record CustomSoundDto(string Id, string Name, string Icon, float[] Prototype, int SampleCount);

public record NewCustomSoundDto(string Name, string Icon, float[] Prototype, int SampleCount);

public record EventDto(
    Guid Id, string SoundId, string SoundName, Guid? ProfileId, double Confidence, DateTimeOffset DetectedAt,
    DateTimeOffset? AcknowledgedAt, int LatencyMs, bool MarkedFalseAlarm);

public record NewEventDto(
    string SoundId, string? ProfileId, double Confidence, DateTimeOffset DetectedAt, int LatencyMs);

public record EventPatchDto(bool? Acknowledged, bool? MarkedFalseAlarm);

public record InsightsDto(List<PerDayRow> PerDay, List<PerSoundRow> PerSound, List<HourRow> BusiestHours);
public record PerDayRow(string Day, string SoundId, int Count);
public record PerSoundRow(string SoundId, int Total, int FalseAlarms, double FalseAlarmRate, double MedianLatencyMs);
public record HourRow(int Hour, int Count);

public record LinkDto(
    Guid Id, string OwnerEmail, string? ViewerEmail, string? InviteCode, string Status, DateTimeOffset CreatedAt);

public record AcceptLinkDto(string Code);

/// <summary>What a linked caregiver receives in real time. Metadata only.</summary>
public record RemoteAlertDto(
    string OwnerEmail, string SoundId, string SoundName, string Priority, string Colour, double Confidence,
    DateTimeOffset DetectedAt);

public static class Mapping
{
    public static string UserId(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedAccessException();

    public static string? FormatTime(TimeOnly? t) => t?.ToString("HH:mm", CultureInfo.InvariantCulture);

    public static TimeOnly? ParseTime(string? s) =>
        TimeOnly.TryParseExact(s, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var t) ? t : null;

    public static ProfileDto ToDto(this Profile p) => new(
        p.Id, p.Name, p.IsActive, FormatTime(p.QuietStart), FormatTime(p.QuietEnd),
        p.Rules.OrderBy(r => r.SoundClassId)
            .Select(r => new AlertRuleDto(r.SoundClassId, r.Enabled, r.Priority, r.Threshold, r.DurationS, r.CooldownS, r.Colour))
            .ToList());

    public static EventDto ToDto(this SoundEvent e) => new(
        e.Id, e.SoundClassId, e.SoundClass?.Name ?? e.SoundClassId, e.ProfileId, e.Confidence, e.DetectedAt,
        e.AcknowledgedAt, e.LatencyMs, e.MarkedFalseAlarm);

    public static LinkDto ToDto(this ViewerLink l) => new(
        l.Id, l.Owner?.Email ?? "", l.Viewer?.Email, l.Status == LinkStatus.Pending ? l.InviteCode : null, l.Status,
        l.CreatedAt);
}
