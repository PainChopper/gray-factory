using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>The web host of the board: two read-only routes and the built page.</summary>
public static class BoardHost
{
    public const string SnapshotRoute = "/api/board";
    public const string DocumentsRoute = "/api/tickets/{ticketId}/documents";

    /// <summary>
    /// Builds the host. It listens on <paramref name="url"/> (a loopback address), serves the files of
    /// <paramref name="webRoot"/>, answers <c>GET /api/board</c> with the snapshot of <paramref name="reader"/> and
    /// <c>GET /api/tickets/{ticketId}/documents</c> with the ticket and report files under <c>MAIL/</c> of <paramref name="runtimeRoot"/>.
    /// </summary>
    public static WebApplication Build(
        ITrackingReader reader, string databasePath, string runtimeRoot, string webRoot, string url, TimeProvider timeProvider)
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(new WebApplicationOptions { WebRootPath = webRoot });
        builder.WebHost.UseUrls(url);
        builder.Services.AddSingleton(new BoardSnapshotReader(reader, timeProvider, databasePath));
        builder.Services.AddSingleton(new TicketDocumentReader(reader, runtimeRoot));

        WebApplication app = builder.Build();
        app.UseDefaultFiles();
        app.UseStaticFiles();
        app.MapGet(SnapshotRoute, (BoardSnapshotReader snapshots) => snapshots.Read());
        app.MapGet(DocumentsRoute, (string ticketId, TicketDocumentReader documents) =>
        {
            DocumentsResult result = documents.Read(ticketId);
            return result.Outcome switch
            {
                DocumentsOutcome.Found => Results.Ok(result.Documents),
                DocumentsOutcome.InvalidId => Results.BadRequest(new { error = "The ticket number is T and four digits." }),
                _ => Results.NotFound(new { error = "No such ticket." }),
            };
        });
        return app;
    }
}
