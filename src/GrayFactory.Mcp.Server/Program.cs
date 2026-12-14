using GrayFactory.Mcp.Server;
using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;
using ModelContextProtocol.Server;

if (!ServerArguments.TryParse(args, out ServerArguments? arguments, out string? error))
{
    await Console.Error.WriteLineAsync(error);
    return 2;
}

SqliteTrackingStore trackingStore;
try
{
    trackingStore = SqliteTrackingStore.Open(arguments.DatabasePath);
}
catch (DatabaseSchemaTooNewException exception)
{
    await Console.Error.WriteLineAsync(exception.Message);
    return 2;
}
catch (Exception exception) when (exception is SqliteException or InvalidOperationException)
{
    await Console.Error.WriteLineAsync($"Cannot open the database '{arguments.DatabasePath}': {exception.Message}");
    return 2;
}

if (arguments.ImportIndexPath is not null)
{
    return IndexImportRun.Run(arguments, trackingStore, TimeProvider.System, Console.Out, Console.Error);
}

CommandRunner runner = new(trackingStore, TimeProvider.System, arguments.RuntimeRoot);
string? sessionHash = SessionHashReader.Hash(Environment.GetEnvironmentVariable("CLAUDE_CODE_SESSION_ID"));
CallJournal journal = new(CallJournal.DirectoryNextTo(arguments.DatabasePath), TimeProvider.System, Environment.ProcessId);
McpServerOptions options = ServerOptions.Create(sessionHash, trackingStore, runner, journal);
await using McpServer server = McpServer.Create(new StdioServerTransport(options), options);
await server.RunAsync();
return 0;
