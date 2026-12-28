using Microsoft.Data.Sqlite;
using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// Direct writes that bypass the core are still refused by the <c>CHECK</c> constraints and the unique indexes of the
/// schema. The schema has no triggers: transitions and fixed fields are the rules of the core alone.
/// Every test starts with task 1, "Task in progress", external ID <c>GF-1</c>; ticket 1, "Ticket" of task 1, published;
/// and ticket 2, "New ticket" of task 2, new.
/// </summary>
public sealed class DatabaseConstraintTests : IDisposable
{
    private const string SessionUpper = "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF";
    private const string PublishedPath = "MAIL/CODER/IN/T0001_20261213-2052_CODER_ticket.md";
    private const string DraftPath = "MAIL/CODER/IN/T0002_20261213-2052_CODER_draft.md";

    private readonly TrackingHarness _harness = new();

    public DatabaseConstraintTests()
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Task in progress", "GF-1"));
        _harness.Execute(new ChangeTaskState(SessionA, task.Id, TaskState.InProgress));
        _harness.PublishTicket(_harness.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "ticket", task.Id)));
        _harness.IssueTicket(name: "new-ticket");
    }

    public void Dispose() => _harness.Dispose();

    /// <summary>
    /// The path agrees with the state: a ticket in work or closed after work has one, and a new ticket has none; a
    /// ticket cancelled while new may have none.
    /// </summary>
    [Theory]
    [InlineData(2, "IN_PROGRESS", null, false)]
    [InlineData(2, "NEW", DraftPath, false)]
    [InlineData(1, "IN_PROGRESS", null, false)]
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
    [InlineData("IN_PROGRESS", null, false)]
    [InlineData("NEW", DraftPath, false)]
    [InlineData("NEW", null, true)]
    public void DirectInsert_TicketPath_CheckedByDatabase(string state, string? path, bool accepted)
    {
        Assert.Equal(accepted, TryInsertTicket(1, "CODER", "inserted", state, path));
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
            INSERT INTO Journal (At, SessionId, Event, Entity, EntityKey, StateAfter)
            VALUES ('2026-12-13T00:00:00.0000000Z', $sessionId, 'CREATED', 'TASK', 1, 'NEW')
            """;
        command.Parameters.AddWithValue("$sessionId", (object?)sessionId ?? DBNull.Value);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    /// <summary>The title of a task that is not closed is unique and compared exactly; the external ID is a plain field that may repeat, but is never empty.</summary>
    [Fact]
    public void DirectInsert_OpenTaskTitleIsUniqueExternalIdIsNot_CheckedByDatabase()
    {
        Assert.False(TryInsertTask("Task in progress", null));
        Assert.True(TryInsertTask("Other", "GF-1"));
        Assert.False(TryInsertTask("Empty number", ""));
        Assert.True(TryInsertTask("task in progress", null));
        Assert.True(TryInsertTask("Third", null));
    }

    /// <summary>Tasks that are closed leave their title free: any number of closed tasks may share it, and an open one may come beside them.</summary>
    [Fact]
    public void DirectInsert_ClosedTasksWithTheSameTitle_AllowedAndFreeTheTitleForAnOpenOne()
    {
        Assert.True(TryInsertTask("Task in progress", null, "DONE"));
        Assert.True(TryInsertTask("Task in progress", null, "CANCELLED"));
        Assert.True(TryInsertTask("Task in progress", null, "CANCELLED"));
        Assert.False(TryInsertTask("Task in progress", null, "PAUSED"));
        Assert.False(TryInsertTask("Task in progress", null, "IN_REVIEW"));

        CloseTask(1, "DONE");
        Assert.True(TryInsertTask("Task in progress", null));
        Assert.False(TryInsertTask("Task in progress", null, "BLOCKED"));
        Assert.False(TryInsertTask("Task in progress", null));
    }

    /// <summary>Two tickets that are not closed cannot share a name in one task; the same name in another scope is fine.</summary>
    [Fact]
    public void DirectInsert_DuplicateOpenTicketNameInTask_RefusedByDatabase()
    {
        Assert.False(TryInsertTicket(1, "TESTER", "ticket", "NEW", null));
        Assert.False(TryInsertTicket(1, "TESTER", "ticket", "IN_PROGRESS", PublishedPath));
        Assert.False(TryInsertTicket(2, "CODER", "new-ticket", "NEW", null));
        Assert.True(TryInsertTicket(2, "CODER", "ticket", "NEW", null));
        Assert.True(TryInsertTicket(1, "CODER", "new-ticket", "NEW", null));
    }

    /// <summary>Tickets that are closed leave their name free: any number of closed tickets may share it, and an open one may come beside them.</summary>
    [Fact]
    public void DirectInsert_ClosedTicketsWithTheSameName_AllowedAndFreeTheNameForAnOpenOne()
    {
        Assert.True(TryInsertTicket(1, "CODER", "ticket", "CANCELLED", null));
        Assert.True(TryInsertTicket(1, "CODER", "ticket", "DONE", PublishedPath));
        Assert.True(TryInsertTicket(1, "CODER", "ticket", "REJECTED", PublishedPath));
        Assert.False(TryInsertTicket(1, "CODER", "ticket", "NEW", null));

        CloseTicket(1, "DONE");
        Assert.True(TryInsertTicket(1, "CODER", "ticket", "NEW", null));
        Assert.False(TryInsertTicket(1, "CODER", "ticket", "NEW", null));

        CloseTicket(2, "CANCELLED");
        Assert.True(TryInsertTicket(2, "CODER", "new-ticket", "NEW", null));
        Assert.False(TryInsertTicket(2, "CODER", "new-ticket", "NEW", null));
        Assert.True(TryInsertTicket(2, "CODER", "new-ticket", "CANCELLED", null));
    }

    /// <summary>Starts with 1 BLOCKS 2 in place; task 3 has no links.</summary>
    [Theory]
    [InlineData("BLOCKS", 3, 1, true)]
    [InlineData("RELATED", 1, 3, true)]
    [InlineData("RELATED", 3, 1, false)]
    [InlineData("BLOCKS", 3, 3, false)]
    [InlineData("BLOCKS", 1, 2, false)]
    [InlineData("BLOCKS", 2, 1, false)]
    [InlineData("RELATED", 1, 2, false)]
    [InlineData("CONTINUES", 1, 3, false)]
    [InlineData("BLOCKS", 1, 99, false)]
    public void DirectInsert_TaskLink_CheckedByDatabase(string kind, int from, int to, bool accepted)
    {
        Assert.Equal(3, _harness.Database.InsertTask(TaskState.New, null));
        _harness.Execute(new LinkTasks(SessionA, 1, TaskLinkKind.Blocks, 2));
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "INSERT INTO TaskLinks (Kind, FromTaskId, ToTaskId) VALUES ($kind, $from, $to)";
        command.Parameters.AddWithValue("$kind", kind);
        command.Parameters.AddWithValue("$from", from);
        command.Parameters.AddWithValue("$to", to);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    [Fact]
    public void DirectInsert_TicketOfMissingOrUnknownTask_RefusedByDatabase()
    {
        Assert.False(TryInsertTicket(null, "CODER", "no-task", "NEW", null));
        Assert.False(TryInsertTicket(999, "CODER", "ticket-of-nothing", "NEW", null));
        Assert.True(TryInsertTicket(1, "CODER", "ticket-of-the-task", "NEW", null));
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
            INSERT INTO Tasks (Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt)
            VALUES ('Inserted', $sessionId, $state, '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            """;
        command.Parameters.AddWithValue("$sessionId", (object?)sessionId ?? DBNull.Value);
        command.Parameters.AddWithValue("$state", state);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    [Theory]
    [InlineData(null, null, true)]
    [InlineData("claude-code", SessionB, true)]
    [InlineData("antigravity", null, true)]
    [InlineData("a", SessionB, true)]
    [InlineData("client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefgh", SessionB, true)]
    [InlineData("", SessionB, false)]
    [InlineData("Claude", SessionB, false)]
    [InlineData("claude_code", SessionB, false)]
    [InlineData("claude code", SessionB, false)]
    [InlineData("client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefghi", SessionB, false)]
    [InlineData("antigravity", SessionUpper, false)]
    [InlineData("antigravity", "abc", false)]
    [InlineData("antigravity", "", false)]
    [InlineData("antigravity", "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdeg", false)]
    public void DirectInsert_TicketCreatorFields_CheckedByDatabase(string? client, string? sessionId, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tickets (TaskId, Role, Name, State, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId)
            VALUES (1, 'CODER', $name, 'NEW', NULL,
                    '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z', $client, $sessionId)
            """;
        command.Parameters.AddWithValue("$name", $"creator-check-{Guid.NewGuid():N}");
        command.Parameters.AddWithValue("$client", (object?)client ?? DBNull.Value);
        command.Parameters.AddWithValue("$sessionId", (object?)sessionId ?? DBNull.Value);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    [Theory]
    [InlineData(null, null, null, true)]
    [InlineData("antigravity", SessionB, "claude-code", true)]
    [InlineData("a", null, "codex", true)]
    [InlineData("client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefgh", SessionB, "client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefgh", true)]
    [InlineData("", SessionB, null, false)]
    [InlineData("Antigravity", SessionB, null, false)]
    [InlineData("anti_gravity", SessionB, null, false)]
    [InlineData("anti gravity", SessionB, null, false)]
    [InlineData("client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefghi", SessionB, null, false)]
    [InlineData("antigravity", SessionUpper, null, false)]
    [InlineData("antigravity", "abc", null, false)]
    [InlineData("antigravity", "", null, false)]
    [InlineData("antigravity", "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdeg", null, false)]
    [InlineData(null, null, "", false)]
    [InlineData(null, null, "Claude", false)]
    [InlineData(null, null, "claude_code", false)]
    [InlineData(null, null, "claude code", false)]
    [InlineData(null, null, "client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefghi", false)]
    public void DirectInsert_TaskClientAndCreatorSessionFields_CheckedByDatabase(
        string? createdByClient, string? createdInSessionId, string? claimedByClient, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tasks (Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId, ClaimedByClient)
            VALUES ($title, NULL, 'IN_PROGRESS', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z',
                    $createdByClient, $createdInSessionId, $claimedByClient)
            """;
        command.Parameters.AddWithValue("$title", $"task-client-check-{Guid.NewGuid():N}");
        command.Parameters.AddWithValue("$createdByClient", (object?)createdByClient ?? DBNull.Value);
        command.Parameters.AddWithValue("$createdInSessionId", (object?)createdInSessionId ?? DBNull.Value);
        command.Parameters.AddWithValue("$claimedByClient", (object?)claimedByClient ?? DBNull.Value);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData("claude-code", true)]
    [InlineData("antigravity", true)]
    [InlineData("codex", true)]
    [InlineData("a", true)]
    [InlineData("client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefgh", true)]
    [InlineData("", false)]
    [InlineData("Claude", false)]
    [InlineData("claude_code", false)]
    [InlineData("claude code", false)]
    [InlineData("client-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789-abcdefghi", false)]
    public void DirectInsert_JournalClient_CheckedByDatabase(string? client, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Journal (At, SessionId, Client, Event, Entity, EntityKey, StateAfter)
            VALUES ('2026-12-13T00:00:00.0000000Z', $sessionId, $client, 'CREATED', 'TASK', 1, 'NEW')
            """;
        command.Parameters.AddWithValue("$sessionId", SessionB);
        command.Parameters.AddWithValue("$client", (object?)client ?? DBNull.Value);

        Assert.Equal(accepted, TemporaryDatabase.TryExecute(command));
    }

    private bool TryInsertTask(string title, string? externalId, string state = "NEW")
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tasks (ExternalId, Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt)
            VALUES ($externalId, $title, NULL, $state, '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            """;
        command.Parameters.AddWithValue("$externalId", (object?)externalId ?? DBNull.Value);
        command.Parameters.AddWithValue("$title", title);
        command.Parameters.AddWithValue("$state", state);
        return TemporaryDatabase.TryExecute(command);
    }

    private void CloseTask(int id, string state)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET State = $state WHERE Id = $id";
        command.Parameters.AddWithValue("$state", state);
        command.Parameters.AddWithValue("$id", id);
        Assert.True(TemporaryDatabase.TryExecute(command));
    }

    private void CloseTicket(int number, string state)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tickets SET State = $state WHERE Number = $number";
        command.Parameters.AddWithValue("$state", state);
        command.Parameters.AddWithValue("$number", number);
        Assert.True(TemporaryDatabase.TryExecute(command));
    }

    private bool TryInsertTicket(int? taskId, string role, string name, string state, string? path)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Tickets (TaskId, Role, Name, State, TicketPath, CreatedAt, UpdatedAt)
            VALUES ($taskId, $role, $name, $state, $path,
                    '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            """;
        command.Parameters.AddWithValue("$taskId", (object?)taskId ?? DBNull.Value);
        command.Parameters.AddWithValue("$role", role);
        command.Parameters.AddWithValue("$name", name);
        command.Parameters.AddWithValue("$state", state);
        command.Parameters.AddWithValue("$path", (object?)path ?? DBNull.Value);
        return TemporaryDatabase.TryExecute(command);
    }
}
