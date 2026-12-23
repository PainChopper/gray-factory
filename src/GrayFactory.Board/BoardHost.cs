using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>The web host of the board: three read-only routes and the built page.</summary>
public static class BoardHost
{
    public const string SnapshotRoute = "/api/board";
    public const string DocumentsRoute = "/api/tickets/{ticketId}/documents";
    public const string RuntimeFileRoute = "/api/runtime-file";

    /// <summary>
    /// Builds the host. It listens on <paramref name="url"/> (a loopback address), serves the files of
    /// <paramref name="webRoot"/>, answers <c>GET /api/board</c> with the snapshot of <paramref name="reader"/>,
    /// <c>GET /api/tickets/{ticketId}/documents</c> with the ticket and report files under <c>MAIL/</c> of <paramref name="runtimeRoot"/>,
    /// and <c>GET /api/runtime-file</c> with read-only image files inside <paramref name="runtimeRoot"/>.
    /// </summary>
    public static WebApplication Build(
        ITrackingReader reader, string databasePath, string runtimeRoot, string webRoot, string url, TimeProvider timeProvider)
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(new WebApplicationOptions { WebRootPath = webRoot });
        builder.WebHost.UseUrls(url);
        builder.Services.AddSingleton(sp => new BoardSnapshotReader(
            reader,
            timeProvider,
            databasePath,
            new TicketLinkIndex(runtimeRoot, sp.GetRequiredService<ILogger<TicketLinkIndex>>()),
            new ReportSectionIndex(runtimeRoot, sp.GetRequiredService<ILogger<ReportSectionIndex>>())));
        builder.Services.AddSingleton(new TicketDocumentReader(reader, runtimeRoot));
        builder.Services.AddSingleton(new RuntimeFileResolver(runtimeRoot));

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
        app.MapGet(RuntimeFileRoute, (string? path, RuntimeFileResolver runtimeFiles, HttpContext httpContext) =>
        {
            RuntimeFileResult result = runtimeFiles.Resolve(path);
            switch (result.Outcome)
            {
                case RuntimeFileOutcome.Found:
                    httpContext.Response.Headers.CacheControl = "no-cache";
                    return Results.File(result.FullPath!, result.ContentType!);
                case RuntimeFileOutcome.InvalidPath:
                    return Results.BadRequest(new { error = "The path must be a relative image file inside the runtime root." });
                default:
                    return Results.NotFound(new { error = "No such image file." });
            }
        });
        return app;
    }
}
