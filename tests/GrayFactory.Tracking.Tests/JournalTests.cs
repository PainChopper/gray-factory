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
        ExecuteThenTick(new GetOrCreateTask(SessionA, "Task", null, "antigravity"));
        ExecuteThenTick(new ChangeTaskState(SessionB, 1, TaskState.InProgress, "claude-code"));
        ExecuteThenTick(new ChangeTaskState(SessionB, 1, TaskState.Paused, "claude-code"));
        IssuedTicket issued = ExecuteThenTick(new GetOrCreateTicket(SessionB, TicketRole.Coder, "ticket", 1, "claude-code"));
        _harness.WriteStatement(issued);
        ExecuteThenTick(new CommitTicket(SessionC, 1, "codex"));
        ExecuteThenTick(new ChangeTicketState(SessionC, 1, TicketState.Done, "Accepted", "codex"));
        ExecuteThenTick(new GetOrCreateTask(null, "Task from an unknown session"));

        Assert.Equal(
            [
                new JournalRow(1, "2026-12-13T17:52:00.0000000Z", SessionA, "antigravity", "CREATED", "TASK", 1, null, "NEW", null, null),
                new JournalRow(2, "2026-12-13T17:53:00.0000000Z", SessionB, "claude-code", "STATE_CHANGED", "TASK", 1, "NEW", "IN_PROGRESS", null, null),
                new JournalRow(3, "2026-12-13T17:54:00.0000000Z", SessionB, "claude-code", "STATE_CHANGED", "TASK", 1, "IN_PROGRESS", "PAUSED", null, null),
                new JournalRow(4, "2026-12-13T17:55:00.0000000Z", SessionB, "claude-code", "CREATED", "TICKET", 1, null, "NEW", null, null),
                new JournalRow(5, "2026-12-13T17:56:00.0000000Z", SessionC, "codex", "PUBLISHED", "TICKET", 1, "NEW", "IN_PROGRESS", null, TicketPath),
                new JournalRow(6, "2026-12-13T17:57:00.0000000Z", SessionC, "codex", "STATE_CHANGED", "TICKET", 1, "IN_PROGRESS", "DONE", "Accepted", TicketPath),
                new JournalRow(7, "2026-12-13T17:58:00.0000000Z", null, null, "CREATED", "TASK", 2, null, "NEW", null, null),
            ],
            _harness.Database.ReadJournal());
    }

    [Fact]
    public void RejectedCommandsRepeatsAndReads_WriteNoLines()
    {
        TaskRecord newTask = _harness.Execute(new GetOrCreateTask(SessionA, "New task"));
        TaskRecord inProgress = _harness.CreateTaskInProgress(SessionA);
        TicketRecord ticket = _harness.IssueTicket(taskId: inProgress.Id).Ticket;
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        Assert.Equal(4, journal.Count);

        string[] codes =
        [
            _harness.RejectionCodeOf(new GetOrCreateTask(SessionA, "")),
            _harness.RejectionCodeOf(new ChangeTaskState(SessionA, 42, TaskState.Paused)),
            _harness.RejectionCodeOf(new ChangeTaskState(SessionB, inProgress.Id, TaskState.InProgress)),
            _harness.RejectionCodeOf(new ChangeTicketState(SessionA, ticket.Number, TicketState.Done)),
            _harness.RejectionCodeOf(new GetOrCreateTicket(SessionA, TicketRole.Tester, ticket.Name, inProgress.Id)),
            _harness.RejectionCodeOf(new CommitTicket(SessionA, ticket.Number)),
        ];
        _harness.Execute(new GetOrCreateTask(SessionB, "New task", "GF-9"));
        _harness.Execute(new GetOrCreateTicket(SessionB, TicketRole.Coder, ticket.Name, inProgress.Id));
        ITrackingStore store = _harness.Store;
        store.FindTask(newTask.Id);
        store.ListTasks(TaskState.New);
        store.FindTicket(ticket.Number);
        store.ListTickets(TicketRole.Coder, TicketState.New);
        store.ListTickets(null, null);
        store.ListTicketsByTask(inProgress.Id);
        store.SearchTickets("Ticket");

        Assert.Equal(
            ["INVALID_ARGUMENT", "NOT_FOUND", "INVALID_TRANSITION", "INVALID_TRANSITION", "ROLE_MISMATCH", "INVALID_ARGUMENT"],
            codes);
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void JournalInsertFails_CommandThrowsNothingIsStoredAndNextCommandWorks()
    {
        TaskRecord newTask = _harness.Execute(new GetOrCreateTask(SessionA, "New task"));
        TaskRecord inProgress = _harness.CreateTaskInProgress(SessionA);
        IssuedTicket draft = _harness.IssueTicket(name: "draft", taskId: inProgress.Id);
        _harness.WriteStatement(draft);
        TicketRecord started = _harness.PublishTicket(_harness.IssueTicket(name: "started", taskId: inProgress.Id));
        TaskRecord inReview = _harness.Execute(new ChangeTaskState(SessionA, _harness.CreateTaskInProgress(SessionA, "In review").Id, TaskState.InReview));
        _harness.Execute(new LinkTasks(SessionA, newTask.Id, TaskLinkKind.Related, inReview.Id));
        IReadOnlyList<TaskLink> links = _harness.Store.ReadSnapshot().TaskLinks;
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        _harness.Database.BreakJournal();

        AssertWriteFails(new GetOrCreateTask(SessionA, "Lost task"));
        AssertWriteFails(new ChangeTaskState(SessionA, newTask.Id, TaskState.InProgress));
        AssertWriteFails(new ChangeTaskState(SessionA, inProgress.Id, TaskState.Paused));
        AssertWriteFails(new GetOrCreateTicket(SessionA, TicketRole.Coder, "lost-ticket", inProgress.Id));
        AssertWriteFails(new CommitTicket(SessionA, draft.Ticket.Number));
        AssertWriteFails(new ChangeTicketState(SessionA, started.Number, TicketState.Done));
        AssertWriteFails(new ReturnTask(null, inReview.Id, "Lost remark"));
        AssertWriteFails(new RenameTask(SessionA, inProgress.Id, "Lost title"));
        AssertWriteFails(new SetTaskDescription(SessionA, inProgress.Id, "Lost description"));
        AssertWriteFails(new LinkTasks(SessionA, inProgress.Id, TaskLinkKind.Blocks, newTask.Id));
        AssertWriteFails(new UnlinkTasks(SessionA, newTask.Id, inReview.Id));

        _harness.Database.RestoreJournal();
        Assert.Equal([newTask], _harness.Store.ListTasks(TaskState.New));
        Assert.Equal(inProgress, _harness.Store.FindTask(inProgress.Id));
        Assert.Equal(inReview, _harness.Store.FindTask(inReview.Id));
        Assert.Equal(links, _harness.Store.ReadSnapshot().TaskLinks);
        Assert.Equal(2, _harness.Database.CountTickets());
        Assert.Equal(draft.Ticket, _harness.Store.FindTicket(draft.Ticket.Number));
        Assert.Equal(started, _harness.Store.FindTicket(started.Number));
        Assert.Equal(journal, _harness.Database.ReadJournal());

        IssuedTicket next = _harness.IssueTicket(name: "next-ticket", taskId: inProgress.Id);

        // The rolled-back ticket did not use up its number.
        Assert.Equal(started.Number + 1, next.Ticket.Number);
        Assert.Equal(journal.Count + 1, _harness.Database.ReadJournal().Count);
    }

    /// <summary>A new title, description or link is not a move: the last mover stays the one who changed the state or returned the task.</summary>
    [Fact]
    public void ReadSnapshot_ContentChangedAfterTheLastMove_LastActivityStaysThatOfTheMove()
    {
        TaskRecord task = _harness.CreateTaskInProgress(SessionA);
        TaskRecord other = _harness.Execute(new GetOrCreateTask(SessionA, "Other"));
        _harness.Execute(new ChangeTaskState(SessionB, task.Id, TaskState.InReview, "codex"));
        TrackingCommand<TaskRecord>[] contentChanges =
            [new RenameTask(SessionC, task.Id, "Renamed", "antigravity"), new SetTaskDescription(SessionC, task.Id, "Described", "antigravity")];
        TrackingCommand<TaskWithLinks>[] linkChanges =
            [new LinkTasks(SessionC, task.Id, TaskLinkKind.Blocks, other.Id, "antigravity"), new UnlinkTasks(SessionC, task.Id, other.Id, "antigravity")];

        Assert.All(contentChanges, AssertIsNoMove);
        Assert.All(linkChanges, AssertIsNoMove);

        _harness.Execute(new ReturnTask(null, task.Id, "Remark", Client: "owner"));
        Assert.Equal(new EntityLastActivity("owner", null), LastMove());

        void AssertIsNoMove<TRecord>(TrackingCommand<TRecord> command)
            where TRecord : class
        {
            _harness.Execute(command);
            Assert.Equal(new EntityLastActivity("codex", SessionB), LastMove());
        }

        EntityLastActivity LastMove() => _harness.Store.ReadSnapshot().Activities.Tasks[task.Id];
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
        Assert.Contains("journal is broken", failure.Message, StringComparison.Ordinal);
    }
}
