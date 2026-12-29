using System.Diagnostics;
using System.Text;
using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;

namespace GrayFactory.Mcp.Server.Tests;

/// <summary>Starts the real server process and checks how it begins and ends.</summary>
public sealed class ServerStartupTests : IDisposable
{
    /// <summary>A safety limit, not a pause: a server that does not end on closed input fails the test instead of hanging the run.</summary>
    private static readonly TimeSpan ProcessLimit = TimeSpan.FromMinutes(2);

    private readonly TemporaryRuntimeRoot _runtime = new();

    public void Dispose() => _runtime.Dispose();

    [Fact]
    public async Task Start_RuntimeRootWithoutDb_CreatesStateDbInRuntimeRootAndEndsWhenInputCloses()
    {
        ServerRun run = await RunAsync("--runtime-root", _runtime.DirectoryPath);

        Assert.Equal(0, run.ExitCode);
        Assert.True(File.Exists(_runtime.DefaultDatabasePath));
        Assert.Equal(string.Empty, run.Error);
    }

    [Fact]
    public async Task Start_ExplicitDb_UsesThatFileInsteadOfStateDb()
    {
        string database = Path.Combine(_runtime.DirectoryPath, "other.db");

        ServerRun run = await RunAsync("--runtime-root", _runtime.DirectoryPath, "--db", database);

        Assert.Equal(0, run.ExitCode);
        Assert.True(File.Exists(database));
        Assert.False(File.Exists(_runtime.DefaultDatabasePath));
    }

    [Fact]
    public async Task Call_RealProcess_WritesItsOwnFileInTheCallsDirectoryNextToTheDatabase()
    {
        string database = Path.Combine(_runtime.DirectoryPath, "other.db");
        string[] requests =
        [
            """{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}""",
            """{"jsonrpc":"2.0","method":"notifications/initialized"}""",
            """{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"probe","arguments":{"agentId":"main"}}}""",
            """{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get_or_create_task","arguments":{"title":"Task","agentId":"a5efec01921e00626"}}}""",
        ];

        ServerRun run = await RunAsync(requests, 3, "--runtime-root", _runtime.DirectoryPath, "--db", database);

        Assert.Equal(0, run.ExitCode);
        string file = Assert.Single(Directory.GetFiles(Path.Combine(_runtime.DirectoryPath, "calls"), $"*_*.jsonl"));
        string[] lines = await File.ReadAllLinesAsync(file);
        Assert.Equal(2, lines.Length);
        string probe = Assert.Single(lines, line => line.Contains("\"tool\":\"probe\"", StringComparison.Ordinal));
        string refused = Assert.Single(lines, line => line.Contains("\"tool\":\"get_or_create_task\"", StringComparison.Ordinal));
        Assert.Contains("\"agentId\":\"main\"", probe, StringComparison.Ordinal);
        Assert.Contains("\"code\":\"LEAD_REQUIRED\"", refused, StringComparison.Ordinal);
        Assert.EndsWith($"_{run.ProcessId}.jsonl", file, StringComparison.Ordinal);
    }

    public static TheoryData<string[]> RuntimeRootProblems => new()
    {
        Array.Empty<string>(),
        new[] { "--runtime-root", "" },
        new[] { "--runtime-root", "no-such-directory-for-gf-test" },
    };

    [Theory]
    [MemberData(nameof(RuntimeRootProblems))]
    public async Task Start_RuntimeRootMissingOrNotExisting_PrintsMessageAndExitsWithCode2(string[] arguments)
    {
        ServerRun run = await RunAsync(arguments);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("--runtime-root", run.Error, StringComparison.Ordinal);
    }

    /// <summary><c>ROOT</c> stands for the runtime directory of the test.</summary>
    [Theory]
    [InlineData("Missing value of --runtime-root", "--runtime-root", "--db", "other.db")]
    [InlineData("Missing value of --db", "--runtime-root", "ROOT", "--db")]
    [InlineData("Missing or empty --db", "--runtime-root", "ROOT", "--db", "")]
    [InlineData("Unknown argument '--dbb'", "--runtime-root", "ROOT", "--dbb", "other.db")]
    [InlineData("Unknown argument 'extra'", "--runtime-root", "ROOT", "extra")]
    public async Task Start_MistakeInArguments_PrintsMessageAndExitsWithCode2(string message, params string[] arguments)
    {
        ServerRun run = await RunAsync([.. arguments.Select(argument => argument == "ROOT" ? _runtime.DirectoryPath : argument)]);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains(message, run.Error, StringComparison.Ordinal);
        Assert.False(File.Exists(_runtime.DefaultDatabasePath));
    }

    [Fact]
    public async Task Start_DatabaseNewerThanServer_PrintsMessageAndExitsWithCode2()
    {
        SqliteTrackingStore.Open(_runtime.DefaultDatabasePath);
        using TemporaryDatabase database = new(_runtime.DefaultDatabasePath);
        database.RecordAppliedScript("GrayFactory.Tracking.Sqlite.Scripts.0004_FromNewerServer.sql");

        ServerRun run = await RunAsync("--runtime-root", _runtime.DirectoryPath);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("newer schema", run.Error, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Start_ImportIndex_LoadsTheIndexPrintsTheOutcomeAndEndsWithoutTheProtocol()
    {
        _runtime.WriteFile("MAIL/CODER/IN/T0007_20261214-1608_CODER_import.md", "# ticket");
        string index = WriteIndex("## History", "- Imported task · T0007 · CODER · DONE — Done.");
        string database = Path.Combine(_runtime.DirectoryPath, "imported.db");
        string[] requests =
        [
            """{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}""",
        ];

        ServerRun run = await RunAsync(requests, 0, "--runtime-root", _runtime.DirectoryPath, "--db", database, "--import-index", index);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal($"Imported 1 tickets. The highest number is T0007; the next ticket will be T0008.{Environment.NewLine}Created 1 tasks.{Environment.NewLine}", run.Output);
        Assert.Equal(string.Empty, run.Error);
        TicketRecord ticket = SqliteTrackingStore.Open(database).ListTickets(null, TicketState.Done).Single();
        Assert.Equal(7, ticket.Number);
        Assert.Equal("Imported task", SqliteTrackingStore.Open(database).FindTask(ticket.TaskId)!.Title);
        Assert.False(Directory.Exists(Path.Combine(_runtime.DirectoryPath, "calls")));
    }

    [Fact]
    public async Task Start_ImportIndexWithProblems_PrintsThemAndExitsWithCode1()
    {
        string index = WriteIndex("## History", "- junk");
        string database = Path.Combine(_runtime.DirectoryPath, "imported.db");

        ServerRun run = await RunAsync("--runtime-root", _runtime.DirectoryPath, "--db", database, "--import-index", index);

        Assert.Equal(1, run.ExitCode);
        Assert.Contains("line 2: the line is not a ticket record", run.Error, StringComparison.Ordinal);
        Assert.Empty(SqliteTrackingStore.Open(database).ListTickets(null, TicketState.Done));
    }

    public static TheoryData<string[]> ImportIndexProblems => new()
    {
        new[] { "--import-index" },
        new[] { "--import-index", "" },
        new[] { "--import-index", "no-such-index-for-gf-test.md" },
    };

    [Theory]
    [MemberData(nameof(ImportIndexProblems))]
    public async Task Start_ImportIndexMissingEmptyOrNotExisting_PrintsMessageAndExitsWithCode2WithoutStartingTheProtocol(string[] importArguments)
    {
        ServerRun run = await RunAsync(["--runtime-root", _runtime.DirectoryPath, .. importArguments]);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("--import-index", run.Error, StringComparison.Ordinal);
        Assert.False(File.Exists(_runtime.DefaultDatabasePath));
    }

    [Fact]
    public async Task Start_DbIsNotASqliteDatabase_PrintsMessageWithoutTraceAndExitsWithCode2()
    {
        string database = Path.Combine(_runtime.DirectoryPath, "not-a-database.db");
        await File.WriteAllTextAsync(database, new string('x', 512));

        ServerRun run = await RunAsync("--runtime-root", _runtime.DirectoryPath, "--db", database);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("Cannot open the database", run.Error, StringComparison.Ordinal);
        Assert.DoesNotContain("   at ", run.Error, StringComparison.Ordinal);
    }

    private string WriteIndex(params string[] lines)
    {
        _runtime.WriteFile("00_STATE.md", string.Join("\n", lines) + "\n");
        return Path.Combine(_runtime.DirectoryPath, "00_STATE.md");
    }

    private static Task<ServerRun> RunAsync(params string[] arguments) => RunAsync([], 0, arguments);

    /// <summary>
    /// Starts the server, sends the request lines on its standard input, reads the given number of replies, then closes
    /// the input and waits for the end.
    /// </summary>
    private static async Task<ServerRun> RunAsync(string[] requests, int replies, params string[] arguments)
    {
        ProcessStartInfo startInfo = new("dotnet")
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };
        startInfo.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "GrayFactory.Mcp.Server.dll"));
        foreach (string argument in arguments)
        {
            startInfo.ArgumentList.Add(argument);
        }

        using Process process = Process.Start(startInfo)!;
        using CancellationTokenSource limit = new(ProcessLimit);
        try
        {
            foreach (string request in requests)
            {
                await process.StandardInput.WriteLineAsync(request);
            }

            Task<string> error = process.StandardError.ReadToEndAsync(limit.Token);
            StringBuilder output = new();
            for (int reply = 0; reply < replies; reply++)
            {
                output.AppendLine(await process.StandardOutput.ReadLineAsync(limit.Token));
            }

            process.StandardInput.Close();
            output.Append(await process.StandardOutput.ReadToEndAsync(limit.Token));
            await process.WaitForExitAsync(limit.Token);
            return new ServerRun(process.ExitCode, output.ToString(), await error, process.Id);
        }
        finally
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }
        }
    }

    private sealed record ServerRun(int ExitCode, string Output, string Error, int ProcessId);
}
