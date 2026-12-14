using System.Diagnostics;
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

    [Fact]
    public async Task Start_DatabaseNewerThanServer_PrintsMessageAndExitsWithCode2()
    {
        SqliteTrackingStore.Open(_runtime.DefaultDatabasePath);
        using TemporaryDatabase database = new(_runtime.DefaultDatabasePath);
        database.RecordAppliedScript("GrayFactory.Tracking.Sqlite.Scripts.0002_FromNewerServer.sql");

        ServerRun run = await RunAsync("--runtime-root", _runtime.DirectoryPath);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("newer schema", run.Error, StringComparison.Ordinal);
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

    private static async Task<ServerRun> RunAsync(params string[] arguments)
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
            process.StandardInput.Close();
            Task<string> error = process.StandardError.ReadToEndAsync(limit.Token);
            Task<string> output = process.StandardOutput.ReadToEndAsync(limit.Token);
            await process.WaitForExitAsync(limit.Token);
            return new ServerRun(process.ExitCode, await output, await error);
        }
        finally
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }
        }
    }

    private sealed record ServerRun(int ExitCode, string Output, string Error);
}
