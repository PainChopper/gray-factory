using Microsoft.Data.Sqlite;

namespace GrayFactory.Mcp.Server.Tests;

/// <summary>A database file path in the system temp directory. Dispose deletes the file and its WAL and SHM companions.</summary>
public sealed class TemporaryDatabase : IDisposable
{
    public string FilePath { get; } = Path.Combine(Path.GetTempPath(), $"gf-probe-test-{Guid.NewGuid():N}.db");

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
