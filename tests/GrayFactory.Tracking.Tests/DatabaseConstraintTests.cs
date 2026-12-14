using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

/// <summary>Direct writes that bypass the core are still refused by the schema.</summary>
public sealed class DatabaseConstraintTests : IAsyncLifetime
{
    private const int SqliteConstraint = 19;

    private readonly TrackingHarness _harness = new();
    private TicketRecord _ticket = null!;

    public async Task InitializeAsync()
    {
        TaskRecord task = await _harness.CreateClaimedTaskAsync("lead-a");
        _ticket = (await _harness.Queue.SubmitAsync(new CreateTicket("lead-a", TicketRole.Coder, "Ticket", "ticket", task.Id))).Record!;
    }

    public async Task DisposeAsync() => await _harness.DisposeAsync();

    /// <summary>
    /// Rewrites every fixed field of the ticket, all with their current values except <paramref name="column"/>.
    /// Without a changed column the same statement is accepted, so a refusal comes from that column alone.
    /// </summary>
    [Theory]
    [InlineData(null, null, true)]
    [InlineData("$number", 2, false)]
    [InlineData("$taskId", null, false)]
    [InlineData("$role", "TESTER", false)]
    [InlineData("$title", "Other", false)]
    [InlineData("$ticketPath", "MAIL/CODER/IN/other.md", false)]
    [InlineData("$createdAt", "2027-01-01T00:00:00.0000000Z", false)]
    public void DirectUpdate_TicketFixedField_RefusedByDatabase(string? column, object? value, bool accepted)
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = """
            UPDATE Tickets
            SET Number = $number, TaskId = $taskId, Role = $role, Title = $title, TicketPath = $ticketPath, CreatedAt = $createdAt
            WHERE Number = 1
            """;
        Dictionary<string, object?> values = new()
        {
            ["$number"] = _ticket.Number,
            ["$taskId"] = _ticket.TaskId,
            ["$role"] = ModelNames.ToText(_ticket.Role),
            ["$title"] = _ticket.Title,
            ["$ticketPath"] = _ticket.TicketPath,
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
            AssertRefused(command);
        }
    }

    [Fact]
    public void DirectUpdate_UnknownTicketState_RefusedByDatabase()
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tickets SET State = 'PAUSED' WHERE Number = 1";

        AssertRefused(command);
    }

    [Fact]
    public void DirectUpdate_UnknownTaskState_RefusedByDatabase()
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET State = 'ARCHIVED' WHERE Id = 1";

        AssertRefused(command);
    }

    [Fact]
    public void DirectUpdate_LeadOfClaimedTask_RefusedByDatabase()
    {
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET LeadName = 'lead-b' WHERE Id = 1";

        AssertRefused(command);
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

        Assert.Equal(SqliteConstraint, exception.SqliteErrorCode);
        Assert.Contains("The task ID cannot be changed.", exception.Message, StringComparison.Ordinal);
        Assert.Equal(before, _harness.Store.FindTask(id));
        Assert.Null(_harness.Store.FindTask(replacementId));
    }

    [Fact]
    public void DirectUpdate_TaskIdUnchanged_AllowsUpdatingOtherFields()
    {
        int id = _harness.Database.InsertTask(TaskState.New, null);
        TaskRecord? before = _harness.Store.FindTask(id);
        Assert.NotNull(before);
        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tasks SET Id = Id, Title = $title WHERE Id = $id";
        command.Parameters.AddWithValue("$title", "Renamed task");
        command.Parameters.AddWithValue("$id", id);

        Assert.Equal(1, command.ExecuteNonQuery());

        Assert.Equal(before with { Title = "Renamed task" }, _harness.Store.FindTask(id));
    }

    private static string ReadStoredCreatedAt(SqliteConnection connection)
    {
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT CreatedAt FROM Tickets WHERE Number = 1";
        return (string)command.ExecuteScalar()!;
    }

    private static void AssertRefused(SqliteCommand command)
    {
        SqliteException exception = Assert.Throws<SqliteException>(() => command.ExecuteNonQuery());
        Assert.Equal(SqliteConstraint, exception.SqliteErrorCode);
    }
}
