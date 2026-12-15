using Microsoft.EntityFrameworkCore;
using SoundSight.Api.Data;

namespace SoundSight.Api.Endpoints;

/// <summary>
/// Dashboard numbers for caregivers and job coaches. On PostgreSQL these come from SQL
/// (views + percentile_cont, see the AddInsightViews migration). Other providers use a LINQ fallback.
/// </summary>
public static class InsightEndpoints
{
    public static void MapInsights(this IEndpointRouteBuilder api)
    {
        api.MapGet("/insights", async (HttpContext http, AppDb db, int? days, string? tz) =>
        {
            var userId = http.User.UserId();
            var since = DateTimeOffset.UtcNow.AddDays(-Math.Clamp(days ?? 7, 1, 365));
            var zone = ValidZone(tz);
            return db.Database.IsNpgsql()
                ? await FromSql(db, userId, since, zone)
                : await FromLinq(db, userId, since);
        }).RequireAuthorization();
    }

    private static string ValidZone(string? tz)
    {
        if (string.IsNullOrEmpty(tz)) return "UTC";
        return TimeZoneInfo.TryFindSystemTimeZoneById(tz, out _) ? tz : "UTC";
    }

    private record DayRow(DateOnly Day, string SoundId, int Count);
    private record SoundRow(string SoundId, int Total, int FalseAlarms, double MedianLatencyMs);
    private record HourCount(int Hour, int Count);

    private static async Task<InsightsDto> FromSql(AppDb db, string userId, DateTimeOffset since, string tz)
    {
        // All queries are parameterised (FormattableString), so user input never becomes SQL text.
        var perDay = await db.Database.SqlQuery<DayRow>($"""
            SELECT (e."DetectedAt" AT TIME ZONE {tz})::date AS "Day", e."SoundClassId" AS "SoundId", count(*)::int AS "Count"
            FROM events e
            WHERE e."UserId" = {userId} AND e."DetectedAt" >= {since}
            GROUP BY 1, 2
            ORDER BY 1
            """).ToListAsync();

        var perSound = await db.Database.SqlQuery<SoundRow>($"""
            SELECT s.sound_id AS "SoundId", s.total AS "Total", s.false_alarms AS "FalseAlarms",
                   s.median_latency_ms AS "MedianLatencyMs"
            FROM sound_stats({userId}, {since}) s
            """).ToListAsync();

        var hours = await db.Database.SqlQuery<HourCount>($"""
            SELECT extract(hour FROM e."DetectedAt" AT TIME ZONE {tz})::int AS "Hour", count(*)::int AS "Count"
            FROM events e
            WHERE e."UserId" = {userId} AND e."DetectedAt" >= {since}
            GROUP BY 1
            """).ToListAsync();

        return Build(
            perDay.Select(d => new PerDayRow(d.Day.ToString("yyyy-MM-dd"), d.SoundId, d.Count)),
            perSound.Select(s => new PerSoundRow(s.SoundId, s.Total, s.FalseAlarms,
                s.Total == 0 ? 0 : (double)s.FalseAlarms / s.Total, s.MedianLatencyMs)),
            hours.Select(h => (h.Hour, h.Count)));
    }

    private static async Task<InsightsDto> FromLinq(AppDb db, string userId, DateTimeOffset since)
    {
        var events = (await db.Events.Where(e => e.UserId == userId).ToListAsync())
            .Where(e => e.DetectedAt >= since).ToList();
        return Build(
            events.GroupBy(e => (Day: e.DetectedAt.UtcDateTime.ToString("yyyy-MM-dd"), e.SoundClassId))
                .Select(g => new PerDayRow(g.Key.Day, g.Key.SoundClassId, g.Count())),
            events.GroupBy(e => e.SoundClassId).Select(g =>
            {
                var falseAlarms = g.Count(e => e.MarkedFalseAlarm);
                return new PerSoundRow(g.Key, g.Count(), falseAlarms, (double)falseAlarms / g.Count(),
                    Median(g.Select(e => (double)e.LatencyMs)));
            }),
            events.GroupBy(e => e.DetectedAt.UtcDateTime.Hour).Select(g => (g.Key, g.Count())));
    }

    private static InsightsDto Build(
        IEnumerable<PerDayRow> perDay, IEnumerable<PerSoundRow> perSound, IEnumerable<(int Hour, int Count)> hours)
    {
        var byHour = hours.ToDictionary(h => h.Hour, h => h.Count);
        return new InsightsDto(perDay.ToList(), perSound.ToList(),
            Enumerable.Range(0, 24).Select(h => new HourRow(h, byHour.GetValueOrDefault(h))).ToList());
    }

    public static double Median(IEnumerable<double> values)
    {
        var s = values.Order().ToArray();
        if (s.Length == 0) return 0;
        var mid = s.Length / 2;
        return s.Length % 2 == 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    }
}
