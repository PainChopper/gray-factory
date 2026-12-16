using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;

namespace GrayFactory.Mcp.Server.Tests;

/// <summary>The output and exit code of the import mode, called in this process on a database in a temporary runtime root.</summary>
public sealed class IndexImportRunTests : IDisposable
{
    private readonly TemporaryRuntimeRoot _runtime = new();
    private readonly ManualTimeProvider _clock = new(new DateTimeOffset(2026, 12, 14, 12, 0, 0, TimeSpan.Zero));

    public void Dispose() => _runtime.Dispose();

    [Fact]
    public void Run_ValidIndex_PrintsCountHighestAndNextNumberAndNumberOfTasksCreated()
    {
        WriteTicketFile("CODER", "T0005_20261214-1608_CODER_import.md");
        WriteTicketFile("TESTER", "T0030_20261214-1609_TESTER_check.md");
        WriteTicketFile("TESTER", "T0031_20261214-1610_TESTER_other.md");
        string index = WriteIndex(
            "## Active", "- · T0005 · CODER · IN_PROGRESS — goal",
            "## History", "- GF-1 · T0030 · TESTER · DONE — Passed.", "- GF-1 · T0031 · TESTER · DONE — Passed too.");

        ImportRun run = Run(index);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(
            $"Imported 3 tickets. The highest number is T0031; the next ticket will be T0032.{Environment.NewLine}"
            + $"Created 2 tasks.{Environment.NewLine}",
            run.Output);
        Assert.Equal(string.Empty, run.Error);
    }

    [Fact]
    public void Run_NoRecordNamesATask_ReportsOneMigrationTaskCreated()
    {
        WriteTicketFile("CODER", "T0001_20261214-1608_CODER_import.md");

        ImportRun run = Run(WriteIndex("## History", "- · T0001 · CODER · DONE — Done."));

        Assert.Equal($"Imported 1 tickets. The highest number is T0001; the next ticket will be T0002.{Environment.NewLine}"
            + $"Created 1 tasks.{Environment.NewLine}", run.Output);
    }

    [Fact]
    public void Run_ProblemLines_ListsAllOfThemOnTheErrorStreamAndExitsWithCode1()
    {
        WriteTicketFile("CODER", "T0001_20261214-1608_CODER_import.md");
        string index = WriteIndex("## History", "- · T0001 · CODER · DONE — Done.", "- junk", "- · T0002 · CODER · DONE — No file.");

        ImportRun run = Run(index);

        Assert.Equal(1, run.ExitCode);
        Assert.Equal(string.Empty, run.Output);
        Assert.Equal(
            [
                "The index was not imported and nothing was stored: 2 problem(s).",
                "line 3: the line is not a ticket record: there is no '—' before the text.",
                "line 4: ticket T0002: there is no file starting with 'T0002_' in MAIL/CODER/IN/.",
            ],
            run.Error.Split(Environment.NewLine, StringSplitOptions.RemoveEmptyEntries));
        Assert.Empty(SqliteTrackingStore.Open(_runtime.DefaultDatabasePath).ListTickets(null, TicketState.Done));
    }

    [Fact]
    public void Run_DatabaseWithRecords_ExitsWithCode1AndExplainsAndKeepsTheDatabase()
    {
        WriteTicketFile("CODER", "T0001_20261214-1608_CODER_import.md");
        string index = WriteIndex("## History", "- · T0001 · CODER · DONE — Done.");
        Assert.Equal(0, Run(index).ExitCode);

        ImportRun second = Run(index);

        Assert.Equal(1, second.ExitCode);
        Assert.Contains("the database is not empty", second.Error, StringComparison.Ordinal);
        Assert.Single(SqliteTrackingStore.Open(_runtime.DefaultDatabasePath).ListTickets(null, TicketState.Done));
    }

    private ImportRun Run(string indexPath)
    {
        SqliteTrackingStore store = SqliteTrackingStore.Open(_runtime.DefaultDatabasePath);
        ServerArguments arguments = new(_runtime.DirectoryPath, _runtime.DefaultDatabasePath, indexPath);
        using StringWriter output = new();
        using StringWriter error = new();
        int exitCode = IndexImportRun.Run(arguments, store, _clock, output, error);
        return new ImportRun(exitCode, output.ToString(), error.ToString());
    }

    private string WriteIndex(params string[] lines)
    {
        _runtime.WriteFile("00_STATE.md", string.Join("\n", lines) + "\n");
        return Path.Combine(_runtime.DirectoryPath, "00_STATE.md");
    }

    private void WriteTicketFile(string role, string fileName) => _runtime.WriteFile(Path.Combine("MAIL", role, "IN", fileName), "# ticket");

    private sealed record ImportRun(int ExitCode, string Output, string Error);
}
