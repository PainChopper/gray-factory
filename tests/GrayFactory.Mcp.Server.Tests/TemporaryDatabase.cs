using Microsoft.Data.Sqlite;

namespace GrayFactory.Mcp.Server.Tests;

/// <summary>A database file path in the system temp directory. Dispose deletes the file and its WAL and SHM companions.</summary>
public sealed class TemporaryDatabase(string? filePath = null) : IDisposable
{
    public string FilePath { get; } = filePath ?? Path.Combine(Path.GetTempPath(), $"gf-probe-test-{Guid.NewGuid():N}.db");

    /// <summary>Drops the journal table directly, so that every change of a task or ticket fails.</summary>
    public void DropJournal()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "DROP TABLE Journal";
        command.ExecuteNonQuery();
    }

    /// <summary>Drops the tickets table directly, so that every read of tickets fails.</summary>
    public void DropTickets()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "DROP TABLE Tickets";
        command.ExecuteNonQuery();
    }

    /// <summary>Records a schema script as applied, as a newer server would have done.</summary>
    public void RecordAppliedScript(string scriptName)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "INSERT INTO SchemaVersions (ScriptName, Applied) VALUES ($name, '2026-12-14 01:21:00')";
        command.Parameters.AddWithValue("$name", scriptName);
        command.ExecuteNonQuery();
    }

    /// <summary>Reads the session hash of every journal line as stored, in the order of the lines; <c>null</c> where it is empty.</summary>
    public IReadOnlyList<string?> ReadJournalSessionIds()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT SessionId FROM Journal ORDER BY Id";
        using SqliteDataReader reader = command.ExecuteReader();
        List<string?> sessionIds = [];
        while (reader.Read())
        {
            sessionIds.Add(reader.IsDBNull(0) ? null : reader.GetString(0));
        }

        return sessionIds;
    }

    /// <summary>Reads the client, session hash, event, and entity of every journal line in order of <c>Id</c>.</summary>
    public IReadOnlyList<(string? Client, string? SessionId, string Event, string Entity, long EntityKey)> ReadJournalEntries()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT Client, SessionId, Event, Entity, EntityKey FROM Journal ORDER BY Id";
        using SqliteDataReader reader = command.ExecuteReader();
        List<(string?, string?, string, string, long)> entries = [];
        while (reader.Read())
        {
            entries.Add((
                reader.IsDBNull(0) ? null : reader.GetString(0),
                reader.IsDBNull(1) ? null : reader.GetString(1),
                reader.GetString(2),
                reader.GetString(3),
                reader.GetInt64(4)));
        }

        return entries;
    }

    public void Dispose()
    {
        foreach (string suffix in new[] { "", "-wal", "-shm" })
        {
            File.Delete(FilePath + suffix);
        }
    }

    private SqliteConnection Open()
    {
        SqliteConnection connection = new(new SqliteConnectionStringBuilder
        {
            DataSource = FilePath,
            Mode = SqliteOpenMode.ReadWrite,
            Pooling = false,
        }.ToString());
        connection.Open();
        return connection;
    }
}
