using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR.Client;
using SoundSight.Api.Endpoints;

namespace SoundSight.Api.Tests;

public class ProfileTests(TestApp app) : IClassFixture<TestApp>
{
    [Fact]
    public async Task Requires_sign_in()
    {
        var res = await app.CreateClient().GetAsync("/api/profiles");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Saves_and_reads_back_a_profile_with_rules_and_quiet_hours()
    {
        var c = await app.SignedInClient("priya@test.local");
        var id = Guid.NewGuid();
        var dto = Samples.Profile(id, "Workplace", Samples.Rule("phone"), Samples.Rule("smoke_alarm", "critical", 0.2))
            with { QuietStart = "12:00", QuietEnd = "13:00" };

        (await c.PutAsJsonAsync($"/api/profiles/{id}", dto)).EnsureSuccessStatusCode();
        var saved = (await c.GetFromJsonAsync<List<ProfileDto>>("/api/profiles"))!.Single();

        Assert.Equal("Workplace", saved.Name);
        Assert.Equal("12:00", saved.QuietStart);
        Assert.Equal(2, saved.Rules.Count);
        Assert.Equal("critical", saved.Rules.Single(r => r.SoundId == "smoke_alarm").Priority);
    }

    [Fact]
    public async Task Rejects_invalid_rules()
    {
        var c = await app.SignedInClient("bad@test.local");
        var id = Guid.NewGuid();
        var dto = Samples.Profile(id, "X", new AlertRuleDto("not_a_sound", true, "loud", 2, 15, 8, "red"));
        var res = await c.PutAsJsonAsync($"/api/profiles/{id}", dto);
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var body = await res.Content.ReadAsStringAsync();
        Assert.Contains("Unknown sound", body);
        Assert.Contains("Threshold", body);
    }

    [Fact]
    public async Task Cannot_overwrite_another_users_profile()
    {
        var owner = await app.SignedInClient("owner@test.local");
        var other = await app.SignedInClient("other@test.local");
        var id = Guid.NewGuid();
        (await owner.PutAsJsonAsync($"/api/profiles/{id}", Samples.Profile(id))).EnsureSuccessStatusCode();
        var res = await other.PutAsJsonAsync($"/api/profiles/{id}", Samples.Profile(id, "Stolen"));
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Only_one_profile_is_active_after_switching()
    {
        var c = await app.SignedInClient("switch@test.local");
        Guid a = Guid.NewGuid(), b = Guid.NewGuid();
        await c.PutAsJsonAsync($"/api/profiles/{a}", Samples.Profile(a, "Home"));
        await c.PutAsJsonAsync($"/api/profiles/{b}", Samples.Profile(b, "Sports"));
        (await c.PostAsync($"/api/profiles/{b}/activate", null)).EnsureSuccessStatusCode();
        var all = (await c.GetFromJsonAsync<List<ProfileDto>>("/api/profiles"))!;
        Assert.Equal(b, all.Single(p => p.IsActive).Id);
    }
}

public class EventTests(TestApp app) : IClassFixture<TestApp>
{
    [Fact]
    public async Task Records_acknowledges_and_deletes_events_for_the_owner_only()
    {
        var frank = await app.SignedInClient("frank@test.local");
        var stranger = await app.SignedInClient("stranger@test.local");

        var created = await (await frank.PostAsJsonAsync("/api/events", Samples.Event("doorbell")))
            .Content.ReadFromJsonAsync<EventDto>();
        Assert.Equal("Doorbell", created!.SoundName);

        Assert.Empty((await stranger.GetFromJsonAsync<List<EventDto>>("/api/events"))!);
        Assert.Equal(HttpStatusCode.NotFound,
            (await stranger.PatchAsJsonAsync($"/api/events/{created.Id}", new EventPatchDto(true, true))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.DeleteAsync($"/api/events/{created.Id}")).StatusCode);

        (await frank.PatchAsJsonAsync($"/api/events/{created.Id}", new EventPatchDto(true, null))).EnsureSuccessStatusCode();
        var list = (await frank.GetFromJsonAsync<List<EventDto>>("/api/events"))!;
        Assert.NotNull(list.Single().AcknowledgedAt);

        (await frank.DeleteAsync("/api/events")).EnsureSuccessStatusCode();
        Assert.Empty((await frank.GetFromJsonAsync<List<EventDto>>("/api/events"))!);
    }

    [Fact]
    public async Task Rejects_unknown_sounds_and_bad_confidence()
    {
        var c = await app.SignedInClient("val@test.local");
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/events", Samples.Event("nope"))).StatusCode);
        var bad = Samples.Event("doorbell") with { Confidence = 1.5 };
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/events", bad)).StatusCode);
    }

    [Fact]
    public async Task Insights_count_false_alarms_and_median_latency()
    {
        var c = await app.SignedInClient("dana@test.local");
        foreach (var ms in new[] { 800, 1000, 1600 })
            await c.PostAsJsonAsync("/api/events", Samples.Event("timer", latencyMs: ms));
        var events = (await c.GetFromJsonAsync<List<EventDto>>("/api/events"))!;
        await c.PatchAsJsonAsync($"/api/events/{events[0].Id}", new EventPatchDto(true, true));

        var insights = (await c.GetFromJsonAsync<InsightsDto>("/api/insights?days=7"))!;
        var timer = insights.PerSound.Single(s => s.SoundId == "timer");
        Assert.Equal(3, timer.Total);
        Assert.Equal(1, timer.FalseAlarms);
        Assert.Equal(1000, timer.MedianLatencyMs);
        Assert.Equal(24, insights.BusiestHours.Count);
    }

    [Fact]
    public async Task Custom_sounds_store_numbers_and_belong_to_one_user()
    {
        var c = await app.SignedInClient("teach@test.local");
        var other = await app.SignedInClient("teach2@test.local");
        var vector = Enumerable.Repeat(0.01f, SoundEndpoints.EmbeddingLength).ToArray();

        var res = await c.PostAsJsonAsync("/api/sounds/custom", new NewCustomSoundDto("My chime", "🎵", vector, 5));
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        var sound = await res.Content.ReadFromJsonAsync<CustomSoundDto>();

        Assert.Single((await c.GetFromJsonAsync<List<CustomSoundDto>>("/api/sounds/custom"))!);
        Assert.Empty((await other.GetFromJsonAsync<List<CustomSoundDto>>("/api/sounds/custom"))!);
        // Another user cannot log events for (or learn about) my sound.
        Assert.Equal(HttpStatusCode.BadRequest,
            (await other.PostAsJsonAsync("/api/events", Samples.Event(sound!.Id))).StatusCode);

        var wrongLength = new NewCustomSoundDto("Bad", "🎵", [1f, 2f], 5);
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/sounds/custom", wrongLength)).StatusCode);
    }

    [Fact]
    public async Task Deleting_the_account_removes_its_history()
    {
        var c = await app.SignedInClient("leaving@test.local");
        await c.PostAsJsonAsync("/api/events", Samples.Event("knock"));
        (await c.DeleteAsync("/api/me")).EnsureSuccessStatusCode();
        // The token has not expired, but the account is gone, so access is refused at once.
        Assert.Equal(HttpStatusCode.Forbidden, (await c.GetAsync("/api/events")).StatusCode);
    }
}

public class CaregiverTests(TestApp app) : IClassFixture<TestApp>
{
    private async Task<HubConnection> ConnectHub(HttpClient client)
    {
        var hub = new HubConnectionBuilder()
            .WithUrl(new Uri(app.Server.BaseAddress, "/hubs/alerts"), o =>
            {
                o.Transports = HttpTransportType.LongPolling; // the in-memory test server has no WebSockets
                o.HttpMessageHandlerFactory = _ => app.Server.CreateHandler();
                o.AccessTokenProvider = () => Task.FromResult<string?>(TestApp.TokenOf(client));
            })
            .Build();
        await hub.StartAsync();
        return hub;
    }

    [Fact]
    public async Task Linked_viewer_gets_alerts_in_real_time_until_the_link_is_revoked()
    {
        var frank = await app.SignedInClient("frank.cg@test.local");
        var dana = await app.SignedInClient("dana.cg@test.local");

        var invite = await (await frank.PostAsync("/api/links/invite", null)).Content.ReadFromJsonAsync<LinkDto>();
        Assert.Equal("pending", invite!.Status);
        var accepted = await dana.PostAsJsonAsync("/api/links/accept", new AcceptLinkDto(invite.InviteCode!));
        accepted.EnsureSuccessStatusCode();

        // Codes are single use.
        var reuse = await dana.PostAsJsonAsync("/api/links/accept", new AcceptLinkDto(invite.InviteCode!));
        Assert.Equal(HttpStatusCode.NotFound, reuse.StatusCode);

        await using var hub = await ConnectHub(dana);
        var received = new TaskCompletionSource<RemoteAlertDto>(TaskCreationOptions.RunContinuationsAsynchronously);
        hub.On<RemoteAlertDto>("alert", a => received.TrySetResult(a));

        await frank.PostAsJsonAsync("/api/events", Samples.Event("doorbell"));
        var alert = await received.Task.WaitAsync(TimeSpan.FromSeconds(10));
        Assert.Equal("Doorbell", alert.SoundName);
        Assert.Equal("frank.cg@test.local", alert.OwnerEmail);

        // Frank removes Dana: no more alerts.
        (await frank.DeleteAsync($"/api/links/{invite.Id}")).EnsureSuccessStatusCode();
        var afterRevoke = new TaskCompletionSource<RemoteAlertDto>(TaskCreationOptions.RunContinuationsAsynchronously);
        hub.Remove("alert");
        hub.On<RemoteAlertDto>("alert", a => afterRevoke.TrySetResult(a));
        await frank.PostAsJsonAsync("/api/events", Samples.Event("doorbell"));
        var got = await Task.WhenAny(afterRevoke.Task, Task.Delay(1500));
        Assert.NotSame(afterRevoke.Task, got);
    }

    [Fact]
    public async Task Cannot_link_to_yourself()
    {
        var c = await app.SignedInClient("self@test.local");
        var invite = await (await c.PostAsync("/api/links/invite", null)).Content.ReadFromJsonAsync<LinkDto>();
        var res = await c.PostAsJsonAsync("/api/links/accept", new AcceptLinkDto(invite!.InviteCode!));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }
}

public class MedianTests
{
    [Theory]
    [InlineData(new double[] { }, 0)]
    [InlineData(new double[] { 5 }, 5)]
    [InlineData(new double[] { 3, 1, 2 }, 2)]
    [InlineData(new double[] { 4, 1, 2, 3 }, 2.5)]
    public void Median_handles_odd_even_and_empty(double[] values, double expected) =>
        Assert.Equal(expected, InsightEndpoints.Median(values));
}
