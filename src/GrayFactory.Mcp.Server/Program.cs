using GrayFactory.Mcp.Server;
using ModelContextProtocol.Server;

const string Usage = "Usage: GrayFactory.Mcp.Server --db <path>";

string? databasePath = null;
for (int i = 0; i < args.Length - 1; i++)
{
    if (args[i] == "--db")
    {
        databasePath = args[i + 1];
    }
}

if (string.IsNullOrWhiteSpace(databasePath))
{
    await Console.Error.WriteLineAsync($"Missing or empty --db <path>. {Usage}");
    return 2;
}

// The server creates the database file but never its directory.
string? databaseDirectory = Path.GetDirectoryName(Path.GetFullPath(databasePath));
if (databaseDirectory is null || !Directory.Exists(databaseDirectory))
{
    await Console.Error.WriteLineAsync($"The directory of --db does not exist: '{databaseDirectory}'.");
    return 2;
}

LeadBindingStore store = LeadBindingStore.Open(databasePath, TimeProvider.System);
McpServerOptions options = ServerOptions.Create(MetaFieldReader.Classify(Environment.GetEnvironmentVariable("CLAUDE_CODE_SESSION_ID")), store);
await using McpServer server = McpServer.Create(new StdioServerTransport(options), options);
await server.RunAsync();
return 0;
