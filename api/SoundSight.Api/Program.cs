using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using SoundSight.Api;
using Microsoft.EntityFrameworkCore;
using SoundSight.Api.Data;
using SoundSight.Api.Endpoints;
using SoundSight.Api.Hubs;
using SoundSight.Api.Services;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

// Hosts like Render tell the app which port to use through $PORT.
if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } port)
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Database: PostgreSQL normally (local or AWS RDS); SQLite is used by the integration tests.
builder.Services.AddDbContext<AppDb>(o =>
{
    var cs = config.GetConnectionString("Default")
        ?? config["DATABASE_URL"]
        ?? throw new InvalidOperationException("Set ConnectionStrings__Default or DATABASE_URL");
    if (config["Database:Provider"] == "Sqlite") o.UseSqlite(cs);
    else o.UseNpgsql(Hosting.NormalizePostgres(cs));
});

// Auth: ASP.NET Core Identity with bearer tokens (register/login endpoints are built in).
builder.Services.AddAuthentication(IdentityConstants.BearerScheme)
    .AddBearerToken(IdentityConstants.BearerScheme, o =>
    {
        o.BearerTokenExpiration = TimeSpan.FromDays(7);
        // Browsers cannot set headers on WebSockets, so SignalR sends the token in the query string.
        o.Events.OnMessageReceived = ctx =>
        {
            var token = ctx.Request.Query["access_token"];
            if (!string.IsNullOrEmpty(token) && ctx.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                ctx.Token = token;
            return Task.CompletedTask;
        };
    });
builder.Services.AddScoped<Microsoft.AspNetCore.Authorization.IAuthorizationHandler, ActiveUserHandler>();
builder.Services.AddAuthorizationBuilder()
    .SetDefaultPolicy(new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder(IdentityConstants.BearerScheme)
        .RequireAuthenticatedUser()
        .AddRequirements(new ActiveUserRequirement())
        .Build());
builder.Services.AddIdentityCore<AppUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.Password.RequiredLength = 8;
    })
    .AddEntityFrameworkStores<AppDb>()
    .AddApiEndpoints();

// Sign-in tokens are encrypted with Data Protection keys. Keeping the keys in the database means tokens
// survive restarts and redeploys (free hosts restart often).
builder.Services.AddDataProtection().SetApplicationName("SoundSight").PersistKeysToDbContext<AppDb>();

builder.Services.AddSignalR();
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();
builder.Services.AddHostedService<RetentionService>();
// The hosted web app is a static site on another address, so the API must allow it by name.
// Set Cors__Origins__0 (or CORS_ORIGINS, comma-separated) to the web app's address.
var origins = Hosting.NormalizeOrigins(
    (config.GetSection("Cors:Origins").Get<string[]>() ?? []).Append(config["CORS_ORIGINS"]));
// If no origin is configured, any site may call the API. That is safe here because sign-in uses a bearer
// token in a header (never cookies), so another site cannot act as the user without the token.
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
{
    if (origins.Length > 0) p.WithOrigins(origins).AllowCredentials();
    else p.AllowAnyOrigin();
    p.AllowAnyHeader().AllowAnyMethod();
}));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDb>();
    if (db.Database.IsSqlite()) db.Database.EnsureCreated();
    else if (config.GetValue("Database:MigrateOnStartup", true)) db.Database.Migrate();
}

app.UseExceptionHandler();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

var api = app.MapGroup("/api");
api.MapGroup("/auth").MapIdentityApi<AppUser>();
api.MapAccount();
api.MapProfiles();
api.MapSounds();
api.MapEvents();
api.MapInsights();
api.MapLinks();
app.MapHub<AlertsHub>("/hubs/alerts");
app.MapHealthChecks("/health");

app.Run();

public partial class Program; // for WebApplicationFactory in tests
