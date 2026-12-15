using Microsoft.EntityFrameworkCore;
using SoundSight.Api.Data;

namespace SoundSight.Api.Services;

/// <summary>Deletes history older than Retention:Days (default 90). Keeping less data is a privacy feature.</summary>
public class RetentionService(IServiceScopeFactory scopes, IConfiguration config, ILogger<RetentionService> log)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        var days = config.GetValue("Retention:Days", 90);
        using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDb>();
                var cutoff = DateTimeOffset.UtcNow.AddDays(-days);
                var n = await db.Events.Where(e => e.DetectedAt < cutoff).ExecuteDeleteAsync(stop);
                if (n > 0) log.LogInformation("Retention: deleted {Count} events older than {Days} days", n, days);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogWarning(ex, "Retention job failed; will retry");
            }
        } while (await timer.WaitForNextTickAsync(stop));
    }
}
