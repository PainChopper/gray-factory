using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>The web host of the board: one read-only route and the built page.</summary>
public static class BoardHost
{
    public const string SnapshotRoute = "/api/board";

    /// <summary>
    /// Builds the host. It listens on <paramref name="url"/> (a loopback address), serves the files of
    /// <paramref name="webRoot"/> and answers <c>GET /api/board</c> with the snapshot of <paramref name="reader"/>.
    /// </summary>
    public static WebApplication Build(ITrackingReader reader, string databasePath, string webRoot, string url, TimeProvider timeProvider)
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(new WebApplicationOptions { WebRootPath = webRoot });
        builder.WebHost.UseUrls(url);
        builder.Services.AddSingleton(new BoardSnapshotReader(reader, timeProvider, databasePath));

        WebApplication app = builder.Build();
        app.UseDefaultFiles();
        app.UseStaticFiles();
        app.MapGet(SnapshotRoute, (BoardSnapshotReader snapshots) => snapshots.Read());
        return app;
    }
}
