using Microsoft.Data.Sqlite;
using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

/// <summary>The change journal: one line per executed change, written in the same transaction as the change.</summary>
public sealed class JournalTests : IDisposable
{
    private const string TicketPath = "MAIL/CODER/IN/T0001_20261213-2055_CODER_ticket.md";

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void ExecutedChanges_EachWriteOneLineWithTheChange()
    {
        ExecuteThenTick(new GetOrCreateTask(SessionA, "Task"));
        ExecuteThenTick(new ClaimTask(SessionB, 1, 1));
        ExecuteThenTick(new ChangeTaskState(SessionB, 1, 2, TaskState.Paused));
        IssuedTicket issued = ExecuteThenTick(new GetOrCreateTicket(SessionB, TicketRole.Coder, "Ticket", 1));
        ExecuteThenTick(new CommitTicket(SessionC, 1, TicketRole.Coder, 1, _harness.WriteStatement(issued)));
        ExecuteThenTick(new ChangeTicketState(SessionC, 1, TicketRole.Coder, 2, TicketState.Done, "Accepted"));
        ExecuteThenTick(new GetOrCreateTask(null, "Task from an unknown session"));

        Assert.Equal(
            [
                new JournalRow(1, "2026-12-13T17:52:00.0000000Z", SessionA, "CREATED", "TASK", 1, null, "NEW", null, 1, null, null),
                new JournalRow(2, "2026-12-13T17:53:00.0000000Z", SessionB, "CLAIMED", "TASK", 1, "NEW", "IN_PROGRESS", 1, 2, null, null),
                new JournalRow(3, "2026-12-13T17:54:00.0000000Z", SessionB, "STATE_CHANGED", "TASK", 1, "IN_PROGRESS", "PAUSED", 2, 3, null, null),
                new JournalRow(4, "2026-12-13T17:55:00.0000000Z", SessionB, "CREATED", "TICKET", 1, null, "NEW", null, 1, null, null),
                new JournalRow(5, "2026-12-13T17:56:00.0000000Z", SessionC, "PUBLISHED", "TICKET", 1, "NEW", "IN_PROGRESS", 1, 2, null, TicketPath),
                new JournalRow(6, "2026-12-13T17:57:00.0000000Z", SessionC, "STATE_CHANGED", "TICKET", 1, "IN_PROGRESS", "DONE", 2, 3, "Accepted", TicketPath),
                new JournalRow(7, "2026-12-13T17:58:00.0000000Z", null, "CREATED", "TASK", 2, null, "NEW", null, 1, null, null),
            ],
            _harness.Database.ReadJournal());
    }

    [Fact]
    public void RejectedCommandsRepeatsAndReads_WriteNoLines()
    {
        TaskRecord newTask = _harness.Execute(new GetOrCreateTask(SessionA, "New task"));
        TaskRecord claimed = _harness.CreateClaimedTask(SessionA);
        TicketRecord ticket = _harness.IssueTicket(taskId: claimed.Id).Ticket;
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        Assert.Equal(4, journal.Count);

        string[] codes =
        [
            _harness.RejectionCodeOf(new GetOrCreateTask(SessionA, "")),
            _harness.RejectionCodeOf(new ClaimTask(SessionA, 42, 1)),
            _harness.RejectionCodeOf(new ChangeTicketState(SessionA, ticket.Number, TicketRole.Tester, 1, TicketState.Cancelled)),
            _harness.RejectionCodeOf(new ClaimTask(SessionA, newTask.Id, newTask.Version + 1)),
            _harness.RejectionCodeOf(new ChangeTaskState(SessionA, newTask.Id, newTask.Version, TaskState.InProgress)),
            _harness.RejectionCodeOf(new ClaimTask(SessionB, claimed.Id, claimed.Version)),
            _harness.RejectionCodeOf(new ChangeTicketState(SessionA, ticket.Number, TicketRole.Coder, 1, TicketState.Done)),
            _harness.RejectionCodeOf(new GetOrCreateTask(SessionA, "New task", "GF-9")),
            _harness.RejectionCodeOf(new CommitTicket(SessionA, ticket.Number, TicketRole.Coder, 1, "MAIL/CODER/IN/missing.md")),
        ];
        _harness.Database.InsertTicket(TicketState.New, TicketRecord.MaxNumber);
        codes = [.. codes, _harness.RejectionCodeOf(new GetOrCreateTicket(SessionA, TicketRole.Coder, "One too many"))];
        _harness.Execute(new GetOrCreateTask(SessionB, "New task"));
        _harness.Execute(new GetOrCreateTicket(SessionB, TicketRole.Coder, ticket.Title, claimed.Id));
        ITrackingStore store = _harness.Store;
        store.FindTask(newTask.Id);
        store.ListTasks(TaskState.New);
        store.FindTicket(ticket.Number);
        store.ListTickets(TicketRole.Coder, TicketState.New);
        store.ListTicketsByTask(claimed.Id);
        store.SearchTickets("Ticket");

        Assert.Equal(
            ["INVALID_ARGUMENT", "NOT_FOUND", "ROLE_MISMATCH", "VERSION_CONFLICT", "CLAIM_REQUIRED", "NOT_CLAIMABLE",
                "INVALID_TRANSITION", "EXTERNAL_ID_MISMATCH", "INVALID_ARGUMENT", "TICKET_NUMBERS_EXHAUSTED"],
            codes);
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void JournalInsertFails_CommandThrowsNothingIsStoredAndNextCommandWorks()
    {
        TaskRecord newTask = _harness.Execute(new GetOrCreateTask(SessionA, "New task"));
        TaskRecord claimed = _harness.CreateClaimedTask(SessionA);
        IssuedTicket draft = _harness.IssueTicket(title: "Draft");
        string draftPath = _harness.WriteStatement(draft);
        TicketRecord started = _harness.PublishTicket(_harness.IssueTicket(title: "Started"));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        _harness.Database.BreakJournal();

        AssertWriteFails(new GetOrCreateTask(SessionA, "Lost task"));
        AssertWriteFails(new ClaimTask(SessionA, newTask.Id, newTask.Version));
        AssertWriteFails(new ChangeTaskState(SessionA, claimed.Id, claimed.Version, TaskState.Paused));
        AssertWriteFails(new GetOrCreateTicket(SessionA, TicketRole.Coder, "Lost ticket"));
        AssertWriteFails(new CommitTicket(SessionA, draft.Ticket.Number, TicketRole.Coder, draft.Ticket.Version, draftPath));
        AssertWriteFails(new ChangeTicketState(SessionA, started.Number, TicketRole.Coder, started.Version, TicketState.Done));

        Assert.Equal([newTask], _harness.Store.ListTasks(TaskState.New));
        Assert.Equal(claimed, _harness.Store.FindTask(claimed.Id));
        Assert.Equal(2, _harness.Database.CountTickets());
        Assert.Equal(draft.Ticket, _harness.Store.FindTicket(draft.Ticket.Number));
        Assert.Equal(started, _harness.Store.FindTicket(started.Number));
        Assert.Equal(journal, _harness.Database.ReadJournal());

        _harness.Database.RestoreJournal();
        IssuedTicket next = _harness.IssueTicket(title: "Next ticket");

        // The rolled-back ticket did not use up its number.
        Assert.Equal(started.Number + 1, next.Ticket.Number);
        Assert.Equal(journal.Count + 1, _harness.Database.ReadJournal().Count);
    }

    /// <summary>Executes a command that must succeed, then moves the clock one minute on.</summary>
    private TRecord ExecuteThenTick<TRecord>(TrackingCommand<TRecord> command)
        where TRecord : class
    {
        TRecord record = _harness.Execute(command);
        _harness.Clock.Advance(TimeSpan.FromMinutes(1));
        return record;
    }

    private void AssertWriteFails<TRecord>(TrackingCommand<TRecord> command)
        where TRecord : class
    {
        SqliteException failure = Assert.Throws<SqliteException>(() => _harness.Runner.Execute(command));
        Assert.Contains("The journal is unavailable.", failure.Message, StringComparison.Ordinal);
    }
}
