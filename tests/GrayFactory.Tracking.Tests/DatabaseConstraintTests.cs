using Microsoft.Data.Sqlite;
using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// Direct writes that bypass the core are still refused by the schema. Every test starts with task 1, "Claimed task",
/// external ID <c>GF-1</c>; ticket 1, "Ticket" of task 1, published; and ticket 2, "New ticket" without a task, new.
/// </summary>
public sealed class DatabaseConstraintTests : IDisposable
{
    private const string SessionUpper = "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF";
    private const string PublishedPath = "MAIL/CODER/IN/T0001_20261213-2052_CODER_ticket.md";
    private const string DraftPath = "MAIL/CODER/IN/T0002_20261213-2052_CODER_draft.md";

    private readonly TrackingHarness _harness = new();
    private readonly TicketRecord _ticket;

    public DatabaseConstraintTests()
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Claimed task", "GF-1"));
        _harness.Execute(new ClaimTask(SessionA, task.Id, task.Version));
        _ticket = _harness.PublishTicket(_harness.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "Ticket", task.Id)));
        _harness.IssueTicket(title: "New ticket");
    }

    public void Dispose() => _harness.Dispose();

    /// <summary>
    /// Rewrites every fixed field of ticket 1, all with their current values except <paramref name="column"/>.
    /// Without a changed column the same statement is accepted, so a refusal comes from that column alone.
    /// </summary>
    [Theory]
    [InlineData(null, null, true)]
    [InlineData("$number", 3, false)]
    [InlineData("$taskId", null, false)]
    [InlineData("$role", "TESTER", false)]
    [InlineData("$title", "Other", false)]
    [InlineData("$createdInSessionId", SessionB, false)]
    [InlineData("$createdInSessionId", null, false)]
    [InlineData("$createdAt", "2027-01-01T00:00:00.0000000Z", false)]
    public void DirectUpdate_TicketFixedField_RefusedByDatabase(string? column, object? value, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            UPDATE Tickets
            SET Number = $number, TaskId = $taskId, Role = $role, Title = $title, CreatedInSessionId = $createdInSessionId,
                CreatedAt = $createdAt
            WHERE Number = 1
            """;
        Dictionary<string, object?> values = new()
        {
            ["$number"] = _ticket.Number,
            ["$taskId"] = _ticket.TaskId,
            ["$role"] = ModelNames.ToText(_ticket.Role),
            ["$title"] = _ticket.Title,
            ["$createdInSessionId"] = _ticket.CreatedInSessionId,
            ["$createdAt"] = ReadStoredCreatedAt(connection),
        };
        if (column is not null)
        {
            values[column] = value;
        }

        foreach ((string name, object? parameter) in values)
        {
            command.Parameters.AddWithValue(name, parameter ?? DBNull.Value);
        }

        if (accepted)
        {
            Assert.Equal(1, command.ExecuteNonQuery());
        }
        else
        {
            SqliteException exception = Assert.Throws<SqliteException>(() => command.ExecuteNonQuery());
            Assert.Equal(19, exception.SqliteErrorCode);
        }
    }

    /// <summary>Once published, the path never changes; a new ticket gets none except by publication.</summary>
    [Theory]
    [InlineData(1, "MAIL/CODER/IN/other.md")]
    [InlineData(1, null)]
    [InlineData(2, DraftPath)]
    public void DirectUpdate_TicketPathAlone_RefusedByDatabase(int number, string? path)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tickets SET TicketPath = $path WHERE Number = $number";
        command.Parameters.AddWithValue("$path", (object?)path ?? DBNull.Value);
        command.Parameters.AddWithValue("$number", number);

        Assert.False(TemporaryDatabase.TryExecute(command));
    }

    /// <summary>
    /// The path agrees with the state: a ticket in work or closed after work has one, and a new ticket gets it only
    /// when it moves to <c>IN_PROGRESS</c>, on publication.
    /// </summary>
    [Theory]
    [InlineData(2, "IN_PROGRESS", null, false)]
    [InlineData(2, "CANCELLED", DraftPath, false)]
    [InlineData(2, "CANCELLED", null, true)]
    [InlineData(2, "IN_PROGRESS", DraftPath, true)]
    [InlineData(1, "DONE", PublishedPath, true)]
    public void DirectUpdate_TicketStateWithPath_CheckedByDatabase(int number, string state, string? path, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tickets SET State = $state, TicketPath = $path WHERE Number = $number";
        command.Parameters.AddWithValue("$state", state);
        command.Parameters.AddWithValue("$path", (object?)path ?? DBNull.Value);
        command.Parameters.AddWithValue("$number", number);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    [Theory]
    [InlineData("IN_PROGRESS", null, null, false)]
    [InlineData("NEW", DraftPath, null, false)]
    [InlineData("NEW", null, SessionUpper, false)]
    [InlineData("NEW", null, "abc", false)]
    [InlineData("NEW", null, SessionB, true)]
    public void DirectInsert_TicketPathAndSession_CheckedByDatabase(string state, string? path, string? sessionId, bool accepted)
    {
        Assert.Equal(accepted, TryInsertTicket(null, "CODER", "Inserted", state, path, sessionId));
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData(SessionB, true)]
    [InlineData(SessionUpper, false)]
    [InlineData("abc", false)]
    [InlineData("", false)]
    public void DirectInsert_JournalSession_CheckedByDatabase(string? sessionId, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Journal (At, SessionId, Event, Entity, EntityKey, StateAfter, VersionAfter)
            VALUES ('2026-12-13T00:00:00.0000000Z', $sessionId, 'CREATED', 'TASK', 1, 'NEW', 1)
            """;
        command.Parameters.AddWithValue("$sessionId", (object?)sessionId ?? DBNull.Value);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    [Fact]
    public void DirectInsert_DuplicateTaskTitleOrExternalId_RefusedByDatabase()
    {
        Assert.False(TryInsertTask("Claimed task", null));
        Assert.False(TryInsertTask("Other", "GF-1"));
        Assert.False(TryInsertTask("Empty number", ""));
        Assert.True(TryInsertTask("claimed task", null));
        Assert.True(TryInsertTask("Third", null));
    }

    [Fact]
    public void DirectInsert_DuplicateTicketTaskAndTitle_RefusedByDatabaseAlsoWithoutTask()
    {
        Assert.False(TryInsertTicket(1, "TESTER", "Ticket", "NEW", null, null));
        Assert.False(TryInsertTicket(null, "CODER", "New ticket", "NEW", null, null));
        Assert.True(TryInsertTicket(null, "CODER", "Ticket", "NEW", null, null));
        Assert.True(TryInsertTicket(1, "CODER", "New ticket", "NEW", null, null));
    }

    [Fact]
    public void DirectUpdate_UnknownTicketState_RefusedByDatabase()
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tickets SET State = 'PAUSED' WHERE Number = 1";

        Assert.False(TemporaryDatabase.TryExecute(command));
    }

    [Fact]
    public void DirectUpdate_UnknownTaskState_RefusedByDatabase()
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET State = 'ARCHIVED' WHERE Id = 1";

        Assert.False(TemporaryDatabase.TryExecute(command));
    }

    [Fact]
    public void DirectUpdate_SessionOfClaimedTask_RefusedByDatabase()
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET ClaimedInSessionId = $sessionId WHERE Id = 1";
        command.Parameters.AddWithValue("$sessionId", SessionB);

        Assert.False(TemporaryDatabase.TryExecute(command));
        Assert.Equal(SessionA, _harness.Store.FindTask(1)!.ClaimedInSessionId);
    }

    /// <summary>A task claimed from an unknown session keeps no session: it cannot be filled in later either.</summary>
    [Fact]
    public void DirectUpdate_SessionOfTaskClaimedWithoutSession_RefusedByDatabase()
    {
        TaskRecord task = _harness.CreateClaimedTask(null, "Claimed without session");
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET ClaimedInSessionId = $sessionId WHERE Id = $id";
        command.Parameters.AddWithValue("$sessionId", SessionB);
        command.Parameters.AddWithValue("$id", task.Id);

        Assert.False(TemporaryDatabase.TryExecute(command));
        Assert.Null(_harness.Store.FindTask(task.Id)!.ClaimedInSessionId);
    }

    [Theory]
    [InlineData("NEW", null, true)]
    [InlineData("NEW", SessionB, false)]
    [InlineData("IN_PROGRESS", null, true)]
    [InlineData("IN_PROGRESS", SessionB, true)]
    [InlineData("IN_PROGRESS", SessionUpper, false)]
    [InlineData("IN_PROGRESS", "abc", false)]
    public void DirectInsert_TaskSession_CheckedByDatabase(string state, string? sessionId, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tasks (Title, ClaimedInSessionId, State, Version, CreatedAt, UpdatedAt)
            VALUES ('Inserted', $sessionId, $state, 1, '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            """;
        command.Parameters.AddWithValue("$sessionId", (object?)sessionId ?? DBNull.Value);
        command.Parameters.AddWithValue("$state", state);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void DirectUpdate_TaskIdWithoutTickets_RefusedByIdTrigger(bool useRowIdAlias)
    {
        int id = _harness.Database.InsertTask(TaskState.New, null);
        int replacementId = id + 1;
        TaskRecord? before = _harness.Store.FindTask(id);
        Assert.NotNull(before);
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        if (useRowIdAlias)
        {
            command.CommandText = "UPDATE Tasks SET rowid = $replacementId WHERE Id = $id";
        }
        else
        {
            command.CommandText = "UPDATE Tasks SET Id = $replacementId WHERE Id = $id";
        }

        command.Parameters.AddWithValue("$replacementId", replacementId);
        command.Parameters.AddWithValue("$id", id);

        SqliteException exception = Assert.Throws<SqliteException>(() => command.ExecuteNonQuery());

        Assert.Equal(19, exception.SqliteErrorCode);
        Assert.Contains("The task ID cannot be changed.", exception.Message, StringComparison.Ordinal);
        Assert.Equal(before, _harness.Store.FindTask(id));
        Assert.Null(_harness.Store.FindTask(replacementId));
    }

    /// <summary>The title and the external ID of a task never change.</summary>
    [Fact]
    public void DirectUpdate_TaskTitle_RefusedByDatabase()
    {
        const int id = 1;
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET Title = 'Renamed task' WHERE Id = $id";
        command.Parameters.AddWithValue("$id", id);

        AssertKeyFieldUpdateRefused(command, id);
    }

    [Theory]
    [InlineData("GF-2")]
    [InlineData(null)]
    public void DirectUpdate_TaskExternalId_RefusedByDatabase(string? externalId)
    {
        const int id = 1;
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET ExternalId = $externalId WHERE Id = $id";
        command.Parameters.AddWithValue("$externalId", (object?)externalId ?? DBNull.Value);
        command.Parameters.AddWithValue("$id", id);

        AssertKeyFieldUpdateRefused(command, id);
    }

    private void AssertKeyFieldUpdateRefused(SqliteCommand command, int id)
    {
        TaskRecord? before = _harness.Store.FindTask(id);
        Assert.NotNull(before);

        SqliteException exception = Assert.Throws<SqliteException>(() => command.ExecuteNonQuery());

        Assert.Equal(19, exception.SqliteErrorCode);
        Assert.Contains("The task title and external ID cannot be changed.", exception.Message, StringComparison.Ordinal);
        Assert.Equal(before, _harness.Store.FindTask(id));
    }

    [Fact]
    public void DirectUpdate_TaskKeyFieldsRewrittenUnchanged_Accepted()
    {
        int id = _harness.Database.InsertTask(TaskState.New, null);
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET Id = Id, Title = Title, ExternalId = ExternalId WHERE Id = $id";
        command.Parameters.AddWithValue("$id", id);

        Assert.Equal(1, command.ExecuteNonQuery());
    }

    private bool TryInsertTask(string title, string? externalId)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tasks (ExternalId, Title, State, Version, CreatedAt, UpdatedAt)
            VALUES ($externalId, $title, 'NEW', 1, '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            """;
        command.Parameters.AddWithValue("$externalId", (object?)externalId ?? DBNull.Value);
        command.Parameters.AddWithValue("$title", title);
        return TemporaryDatabase.TryExecute(command);
    }

    private bool TryInsertTicket(int? taskId, string role, string title, string state, string? path, string? sessionId)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tickets (TaskId, Role, Title, State, TicketPath, CreatedInSessionId, Version, CreatedAt, UpdatedAt)
            VALUES ($taskId, $role, $title, $state, $path, $sessionId, 1,
                    '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            """;
        command.Parameters.AddWithValue("$taskId", (object?)taskId ?? DBNull.Value);
        command.Parameters.AddWithValue("$role", role);
        command.Parameters.AddWithValue("$title", title);
        command.Parameters.AddWithValue("$state", state);
        command.Parameters.AddWithValue("$path", (object?)path ?? DBNull.Value);
        command.Parameters.AddWithValue("$sessionId", (object?)sessionId ?? DBNull.Value);
        return TemporaryDatabase.TryExecute(command);
    }

    private static string ReadStoredCreatedAt(SqliteConnection connection)
    {
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT CreatedAt FROM Tickets WHERE Number = 1";
        return (string)command.ExecuteScalar()!;
    }
}
