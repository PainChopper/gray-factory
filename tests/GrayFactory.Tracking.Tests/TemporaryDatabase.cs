using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// A database path in a fresh directory under the system temp directory, with direct SQL access that bypasses the core.
/// Dispose deletes the directory.
/// </summary>
public sealed class TemporaryDatabase : IDisposable
{
    public TemporaryDatabase() => Directory.CreateDirectory(DirectoryPath);

    public string DirectoryPath { get; } = Path.Combine(Path.GetTempPath(), $"gf-tracking-test-{Guid.NewGuid():N}");

    public string FilePath => Path.Combine(DirectoryPath, "state.db");

    public SqliteConnection Open()
    {
        SqliteConnection connection = new(new SqliteConnectionStringBuilder
        {
            DataSource = FilePath,
            Mode = SqliteOpenMode.ReadWrite,
            ForeignKeys = true,
            Pooling = false,
        }.ToString());
        connection.Open();
        return connection;
    }

    /// <summary>Inserts a task in <paramref name="state"/> with version 1 and returns its number.</summary>
    public int InsertTask(TaskState state, string? leadName)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tasks (Title, LeadName, State, Version, CreatedAt, UpdatedAt)
            VALUES ('Direct task', $leadName, $state, 1, '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            RETURNING Id
            """;
        command.Parameters.AddWithValue("$leadName", (object?)leadName ?? DBNull.Value);
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        return checked((int)(long)command.ExecuteScalar()!);
    }

    /// <summary>
    /// Inserts a <see cref="TicketRole.Coder"/> ticket in <paramref name="state"/> with version 1 and returns its number;
    /// without <paramref name="number"/> SQLite picks the next one.
    /// </summary>
    public int InsertTicket(TicketState state, int? number = null)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tickets (Number, Role, Title, State, TicketPath, Version, CreatedAt, UpdatedAt)
            VALUES ($number, 'CODER', 'Direct ticket', $state, 'MAIL/CODER/IN/direct.md', 1,
                    '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            RETURNING Number
            """;
        command.Parameters.AddWithValue("$number", (object?)number ?? DBNull.Value);
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        return checked((int)(long)command.ExecuteScalar()!);
    }

    /// <summary>Changes only the task state and checks whether the transition trigger accepts it.</summary>
    public bool TryUpdateTaskStateWithTrigger(int id, TaskState state)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();

        // Isolate the state trigger from the CHECK constraints that couple State and LeadName.
        command.CommandText = "PRAGMA ignore_check_constraints = ON";
        command.ExecuteNonQuery();
        command.CommandText = "UPDATE Tasks SET State = $state WHERE Id = $id";
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        command.Parameters.AddWithValue("$id", id);

        const int SqliteConstraint = 19;
        try
        {
            Assert.Equal(1, command.ExecuteNonQuery());
            return true;
        }
        catch (SqliteException exception) when (exception.SqliteErrorCode == SqliteConstraint)
        {
            Assert.Contains("The task state transition is not allowed.", exception.Message, StringComparison.Ordinal);
            return false;
        }
    }

    /// <summary>Sets the state of a ticket with a plain <c>UPDATE</c>; returns whether the database accepted it.</summary>
    public bool TryUpdateTicket(int number, TicketState state)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tickets SET State = $state WHERE Number = $number";
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        command.Parameters.AddWithValue("$number", number);
        return TryExecute(command);
    }

    public void DeleteTicket(int number)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "DELETE FROM Tickets WHERE Number = $number";
        command.Parameters.AddWithValue("$number", number);
        command.ExecuteNonQuery();
    }

    public long CountTickets()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT count(*) FROM Tickets";
        return (long)command.ExecuteScalar()!;
    }

    public string ReadJournalMode()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "PRAGMA journal_mode";
        return (string)command.ExecuteScalar()!;
    }

    /// <summary>Reads the schema objects and the applied schema scripts as text lines.</summary>
    public IReadOnlyList<string> ReadSchema()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            SELECT type || ' ' || name || ': ' || coalesce(sql, '') FROM sqlite_master
            UNION ALL
            SELECT 'applied ' || ScriptName || ' at ' || Applied FROM SchemaVersions
            ORDER BY 1
            """;
        using SqliteDataReader reader = command.ExecuteReader();
        List<string> lines = [];
        while (reader.Read())
        {
            lines.Add(reader.GetString(0));
        }

        return lines;
    }

    public void Dispose() => Directory.Delete(DirectoryPath, recursive: true);

    /// <summary>Runs the command; a constraint failure, which includes an abort raised by a trigger, counts as a refusal.</summary>
    private static bool TryExecute(SqliteCommand command)
    {
        const int SqliteConstraint = 19;
        try
        {
            command.ExecuteNonQuery();
            return true;
        }
        catch (SqliteException exception) when (exception.SqliteErrorCode == SqliteConstraint)
        {
            return false;
        }
    }
}
