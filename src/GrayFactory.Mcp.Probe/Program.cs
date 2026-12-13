using GrayFactory.Mcp.Probe;
using ModelContextProtocol.Server;

const string Usage = "Usage: GrayFactory.Mcp.Probe --lab <label> --db <path>";

string? lab = null;
string? databasePath = null;
for (int i = 0; i < args.Length - 1; i++)
{
    if (args[i] == "--lab")
    {
        lab = args[i + 1];
    }
    else if (args[i] == "--db")
    {
        databasePath = args[i + 1];
    }
}

if (string.IsNullOrWhiteSpace(lab))
{
    await Console.Error.WriteLineAsync($"Missing or empty --lab <label>. {Usage}");
    return 2;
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
McpServerOptions options = ProbeServerOptions.Create(lab, MetaFieldReader.Classify(Environment.GetEnvironmentVariable("CLAUDE_CODE_SESSION_ID")), store);
await using McpServer server = McpServer.Create(new StdioServerTransport(options), options);
await server.RunAsync();
return 0;
