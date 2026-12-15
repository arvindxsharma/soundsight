using Npgsql;

namespace SoundSight.Api.Tests;

public class HostingTests
{
    [Fact]
    public void Converts_an_internal_database_url_without_tls()
    {
        var cs = Hosting.NormalizePostgres("postgresql://sound_user:p%40ss@dpg-abc123-a/soundsight");
        var b = new NpgsqlConnectionStringBuilder(cs);
        Assert.Equal("dpg-abc123-a", b.Host);
        Assert.Equal(5432, b.Port);
        Assert.Equal("soundsight", b.Database);
        Assert.Equal("sound_user", b.Username);
        Assert.Equal("p@ss", b.Password);
        Assert.NotEqual(SslMode.Require, b.SslMode);
    }

    [Fact]
    public void Requires_tls_for_an_external_database_url()
    {
        var b = new NpgsqlConnectionStringBuilder(
            Hosting.NormalizePostgres("postgres://u:p@dpg-abc.oregon-postgres.render.com:5433/db"));
        Assert.Equal(5433, b.Port);
        Assert.Equal(SslMode.Require, b.SslMode);
    }

    [Fact]
    public void Leaves_a_normal_connection_string_alone()
    {
        const string cs = "Host=localhost;Port=5433;Database=soundsight";
        Assert.Equal(cs, Hosting.NormalizePostgres(cs));
    }

    [Fact]
    public void Normalizes_cors_origins()
    {
        var o = Hosting.NormalizeOrigins(["soundsight.onrender.com", "http://localhost:5173/", null, "a.com, b.com"]);
        Assert.Equal(
            ["https://soundsight.onrender.com", "http://localhost:5173", "https://a.com", "https://b.com"], o);
    }
}
