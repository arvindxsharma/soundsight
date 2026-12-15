using Npgsql;

namespace SoundSight.Api;

/// <summary>Small helpers that let the same build run locally and on hosts such as Render or AWS.</summary>
public static class Hosting
{
    /// <summary>
    /// Hosts often give a URL ("postgresql://user:pass@host:5432/db"); Npgsql wants key=value pairs.
    /// Accepts either form.
    /// </summary>
    public static string NormalizePostgres(string cs)
    {
        if (!cs.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !cs.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
            return cs;

        var uri = new Uri(cs);
        var userInfo = uri.UserInfo.Split(':', 2);
        var b = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
            Database = uri.AbsolutePath.TrimStart('/'),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
        };
        // Render's internal URL has no dot in the host (private network, no TLS); external hosts need TLS.
        if (uri.Host.Contains('.')) b.SslMode = SslMode.Require;
        return b.ConnectionString;
    }

    /// <summary>"soundsight.onrender.com" → "https://soundsight.onrender.com"; strips trailing slashes.</summary>
    public static string[] NormalizeOrigins(IEnumerable<string?> origins) =>
        origins
            .SelectMany(o => (o ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Select(o => o.TrimEnd('/'))
            .Select(o => o.StartsWith("http://") || o.StartsWith("https://") ? o : $"https://{o}")
            .Distinct()
            .ToArray();
}
