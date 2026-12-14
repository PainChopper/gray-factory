using Microsoft.Data.Sqlite;
using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class ReadTests : IDisposable
{
    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void FindAndList_ReturnTasksAndTicketsByNumberRoleAndState()
    {
        TaskRecord inProgress = _harness.CreateTaskInProgress(SessionA);
        TaskRecord fresh = _harness.Execute(new GetOrCreateTask(SessionA, "Fresh task"));
        TicketRecord coderNew = _harness.IssueTicket(TicketRole.Coder, "Coder new").Ticket;
        TicketRecord coderStarted = _harness.PublishTicket(_harness.IssueTicket(TicketRole.Coder, "Coder started"));

        Assert.Equal(inProgress, _harness.Store.FindTask(inProgress.Id));
        Assert.Null(_harness.Store.FindTask(99));
        Assert.Equal([fresh], _harness.Store.ListTasks(TaskState.New));
        Assert.Equal([inProgress], _harness.Store.ListTasks(TaskState.InProgress));
        Assert.Equal(coderNew, _harness.Store.FindTicket(coderNew.Number));
        Assert.Null(_harness.Store.FindTicket(99));
        Assert.Equal([coderNew], _harness.Store.ListTickets(TicketRole.Coder, TicketState.New));
        Assert.Equal([coderStarted], _harness.Store.ListTickets(TicketRole.Coder, TicketState.InProgress));
        Assert.Empty(_harness.Store.ListTickets(TicketRole.Reviewer, TicketState.New));
    }

    /// <summary>Without a role, all roles; without a state, the tickets that are not closed: NEW and IN_PROGRESS.</summary>
    [Fact]
    public void ListTickets_WithoutRoleOrState_ReturnsAllRolesAndOnlyUnclosedTicketsInNumberOrder()
    {
        TicketRecord coderNew = _harness.IssueTicket(TicketRole.Coder, "Coder new").Ticket;
        TicketRecord testerStarted = _harness.PublishTicket(_harness.IssueTicket(TicketRole.Tester, "Tester started"));
        TicketRecord coderStarted = _harness.PublishTicket(_harness.IssueTicket(TicketRole.Coder, "Coder started"));
        TicketRecord coderPublished = _harness.PublishTicket(_harness.IssueTicket(TicketRole.Coder, "Coder done"));
        TicketRecord coderDone = _harness.Execute(new ChangeTicketState(SessionA, coderPublished.Number, TicketState.Done));
        TicketRecord reviewerCancelled = _harness.Execute(
            new ChangeTicketState(SessionA, _harness.IssueTicket(TicketRole.Reviewer, "Reviewer cancelled").Ticket.Number, TicketState.Cancelled));

        Assert.Equal([coderNew, testerStarted, coderStarted], _harness.Store.ListTickets(null, null));
        Assert.Equal([coderNew, coderStarted], _harness.Store.ListTickets(TicketRole.Coder, null));
        Assert.Equal([coderNew], _harness.Store.ListTickets(null, TicketState.New));
        Assert.Equal([coderDone], _harness.Store.ListTickets(null, TicketState.Done));
        Assert.Equal([reviewerCancelled], _harness.Store.ListTickets(TicketRole.Reviewer, TicketState.Cancelled));
        Assert.Empty(_harness.Store.ListTickets(TicketRole.Tester, TicketState.Done));
    }

    [Fact]
    public void ListTicketsByTask_ReturnsOnlyLinkedTicketsInNumberOrderAcrossRolesAndStates()
    {
        int taskId = _harness.Database.InsertTask(TaskState.New, null);
        int otherTaskId = _harness.Database.InsertTask(TaskState.New, null);
        int emptyTaskId = _harness.Database.InsertTask(TaskState.New, null);
        DateTimeOffset now = TrackingHarness.Start;
        InsertTicket(new(0, null, TicketRole.Analyst, "Explore", TicketState.New, null,
            null, now, now));
        TicketRecord earlier = InsertTicket(new(0, taskId, TicketRole.Coder, "Implement", TicketState.New, null,
            null, now, now));
        TicketRecord other = InsertTicket(new(0, otherTaskId, TicketRole.Tester, "Test another task", TicketState.InProgress, null,
            "MAIL/TESTER/IN/test-other.md", now, now));
        TicketRecord later = InsertTicket(new(0, taskId, TicketRole.Reviewer, "Review", TicketState.Done, "Accepted",
            "MAIL/REVIEWER/IN/review.md", now, now.AddHours(1)));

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
        TicketRecord ticket = InsertTicket(new(0, null, TicketRole.Reviewer, "Проверка", TicketState.Done,
            string.Empty, "MAIL/REVIEWER/IN/check.md", createdAt, updatedAt));

        TicketRecord? stored = _harness.Store.FindTicket(ticket.Number);
        Assert.NotNull(stored);
        Assert.Equal(1, ticket.Number);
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

    [Theory]
    [InlineData("ЯДРО", new[] { 1 })]
    [InlineData("модель", new[] { 1 })]
    [InlineData("QUEUE", new[] { 2 })]
    [InlineData("o", new[] { 2, 3 })]
    [InlineData("absent", new int[0])]
    public void SearchTickets_MatchesTitleFragmentIgnoringCaseInAnyAlphabet(string fragment, int[] expectedNumbers)
    {
        _harness.IssueTicket(TicketRole.Coder, "Ядро: МОДЕЛЬ задач");
        _harness.IssueTicket(TicketRole.Coder, "Command queue");
        _harness.IssueTicket(TicketRole.Tester, "Proxy run");

        IReadOnlyList<TicketRecord> found = _harness.Store.SearchTickets(fragment);

        Assert.Equal(expectedNumbers, found.Select(ticket => ticket.Number));
    }

    /// <summary>Stores <paramref name="ticket"/> as it is, past the command rules and without a journal line; returns it with the number the database issued.</summary>
    private TicketRecord InsertTicket(TicketRecord ticket) =>
        _harness.Store.Write(transaction => transaction.InsertTicket(ticket));
}
