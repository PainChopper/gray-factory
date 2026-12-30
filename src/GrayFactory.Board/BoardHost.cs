using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>The web host of the board: three routes that read, one that records the review of a task, and the built page.</summary>
public static class BoardHost
{
    public const string SnapshotRoute = "/api/board";
    public const string DocumentsRoute = "/api/tickets/{ticketId}/documents";
    public const string RuntimeFileRoute = "/api/runtime-file";
    public const string ReviewRoute = "/api/tasks/{taskId}/review";

    // No page may show an answer of this host in a frame; nothing else is restricted.
    private const string NoFraming = "frame-ancestors 'none'";

    /// <summary>
    /// Builds the host. It listens on <paramref name="url"/> (a loopback address), serves the files of
    /// <paramref name="webRoot"/>, answers <c>GET /api/board</c> with the snapshot of <paramref name="reader"/>,
    /// <c>GET /api/tickets/{ticketId}/documents</c> with the ticket and report files under <c>MAIL/</c> of <paramref name="runtimeRoot"/>,
    /// and <c>GET /api/runtime-file</c> with read-only image files inside <paramref name="runtimeRoot"/>.
    /// <c>POST /api/tasks/{taskId}/review</c> accepts or returns a task through the commands of the core and saves the
    /// attached files under <c>MAIL/LEAD/IN/</c>. Only requests for the loopback host names are answered, so that a
    /// page on a foreign name that resolves to this machine can neither read nor write. No answer may be shown in a
    /// frame, and an image file opened as a page is sandboxed, so that a script inside an SVG does not run.
    /// </summary>
    public static WebApplication Build(
        ITrackingStore store, string databasePath, string runtimeRoot, string webRoot, string url, TimeProvider timeProvider)
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(new WebApplicationOptions { WebRootPath = webRoot });
        builder.WebHost.UseUrls(url);
        builder.Configuration["AllowedHosts"] = "127.0.0.1;localhost";
        builder.Services.AddSingleton(sp => new BoardSnapshotReader(
            store,
            timeProvider,
            databasePath,
            new TicketLinkIndex(runtimeRoot, sp.GetRequiredService<ILogger<TicketLinkIndex>>()),
            new ReportSectionIndex(runtimeRoot, sp.GetRequiredService<ILogger<ReportSectionIndex>>())));
        builder.Services.AddSingleton(new TicketDocumentReader(store, runtimeRoot));
        builder.Services.AddSingleton(sp => new TaskReviewer(
            new CommandRunner(store, timeProvider, runtimeRoot),
            runtimeRoot,
            timeProvider,
            sp.GetRequiredService<ILogger<TaskReviewer>>()));
        builder.Services.AddSingleton(new RuntimeFileResolver(runtimeRoot));

        WebApplication app = builder.Build();
        app.Use((context, next) =>
        {
            context.Response.Headers.ContentSecurityPolicy = NoFraming;
            return next(context);
        });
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
                    httpContext.Response.Headers.ContentSecurityPolicy = $"{NoFraming}; sandbox";
                    httpContext.Response.Headers.XContentTypeOptions = "nosniff";
                    return Results.File(result.FullPath!, result.ContentType!);
                case RuntimeFileOutcome.InvalidPath:
                    return Results.BadRequest(new { error = "The path must be a relative image file inside the runtime root." });
                default:
                    return Results.NotFound(new { error = "No such image file." });
            }
        });
        app.MapPost(ReviewRoute, (int taskId, ReviewRequest request, TaskReviewer reviewer) => reviewer.ReviewAsync(taskId, request));
        return app;
    }
}
