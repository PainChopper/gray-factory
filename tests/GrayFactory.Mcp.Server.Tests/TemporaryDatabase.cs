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

    /// <summary>Drops the lead bindings table directly, so that every read or write of bindings fails.</summary>
    public void DropLeadBindings()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "DROP TABLE LeadBindings";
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

    /// <summary>Reads the raw rows of <c>LeadBindings</c> as stored, ordered by session hash.</summary>
    public IReadOnlyList<(string SessionHash, string LeadName, string BoundAt)> ReadBindings()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT SessionHash, LeadName, BoundAt FROM LeadBindings ORDER BY SessionHash";
        using SqliteDataReader reader = command.ExecuteReader();
        List<(string, string, string)> rows = [];
        while (reader.Read())
        {
            rows.Add((reader.GetString(0), reader.GetString(1), reader.GetString(2)));
        }

        return rows;
    }

    public string ReadJournalMode()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "PRAGMA journal_mode";
        return (string)command.ExecuteScalar()!;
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
