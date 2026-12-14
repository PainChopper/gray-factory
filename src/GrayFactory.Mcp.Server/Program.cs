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
LeadBindingStore bindings;
try
{
    trackingStore = SqliteTrackingStore.Open(arguments.DatabasePath);
    bindings = LeadBindingStore.Open(arguments.DatabasePath, TimeProvider.System);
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

CommandRunner runner = new(trackingStore, TimeProvider.System, arguments.RuntimeRoot);
SessionHash sessionHash = SessionHashReader.Classify(Environment.GetEnvironmentVariable("CLAUDE_CODE_SESSION_ID"));
McpServerOptions options = ServerOptions.Create(sessionHash, bindings, trackingStore, runner);
await using McpServer server = McpServer.Create(new StdioServerTransport(options), options);
await server.RunAsync();
return 0;
