using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SoundSight.Api.Data.Migrations
{
    /// <summary>
    /// SQL for the insights dashboard (PostgreSQL).
    /// sound_stats(user, since) is a SQL function (a parameterised view): totals, false alarms and median latency per sound for a period.
    /// </summary>
    public partial class _20261215201402_AddInsightViews : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE FUNCTION sound_stats(p_user text, p_since timestamptz)
                RETURNS TABLE (sound_id text, total int, false_alarms int, median_latency_ms double precision)
                LANGUAGE sql STABLE AS $$
                    SELECT e."SoundClassId",
                           count(*)::int,
                           count(*) FILTER (WHERE e."MarkedFalseAlarm")::int,
                           percentile_cont(0.5) WITHIN GROUP (ORDER BY e."LatencyMs")
                    FROM events e
                    WHERE e."UserId" = p_user AND e."DetectedAt" >= p_since
                    GROUP BY e."SoundClassId"
                    ORDER BY count(*) DESC
                $$;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS sound_stats(text, timestamptz);");
        }
    }
}
