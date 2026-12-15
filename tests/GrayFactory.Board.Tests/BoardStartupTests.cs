using System.Diagnostics;
using DbUp;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Board.Tests;

/// <summary>Starts the real board process to verify that it never migrates or modifies the database on startup.</summary>
public sealed class BoardStartupTests : IDisposable
{
    private const string SchemaScript0001 = "GrayFactory.Tracking.Sqlite.Scripts.0001_CreateSchema.sql";
    private static readonly TimeSpan ProcessLimit = TimeSpan.FromMinutes(2);

    private readonly string _directory = Directory.CreateDirectory(
        Path.Combine(Path.GetTempPath(), $"gf-board-startup-test-{Guid.NewGuid():N}")).FullName;

    private string DatabasePath => Path.Combine(_directory, "state.db");

    public void Dispose() => Directory.Delete(_directory, recursive: true);

    [Fact]
    public async Task Start_DatabaseAt0001_ExitsWithCode2AndDoesNotMigrateOrModifySchemaVersions()
    {
        CreateDatabaseAt0001();
        IReadOnlyList<string> versionsBefore = await ReadSchemaVersionsAsync();
        IReadOnlyList<string> columnsBefore = await ReadTicketColumnNamesAsync();
        byte[] bytesBefore = await File.ReadAllBytesAsync(DatabasePath);

        BoardRun run = await RunAsync("--runtime-root", _directory);

        Assert.Equal(2, run.ExitCode);
        Assert.Contains("older schema", run.Error, StringComparison.Ordinal);
        Assert.Contains("MCP server", run.Error, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(versionsBefore, await ReadSchemaVersionsAsync());
        Assert.Equal(columnsBefore, await ReadTicketColumnNamesAsync());
        Assert.DoesNotContain("CreatedByClient", columnsBefore);
        Assert.DoesNotContain("CreatedInSessionId", columnsBefore);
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
        const string NewerScript = "GrayFactory.Tracking.Sqlite.Scripts.0003_FromNewerServer.sql";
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

    private void CreateDatabaseAt0001()
    {
        string connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = DatabasePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            ForeignKeys = true,
            Pooling = false,
        }.ToString();
        var upgrade = DeployChanges.To
            .SqliteDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(typeof(SqliteTrackingStore).Assembly, name => name == SchemaScript0001)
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

    private async Task<IReadOnlyList<string>> ReadTicketColumnNamesAsync()
    {
        await using SqliteConnection connection = await OpenReadWriteAsync();
        await using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "PRAGMA table_info(Tickets)";
        await using SqliteDataReader reader = await command.ExecuteReaderAsync();
        List<string> columns = [];
        while (await reader.ReadAsync())
        {
            columns.Add(reader.GetString(1));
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
