using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SoundSight.Api.Tests;

/// <summary>Runs the real API in memory with its own SQLite database file per test class.</summary>
public sealed class TestApp : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"soundsight-test-{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Database:Provider", "Sqlite");
        builder.UseSetting("ConnectionStrings:Default", $"Data Source={_dbPath}");
        builder.UseEnvironment("Testing");
    }

    public async Task<HttpClient> SignedInClient(string email)
    {
        var client = CreateClient();
        var creds = new { email, password = "Passw0rd!" };
        (await client.PostAsJsonAsync("/api/auth/register", creds)).EnsureSuccessStatusCode();
        var login = await client.PostAsJsonAsync("/api/auth/login", creds);
        login.EnsureSuccessStatusCode();
        var token = (await login.Content.ReadFromJsonAsync<TokenResponse>())!.AccessToken;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public static string TokenOf(HttpClient c) => c.DefaultRequestHeaders.Authorization!.Parameter!;

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        try { File.Delete(_dbPath); } catch (IOException) { /* best effort */ }
    }

    private record TokenResponse(string AccessToken);
}

public static class Samples
{
    public static ProfileDto Profile(Guid id, string name = "Home", params AlertRuleDto[] rules) =>
        new(id, name, true, null, null, rules.Length > 0 ? [.. rules] : [Rule("doorbell")]);

    public static AlertRuleDto Rule(string soundId, string priority = "normal", double threshold = 0.4) =>
        new(soundId, true, priority, threshold, 15, 8, "#1d4ed8");

    public static NewEventDto Event(string soundId, Guid? profileId = null, int latencyMs = 1000) =>
        new(soundId, profileId?.ToString(), 0.8, DateTimeOffset.UtcNow, latencyMs);
}
