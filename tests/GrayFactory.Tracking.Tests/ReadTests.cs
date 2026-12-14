using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

public sealed class ReadTests : IAsyncLifetime
{
    private readonly TrackingHarness _harness = new();

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _harness.DisposeAsync();

    [Fact]
    public async Task FindAndList_ReturnTasksAndTicketsByNumberRoleAndState()
    {
        TaskRecord claimed = await _harness.CreateClaimedTaskAsync("lead-a");
        TaskRecord fresh = (await _harness.Queue.SubmitAsync(new CreateTask("lead-a", "Fresh task"))).Record!;
        TicketRecord coderNew = await CreateTicketAsync(TicketRole.Coder, "Coder new");
        TicketRecord coderStarted = await CreateTicketAsync(TicketRole.Coder, "Coder started");
        await CreateTicketAsync(TicketRole.Tester, "Tester new");
        coderStarted = (await _harness.Queue.SubmitAsync(
            new ChangeTicketState("lead-a", coderStarted.Number, TicketRole.Coder, 1, TicketState.InProgress))).Record!;

        Assert.Equal(claimed, _harness.Store.FindTask(claimed.Id));
        Assert.Null(_harness.Store.FindTask(99));
        Assert.Equal([fresh], _harness.Store.ListTasks(TaskState.New));
        Assert.Equal([claimed], _harness.Store.ListTasks(TaskState.InProgress));
        Assert.Equal(coderNew, _harness.Store.FindTicket(coderNew.Number));
        Assert.Null(_harness.Store.FindTicket(99));
        Assert.Equal([coderNew], _harness.Store.ListTickets(TicketRole.Coder, TicketState.New));
        Assert.Equal([coderStarted], _harness.Store.ListTickets(TicketRole.Coder, TicketState.InProgress));
        Assert.Empty(_harness.Store.ListTickets(TicketRole.Reviewer, TicketState.New));
    }

    [Fact]
    public void ListTicketsByTask_ReturnsOnlyLinkedTicketsInNumberOrderAcrossRolesAndStates()
    {
        int taskId = _harness.Database.InsertTask(TaskState.New, null);
        int otherTaskId = _harness.Database.InsertTask(TaskState.New, null);
        int emptyTaskId = _harness.Database.InsertTask(TaskState.New, null);
        DateTimeOffset now = TrackingHarness.Start;
        TicketRecord earlier = new(2, taskId, TicketRole.Coder, "Implement", TicketState.New, null,
            "MAIL/CODER/IN/implement.md", 1, now, now);
        TicketRecord later = new(5, taskId, TicketRole.Reviewer, "Review", TicketState.Done, "Accepted",
            "MAIL/REVIEWER/IN/review.md", 3, now, now.AddHours(1));
        TicketRecord other = new(3, otherTaskId, TicketRole.Tester, "Test another task", TicketState.InProgress, null,
            "MAIL/TESTER/IN/test-other.md", 2, now, now);
        TicketRecord unlinked = new(1, null, TicketRole.Analyst, "Explore", TicketState.New, null,
            "MAIL/ANALYST/IN/explore.md", 1, now, now);
        _harness.Store.InsertTicket(later);
        _harness.Store.InsertTicket(other);
        _harness.Store.InsertTicket(earlier);
        _harness.Store.InsertTicket(unlinked);

        // Give the unordered lookup an index whose traversal returns ticket numbers in descending order.
        using (SqliteConnection connection = _harness.Database.Open())
        using (SqliteCommand command = connection.CreateCommand())
        {
            command.CommandText = "CREATE INDEX Test_Tickets_TaskId_NumberDesc ON Tickets (TaskId, Number DESC)";
            command.ExecuteNonQuery();
        }

        ITrackingStore store = _harness.Store;

        Assert.Equal([earlier, later], store.ListTicketsByTask(taskId));
        Assert.Equal([other], store.ListTicketsByTask(otherTaskId));
        Assert.Empty(store.ListTicketsByTask(emptyTaskId));
    }

    [Fact]
    public void InsertTicket_WithOffsetDates_StoresRoundTripUtcText()
    {
        DateTimeOffset createdAt = TrackingHarness.Start.ToOffset(TimeSpan.FromHours(3)).AddTicks(1_234_567);
        DateTimeOffset updatedAt = createdAt.AddMinutes(7);
        TicketRecord ticket = new(1, null, TicketRole.Reviewer, "Проверка", TicketState.Done,
            string.Empty, "MAIL/REVIEWER/IN/check.md", 3, createdAt, updatedAt);
        _harness.Store.InsertTicket(ticket);

        TicketRecord? stored = _harness.Store.FindTicket(ticket.Number);
        Assert.NotNull(stored);
        Assert.Equal(ticket, stored);
        Assert.Equal(TimeSpan.Zero, stored.CreatedAt.Offset);
        Assert.Equal(TimeSpan.Zero, stored.UpdatedAt.Offset);

        using SqliteConnection connection = _harness.Database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT CreatedAt, UpdatedAt FROM Tickets WHERE Number = 1";
        using SqliteDataReader reader = command.ExecuteReader();
        Assert.True(reader.Read());
        Assert.Equal("2026-12-13T17:52:00.1234567Z", reader.GetString(0));
        Assert.Equal("2026-12-13T17:59:00.1234567Z", reader.GetString(1));
    }

    [Fact]
    public async Task Update_WithStaleVersion_LeavesStoredTaskAndTicketUnchanged()
    {
        TaskRecord task = await _harness.CreateClaimedTaskAsync("lead-a");
        TicketRecord ticket = await CreateTicketAsync(TicketRole.Coder, "Ticket");
        ticket = (await _harness.Queue.SubmitAsync(new ChangeTicketState(
            "lead-a", ticket.Number, ticket.Role, ticket.Version, TicketState.InProgress))).Record!;

        TaskRecord taskChange = task with { State = TaskState.Paused, Version = task.Version + 1 };
        TicketRecord ticketChange = ticket with { State = TicketState.Done, Version = ticket.Version + 1, Outcome = "Accepted" };

        Assert.False(_harness.Store.UpdateTask(taskChange, task.Version - 1));
        Assert.False(_harness.Store.UpdateTicket(ticketChange, ticket.Version - 1));
        Assert.Equal(task, _harness.Store.FindTask(task.Id));
        Assert.Equal(ticket, _harness.Store.FindTicket(ticket.Number));
    }

    [Theory]
    [InlineData("ЯДРО", new[] { 1 })]
    [InlineData("модель", new[] { 1 })]
    [InlineData("QUEUE", new[] { 2 })]
    [InlineData("o", new[] { 2, 3 })]
    [InlineData("absent", new int[0])]
    public async Task SearchTickets_MatchesTitleFragmentIgnoringCaseInAnyAlphabet(string fragment, int[] expectedNumbers)
    {
        await CreateTicketAsync(TicketRole.Coder, "Ядро: МОДЕЛЬ задач");
        await CreateTicketAsync(TicketRole.Coder, "Command queue");
        await CreateTicketAsync(TicketRole.Tester, "Proxy run");

        IReadOnlyList<TicketRecord> found = _harness.Store.SearchTickets(fragment);

        Assert.Equal(expectedNumbers, found.Select(ticket => ticket.Number));
    }

    private async Task<TicketRecord> CreateTicketAsync(TicketRole role, string title) =>
        (await _harness.Queue.SubmitAsync(new CreateTicket("lead-a", role, title, "ticket"))).Record!;
}
