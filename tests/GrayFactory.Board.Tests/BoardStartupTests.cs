using System.Diagnostics;
using DbUp;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Board.Tests;

/// <summary>Starts the real board process to verify that it never migrates or modifies the database on startup.</summary>
public sealed class BoardStartupTests : IDisposable
{
    private const string SchemaScript0001 = "GrayFactory.Tracking.Sqlite.Scripts.0001_CreateSchema.sql";
    private const string SchemaScript0002 = "GrayFactory.Tracking.Sqlite.Scripts.0002_AddTicketCreatorSession.sql";
    private const string SchemaScript0003 = "GrayFactory.Tracking.Sqlite.Scripts.0003_AddTaskAndJournalClient.sql";
    private static readonly TimeSpan ProcessLimit = TimeSpan.FromMinutes(2);

    private readonly string _directory = Directory.CreateDirectory(
        Path.Combine(Path.GetTempPath(), $"gf-board-startup-test-{Guid.NewGuid():N}")).FullName;

    private string DatabasePath => Path.Combine(_directory, "state.db");

    public void Dispose() => Directory.Delete(_directory, recursive: true);

    [Fact]
    public async Task Start_DatabaseAt0001_ExitsWithCode2AndDoesNotMigrateOrModifySchemaVersions()
    {
        CreateDatabaseAt(SchemaScript0001);
        IReadOnlyList<string> versionsBefore = await ReadSchemaVersionsAsync();
        IReadOnlyList<string> taskColumnsBefore = await ReadColumnNamesAsync("Tasks");
        IReadOnlyList<string> ticketColumnsBefore = await ReadColumnNamesAsync("Tickets");
        IReadOnlyList<string> journalColumnsBefore = await ReadColumnNamesAsync("Journal");
        byte[] bytesBefore = await File.ReadAllBytesAsync(DatabasePath);

        BoardRun run = await RunAsync("--runtime-root", _directory);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("older schema", run.Error, StringComparison.Ordinal);
        Assert.Contains(SchemaScript0002, run.Error, StringComparison.Ordinal);
        Assert.Contains(SchemaScript0003, run.Error, StringComparison.Ordinal);
        Assert.Contains("MCP server", run.Error, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(versionsBefore, await ReadSchemaVersionsAsync());
        Assert.Equal(taskColumnsBefore, await ReadColumnNamesAsync("Tasks"));
        Assert.Equal(ticketColumnsBefore, await ReadColumnNamesAsync("Tickets"));
        Assert.Equal(journalColumnsBefore, await ReadColumnNamesAsync("Journal"));
        Assert.DoesNotContain("CreatedByClient", ticketColumnsBefore);
        Assert.DoesNotContain("CreatedInSessionId", ticketColumnsBefore);
        Assert.DoesNotContain("CreatedByClient", taskColumnsBefore);
        Assert.DoesNotContain("ClaimedByClient", taskColumnsBefore);
        Assert.DoesNotContain("Client", journalColumnsBefore);
        Assert.Equal(bytesBefore, await File.ReadAllBytesAsync(DatabasePath));
    }

    [Fact]
    public async Task Start_DatabaseAt0002_ExitsWithCode2AndDoesNotMigrateOrModifySchemaVersions()
    {
        CreateDatabaseAt(SchemaScript0001, SchemaScript0002);
        IReadOnlyList<string> versionsBefore = await ReadSchemaVersionsAsync();
        IReadOnlyList<string> taskColumnsBefore = await ReadColumnNamesAsync("Tasks");
        IReadOnlyList<string> journalColumnsBefore = await ReadColumnNamesAsync("Journal");
        byte[] bytesBefore = await File.ReadAllBytesAsync(DatabasePath);

        BoardRun run = await RunAsync("--runtime-root", _directory);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("older schema", run.Error, StringComparison.Ordinal);
        Assert.Contains(SchemaScript0003, run.Error, StringComparison.Ordinal);
        Assert.DoesNotContain(SchemaScript0002, run.Error, StringComparison.Ordinal);
        Assert.Contains("MCP server", run.Error, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(versionsBefore, await ReadSchemaVersionsAsync());
        Assert.Equal(taskColumnsBefore, await ReadColumnNamesAsync("Tasks"));
        Assert.Equal(journalColumnsBefore, await ReadColumnNamesAsync("Journal"));
        Assert.DoesNotContain("CreatedByClient", taskColumnsBefore);
        Assert.DoesNotContain("CreatedInSessionId", taskColumnsBefore);
        Assert.DoesNotContain("ClaimedByClient", taskColumnsBefore);
        Assert.DoesNotContain("Client", journalColumnsBefore);
        Assert.Equal(bytesBefore, await File.ReadAllBytesAsync(DatabasePath));
    }

    [Fact]
    public async Task Start_DatabaseWithoutSchemaVersions_ExitsWithCode2AndCreatesNothing()
    {
        await using (SqliteConnection connection = new(new SqliteConnectionStringBuilder
        {
            DataSource = DatabasePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            Pooling = false,
        }.ToString()))
        {
            await connection.OpenAsync();
            await using SqliteCommand command = connection.CreateCommand();
            command.CommandText = "CREATE TABLE Scratch (Id INTEGER PRIMARY KEY)";
            await command.ExecuteNonQueryAsync();
        }

        byte[] bytesBefore = await File.ReadAllBytesAsync(DatabasePath);

        BoardRun run = await RunAsync("--runtime-root", _directory);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("SchemaVersions", run.Error, StringComparison.Ordinal);
        Assert.Equal(bytesBefore, await File.ReadAllBytesAsync(DatabasePath));
    }

    [Fact]
    public async Task Start_DatabaseNewerThanBuild_ExitsWithCode2AndLeavesSchemaVersionsUntouched()
    {
        SqliteTrackingStore.Open(DatabasePath);
        const string NewerScript = "GrayFactory.Tracking.Sqlite.Scripts.0004_FromNewerServer.sql";
        await using (SqliteConnection connection = await OpenReadWriteAsync())
        await using (SqliteCommand command = connection.CreateCommand())
        {
            command.CommandText = "INSERT INTO SchemaVersions (ScriptName, Applied) VALUES ($name, '2026-12-15 00:00:00')";
            command.Parameters.AddWithValue("$name", NewerScript);
            await command.ExecuteNonQueryAsync();
        }

        IReadOnlyList<string> versionsBefore = await ReadSchemaVersionsAsync();
        byte[] bytesBefore = await File.ReadAllBytesAsync(DatabasePath);

        BoardRun run = await RunAsync("--runtime-root", _directory);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("newer schema", run.Error, StringComparison.Ordinal);
        Assert.Equal(versionsBefore, await ReadSchemaVersionsAsync());
        Assert.Equal(bytesBefore, await File.ReadAllBytesAsync(DatabasePath));
    }

    [Fact]
    public async Task Start_MissingDatabaseFile_ExitsWithCode2AndDoesNotCreateStateDb()
    {
        Assert.False(File.Exists(DatabasePath));

        BoardRun run = await RunAsync("--runtime-root", _directory);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("Cannot open the database", run.Error, StringComparison.Ordinal);
        Assert.False(File.Exists(DatabasePath));
    }

    /// <summary><c>ROOT</c> stands for the runtime directory of the test.</summary>
    [Theory]
    [InlineData("Missing value of --runtime-root", "--runtime-root", "--port", "5181")]
    [InlineData("Missing value of --port", "--runtime-root", "ROOT", "--port")]
    [InlineData("Unknown argument '--prot'", "--runtime-root", "ROOT", "--prot", "5181")]
    [InlineData("Unknown argument '--db'", "--runtime-root", "ROOT", "--db", "other.db")]
    public async Task Start_MistakeInArguments_PrintsMessageAndExitsWithCode2(string message, params string[] arguments)
    {
        BoardRun run = await RunAsync([.. arguments.Select(argument => argument == "ROOT" ? _directory : argument)]);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains(message, run.Error, StringComparison.Ordinal);
    }

    private void CreateDatabaseAt(params string[] scripts)
    {
        string connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = DatabasePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            ForeignKeys = true,
            Pooling = false,
        }.ToString();
        HashSet<string> allowed = [.. scripts];
        var upgrade = DeployChanges.To
            .SqliteDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(typeof(SqliteTrackingStore).Assembly, allowed.Contains)
            .LogToNowhere()
            .Build()
            .PerformUpgrade();
        Assert.True(upgrade.Successful, upgrade.Error?.ToString());
    }

    private async Task<SqliteConnection> OpenReadWriteAsync()
    {
        SqliteConnection connection = new(new SqliteConnectionStringBuilder
        {
            DataSource = DatabasePath,
            Mode = SqliteOpenMode.ReadWrite,
            Pooling = false,
        }.ToString());
        await connection.OpenAsync();
        return connection;
    }

    private async Task<IReadOnlyList<string>> ReadSchemaVersionsAsync()
    {
        await using SqliteConnection connection = await OpenReadWriteAsync();
        await using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT ScriptName FROM SchemaVersions ORDER BY ScriptName";
        await using SqliteDataReader reader = await command.ExecuteReaderAsync();
        List<string> versions = [];
        while (await reader.ReadAsync())
        {
            versions.Add(reader.GetString(0));
        }

        return versions;
    }

    private async Task<IReadOnlyList<string>> ReadColumnNamesAsync(string tableName)
    {
        await using SqliteConnection connection = await OpenReadWriteAsync();
        await using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT name FROM pragma_table_info($tableName)";
        command.Parameters.AddWithValue("$tableName", tableName);
        await using SqliteDataReader reader = await command.ExecuteReaderAsync();
        List<string> columns = [];
        while (await reader.ReadAsync())
        {
            columns.Add(reader.GetString(0));
        }

        return columns;
    }

    private static async Task<BoardRun> RunAsync(params string[] arguments)
    {
        ProcessStartInfo startInfo = new("dotnet")
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };
        startInfo.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "GrayFactory.Board.dll"));
        foreach (string argument in arguments)
        {
            startInfo.ArgumentList.Add(argument);
        }

        using Process process = Process.Start(startInfo)!;
        using CancellationTokenSource limit = new(ProcessLimit);
        try
        {
            Task<string> output = process.StandardOutput.ReadToEndAsync(limit.Token);
            Task<string> error = process.StandardError.ReadToEndAsync(limit.Token);
            await process.WaitForExitAsync(limit.Token);
            return new BoardRun(process.ExitCode, await output, await error);
        }
        finally
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }
        }
    }

    private sealed record BoardRun(int ExitCode, string Output, string Error);
}
