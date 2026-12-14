using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// A database path in a fresh directory under the system temp directory, with direct SQL access that bypasses the core.
/// Dispose deletes the directory.
/// </summary>
public sealed class TemporaryDatabase : IDisposable
{
    /// <summary>The path that <see cref="InsertTicket"/> gives a ticket that has left <see cref="TicketState.New"/>.</summary>
    public const string DirectTicketPath = "MAIL/CODER/IN/direct.md";

    private const int SqliteConstraint = 19;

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

    /// <summary>
    /// Runs <paramref name="command"/>; returns <c>false</c> if the database refused it with a constraint failure,
    /// which includes an abort raised by a trigger.
    /// </summary>
    public static bool TryExecute(SqliteCommand command)
    {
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

    /// <summary>Inserts a task with a unique title in <paramref name="state"/> with version 1 and returns its number.</summary>
    public int InsertTask(TaskState state, string? claimedInSessionId)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tasks (Title, ClaimedInSessionId, State, Version, CreatedAt, UpdatedAt)
            VALUES ($title, $claimedInSessionId, $state, 1, '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            RETURNING Id
            """;
        command.Parameters.AddWithValue("$title", $"Direct task {Guid.NewGuid():N}");
        command.Parameters.AddWithValue("$claimedInSessionId", (object?)claimedInSessionId ?? DBNull.Value);
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        return checked((int)(long)command.ExecuteScalar()!);
    }

    /// <summary>
    /// Inserts a <see cref="TicketRole.Coder"/> ticket without a task and with a unique title in <paramref name="state"/>,
    /// with version 1, created at 00:00 UTC on 13 December 2026, and returns its number. A ticket that has left
    /// <see cref="TicketState.New"/> gets the path <see cref="DirectTicketPath"/>. Without <paramref name="number"/>
    /// SQLite picks the next one.
    /// </summary>
    public int InsertTicket(TicketState state, int? number = null)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tickets (Number, Role, Title, State, TicketPath, Version, CreatedAt, UpdatedAt)
            VALUES ($number, 'CODER', $title, $state, $ticketPath, 1,
                    '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            RETURNING Number
            """;
        command.Parameters.AddWithValue("$number", (object?)number ?? DBNull.Value);
        command.Parameters.AddWithValue("$title", $"Direct ticket {Guid.NewGuid():N}");
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        command.Parameters.AddWithValue("$ticketPath", state == TicketState.New ? DBNull.Value : DirectTicketPath);
        return checked((int)(long)command.ExecuteScalar()!);
    }

    /// <summary>Changes only the task state and checks whether the transition trigger accepts it.</summary>
    public bool TryUpdateTaskStateWithTrigger(int id, TaskState state)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();

        // Isolate the state trigger from the CHECK constraints that couple State and ClaimedInSessionId.
        command.CommandText = "PRAGMA ignore_check_constraints = ON";
        command.ExecuteNonQuery();
        command.CommandText = "UPDATE Tasks SET State = $state WHERE Id = $id";
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        command.Parameters.AddWithValue("$id", id);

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

    /// <summary>Changes only the ticket state and checks whether the transition trigger accepts it.</summary>
    public bool TryUpdateTicketStateWithTrigger(int number, TicketState state)
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();

        // Isolate the state trigger from the CHECK constraints that couple State and TicketPath.
        command.CommandText = "PRAGMA ignore_check_constraints = ON";
        command.ExecuteNonQuery();
        command.CommandText = "UPDATE Tickets SET State = $state WHERE Number = $number";
        command.Parameters.AddWithValue("$state", ModelNames.ToText(state));
        command.Parameters.AddWithValue("$number", number);

        try
        {
            Assert.Equal(1, command.ExecuteNonQuery());
            return true;
        }
        catch (SqliteException exception) when (exception.SqliteErrorCode == SqliteConstraint)
        {
            Assert.Contains("The ticket state transition is not allowed.", exception.Message, StringComparison.Ordinal);
            return false;
        }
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

    /// <summary>Reads every journal line in the order of its <c>Id</c>.</summary>
    public IReadOnlyList<JournalRow> ReadJournal()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            SELECT Id, At, SessionId, Event, Entity, EntityKey, StateBefore, StateAfter, VersionBefore, VersionAfter, Outcome, TicketPath
            FROM Journal ORDER BY Id
            """;
        using SqliteDataReader reader = command.ExecuteReader();
        List<JournalRow> lines = [];
        while (reader.Read())
        {
            lines.Add(new JournalRow(
                reader.GetInt64(0), reader.GetString(1), NullableText(reader, 2), reader.GetString(3), reader.GetString(4),
                reader.GetInt64(5), NullableText(reader, 6), reader.GetString(7), NullableNumber(reader, 8),
                reader.GetInt64(9), NullableText(reader, 10), NullableText(reader, 11)));
        }

        return lines;
    }

    /// <summary>Makes every insert into the journal fail with "The journal is unavailable." until <see cref="RestoreJournal"/>.</summary>
    public void BreakJournal()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            CREATE TRIGGER Test_JournalUnavailable BEFORE INSERT ON Journal
            BEGIN
                SELECT RAISE(ABORT, 'The journal is unavailable.');
            END
            """;
        command.ExecuteNonQuery();
    }

    public void RestoreJournal()
    {
        using SqliteConnection connection = Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "DROP TRIGGER Test_JournalUnavailable";
        command.ExecuteNonQuery();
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

    private static string? NullableText(SqliteDataReader reader, int ordinal) =>
        reader.IsDBNull(ordinal) ? null : reader.GetString(ordinal);

    private static long? NullableNumber(SqliteDataReader reader, int ordinal) =>
        reader.IsDBNull(ordinal) ? null : reader.GetInt64(ordinal);

}
