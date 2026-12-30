using Microsoft.Data.Sqlite;
using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class TicketCommandTests : IDisposable
{
    /// <summary>The path of the first ticket, created at <see cref="TrackingHarness.Start"/>: 20:52 local time.</summary>
    private const string FirstPath = "MAIL/CODER/IN/T0001_20261213-2052_CODER_ticket.md";

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void GetOrCreateTicket_WithTask_CreatesUnpublishedTicketsAndReturnsTheirPaths()
    {
        TaskRecord task = _harness.CreateTaskInProgress(SessionA);

        CommandResult<IssuedTicket> first = _harness.Runner.Execute(
            new GetOrCreateTicket(SessionA, TicketRole.Coder, " server-rename ", task.Id, "claude-code"));
        _harness.Clock.Advance(TimeSpan.FromMinutes(70));
        CommandResult<IssuedTicket> second = _harness.Runner.Execute(
            new GetOrCreateTicket(null, TicketRole.Analyst, "Хранилище", task.Id));

        DateTimeOffset later = TrackingHarness.Start.AddMinutes(70);
        TicketRecord expectedFirst = new(
            1, task.Id, TicketRole.Coder, "server-rename", TicketState.New, null, null,
            TrackingHarness.Start, TrackingHarness.Start, "claude-code", SessionA);
        TicketRecord expectedSecond = new(
            2, task.Id, TicketRole.Analyst, "Хранилище", TicketState.New, null, null, later, later, null, null);
        Assert.Equal(new IssuedTicket(expectedFirst, "MAIL/CODER/IN/T0001_20261213-2052_CODER_server-rename.md"), first.Record);
        Assert.Equal(new IssuedTicket(expectedSecond, "MAIL/ANALYST/IN/T0002_20261213-2202_ANALYST_Хранилище.md"), second.Record);
        Assert.Equal(expectedFirst, _harness.Store.FindTicket(1));
        Assert.Equal(expectedSecond, _harness.Store.FindTicket(2));
    }

    /// <summary>
    /// The repeat comes later, from another session, with spaces around the name. While the ticket is not closed it
    /// must return the stored ticket with its path, issue no number and write nothing.
    /// </summary>
    [Theory]
    [InlineData(TicketState.New)]
    [InlineData(TicketState.InProgress)]
    public void GetOrCreateTicket_SameTaskAndNameWhileNotClosed_ReturnsStoredTicketUnchanged(TicketState state)
    {
        int taskId = _harness.CreateTaskInProgress(SessionA).Id;
        IssuedTicket issued = _harness.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "ticket", taskId));
        BringTo(issued, state);
        TicketRecord stored = _harness.Store.FindTicket(issued.Ticket.Number)!;
        Assert.Equal(state, stored.State);
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        CommandResult<IssuedTicket> repeated = _harness.Runner.Execute(
            new GetOrCreateTicket(SessionB, TicketRole.Coder, "  ticket ", taskId));

        Assert.True(repeated.IsExecuted);
        Assert.Equal(new IssuedTicket(stored, FirstPath), repeated.Record);
        Assert.Equal(issued.TicketPath, repeated.Record.TicketPath);
        Assert.Equal(stored, _harness.Store.FindTicket(stored.Number));
        Assert.Equal(journal, _harness.Database.ReadJournal());
        Assert.Equal(stored.Number + 1, _harness.IssueTicket(name: "next").Ticket.Number);
    }

    /// <summary>A closed ticket does not hold its name: the same call creates a new ticket with a new number and path, and the closed one stays as it was.</summary>
    [Theory]
    [InlineData(TicketState.Done)]
    [InlineData(TicketState.Rejected)]
    [InlineData(TicketState.Cancelled)]
    public void GetOrCreateTicket_SameNameAfterTheTicketWasClosed_CreatesNewTicket(TicketState closedState)
    {
        IssuedTicket issued = _harness.IssueTicket();
        BringTo(issued, closedState);
        TicketRecord closed = _harness.Store.FindTicket(issued.Ticket.Number)!;
        Assert.Equal(closedState, closed.State);
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        IssuedTicket again = _harness.IssueTicket();

        TicketRecord expected = new(
            2, issued.Ticket.TaskId, TicketRole.Coder, "ticket", TicketState.New, null, null,
            TrackingHarness.Start.AddHours(1), TrackingHarness.Start.AddHours(1), null, SessionA);
        Assert.Equal(new IssuedTicket(expected, "MAIL/CODER/IN/T0002_20261213-2152_CODER_ticket.md"), again);
        Assert.Equal(closed, _harness.Store.FindTicket(closed.Number));
        Assert.Equal(expected, _harness.Store.FindTicket(2));
        Assert.Equal(again, _harness.IssueTicket());
    }

    [Fact]
    public void GetOrCreateTicket_SameKeyForOtherRole_RejectedWithStoredTicket()
    {
        IssuedTicket issued = _harness.IssueTicket(TicketRole.Coder, "ticket");
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        CommandResult<IssuedTicket> result = _harness.Runner.Execute(new GetOrCreateTicket(SessionA, TicketRole.Tester, "ticket", issued.Ticket.TaskId));

        Assert.False(result.IsExecuted);
        Assert.Equal("ROLE_MISMATCH", result.RejectionCode);
        Assert.Equal("Ticket T0001 with this task and name is addressed to CODER, not TESTER.", result.Rejection);
        Assert.Equal(issued, result.Record);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void GetOrCreateTicket_NameInOtherCaseOrOtherTask_CreatesAnotherTicket()
    {
        int taskId = _harness.CreateTaskInProgress(SessionA).Id;

        int[] numbers =
        [
            _harness.IssueTicket(name: "ticket").Ticket.Number,
            _harness.IssueTicket(name: "Ticket").Ticket.Number,
            _harness.IssueTicket(name: "ticket", taskId: taskId).Ticket.Number,
        ];

        Assert.Equal([1, 2, 3], numbers);
    }

    [Fact]
    public void GetOrCreateTicket_NameWithADot_IsAcceptedAndKeptInTheTicketPath()
    {
        IssuedTicket issued = _harness.IssueTicket(name: "review.v2");

        Assert.EndsWith("_review.v2.md", issued.TicketPath, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("", "The ticket name is required.")]
    [InlineData("   ", "The ticket name is required.")]
    [InlineData("two words", "The ticket name 'two words' is not allowed")]
    [InlineData("tab\tname", "is not allowed")]
    [InlineData("sub/name", "The ticket name 'sub/name' is not allowed")]
    [InlineData("sub\\name", "The ticket name 'sub\\name' is not allowed")]
    [InlineData("a*b", "The ticket name 'a*b' is not allowed")]
    [InlineData("a?b", "The ticket name 'a?b' is not allowed")]
    [InlineData("a\"b", "is not allowed")]
    [InlineData("a<b", "The ticket name 'a<b' is not allowed")]
    [InlineData("a>b", "The ticket name 'a>b' is not allowed")]
    [InlineData("a|b", "The ticket name 'a|b' is not allowed")]
    [InlineData("a:b", "The ticket name 'a:b' is not allowed")]
    [InlineData("a\0b", "is not allowed")]
    [InlineData("a\u001fb", "is not allowed")]
    public void GetOrCreateTicket_NameEmptyOrNotAllowedInFileName_RejectedAndNothingStored(string name, string reasonPart)
    {
        CommandResult<IssuedTicket> result = _harness.Runner.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, name, _harness.DefaultTaskId));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Contains(reasonPart, result.Rejection, StringComparison.Ordinal);
        Assert.Null(result.Record);
        Assert.Equal(0, _harness.Database.CountTickets());
        Assert.Empty(_harness.Database.ReadJournal());
    }

    [Fact]
    public void GetOrCreateTicket_MissingTask_RejectedAndNothingStored()
    {
        CommandResult<IssuedTicket> result = _harness.Runner.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "ticket", 42));

        Assert.False(result.IsExecuted);
        Assert.Equal("NOT_FOUND", result.RejectionCode);
        Assert.Equal("Task 42 does not exist.", result.Rejection);
        Assert.Equal(0, _harness.Database.CountTickets());
    }


    [Fact]
    public void GetOrCreateTicket_AfterLastTicketWasDeleted_DoesNotReuseItsNumber()
    {
        _harness.IssueTicket(name: "first");
        int deleted = _harness.IssueTicket(name: "second").Ticket.Number;
        _harness.Database.DeleteTicket(deleted);

        IssuedTicket next = _harness.IssueTicket(name: "third");

        Assert.Equal(deleted + 1, next.Ticket.Number);
    }

    /// <summary>The core does not count numbers: the 10000th ticket is refused by the <c>CHECK</c> of the database, which fails the command.</summary>
    [Fact]
    public void GetOrCreateTicket_AfterT9999_DatabaseRefusesTheNumberCommandFailsAndNothingIsStored()
    {
        _harness.Database.InsertTicket(TicketState.New, 9999);

        SqliteException failure = Assert.Throws<SqliteException>(
            () => _harness.Runner.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "one-too-many", _harness.DefaultTaskId)));

        Assert.Contains("CHECK constraint failed", failure.Message, StringComparison.Ordinal);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Empty(_harness.Database.ReadJournal());
    }

    [Fact]
    public void CommitTicket_WrittenStatement_RecordsPathAndStartsWork()
    {
        IssuedTicket issued = _harness.IssueTicket(name: "core-getorcreate");
        _harness.WriteStatement(issued);
        _harness.Clock.Advance(TimeSpan.FromMinutes(5));

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new CommitTicket(SessionA, issued.Ticket.Number));

        TicketRecord expected = issued.Ticket with
        {
            State = TicketState.InProgress,
            TicketPath = "MAIL/CODER/IN/T0001_20261213-2052_CODER_core-getorcreate.md",
            UpdatedAt = TrackingHarness.Start.AddMinutes(5),
        };
        Assert.Equal(expected, result.Record);
        Assert.Equal(issued.TicketPath, expected.TicketPath);
        Assert.Equal(expected, _harness.Store.FindTicket(expected.Number));
    }

    /// <summary>The only file that counts is the one at the path the ticket was issued with: another file in the directory does not publish it.</summary>
    [Fact]
    public void CommitTicket_NoFileAtTheTicketPath_RejectedNamingTheExpectedPath()
    {
        IssuedTicket issued = _harness.IssueTicket();
        string otherFile = Path.Combine(_harness.Database.DirectoryPath, "MAIL/CODER/IN/T0001_20261213-2052_CODER_other.md");
        Directory.CreateDirectory(Path.GetDirectoryName(otherFile)!);
        File.WriteAllText(otherFile, "# Other");
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new CommitTicket(SessionA, issued.Ticket.Number));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Contains($"The file '{FirstPath}' does not exist in the runtime root", result.Rejection, StringComparison.Ordinal);
        Assert.Equal(issued.Ticket, result.Record);
        Assert.Equal(issued.Ticket, _harness.Store.FindTicket(issued.Ticket.Number));
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Theory]
    [InlineData(2, false, "NOT_FOUND", "Ticket T0002 does not exist.")]
    [InlineData(1, true, "INVALID_TRANSITION", "Ticket T0001 is CANCELLED: only a NEW ticket is published. CANCELLED is a final state: the ticket cannot move any further.")]
    public void CommitTicket_UnknownOrNotNew_RejectedAndNothingWritten(int number, bool cancelFirst, string code, string reason)
    {
        IssuedTicket issued = _harness.IssueTicket();
        _harness.WriteStatement(issued);
        if (cancelFirst)
        {
            _harness.Execute(new ChangeTicketState(SessionA, 1, TicketState.Cancelled));
        }

        TicketRecord before = _harness.Store.FindTicket(1)!;
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new CommitTicket(SessionA, number));

        Assert.False(result.IsExecuted);
        Assert.Equal(code, result.RejectionCode);
        Assert.Equal(reason, result.Rejection);
        Assert.Equal(code == "NOT_FOUND" ? null : before, result.Record);
        Assert.Equal(before, _harness.Store.FindTicket(1));
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void CommitTicket_TicketInWork_RejectedNamingTheStatesItCanMoveTo()
    {
        TicketRecord published = _harness.PublishTicket(_harness.IssueTicket());

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new CommitTicket(SessionA, published.Number));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal(
            "Ticket T0001 is IN_PROGRESS: only a NEW ticket is published. From IN_PROGRESS the ticket can move to DONE, REJECTED, CANCELLED.",
            result.Rejection);
        Assert.Equal(published, result.Record);
    }

    [Fact]
    public void ChangeTicketState_NewToInProgress_RejectedBecauseOnlyPublishingStartsWork()
    {
        IssuedTicket issued = _harness.IssueTicket();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new ChangeTicketState(SessionA, 1, TicketState.InProgress));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Ticket T0001 is new and cannot move to IN_PROGRESS. From NEW the ticket can move to CANCELLED. It is taken into work by publishing its statement.", result.Rejection);
        Assert.Equal(issued.Ticket, result.Record);
        Assert.Equal(issued.Ticket, _harness.Store.FindTicket(1));
    }

    [Fact]
    public void ChangeTicketState_NewToCancelled_ExecutesWithoutPath()
    {
        IssuedTicket issued = _harness.IssueTicket();

        TicketRecord cancelled = _harness.Execute(new ChangeTicketState(SessionA, 1, TicketState.Cancelled, "Not needed"));

        TicketRecord expected = issued.Ticket with { State = TicketState.Cancelled, Outcome = "Not needed" };
        Assert.Equal(expected, cancelled);
        Assert.Equal(expected, _harness.Store.FindTicket(1));
    }

    [Fact]
    public void ChangeTicketState_PublishedThroughDone_RecordsOutcome()
    {
        TicketRecord published = _harness.PublishTicket(_harness.IssueTicket());
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        CommandResult<TicketRecord> done = _harness.Runner.Execute(
            new ChangeTicketState(SessionA, published.Number, TicketState.Done, "Accepted"));

        TicketRecord expected = published with
        {
            State = TicketState.Done,
            Outcome = "Accepted",
            UpdatedAt = TrackingHarness.Start.AddHours(1),
        };
        Assert.Equal(expected, done.Record);
        Assert.Equal(expected, _harness.Store.FindTicket(published.Number));
    }

    [Fact]
    public void ChangeTicketState_ClosedTicketClosedAgain_RejectedWithCurrentRecordAndOutcomeKept()
    {
        TicketRecord published = _harness.PublishTicket(_harness.IssueTicket());
        TicketRecord done = _harness.Execute(new ChangeTicketState(SessionA, published.Number, TicketState.Done, "Accepted"));

        CommandResult<TicketRecord> again = _harness.Runner.Execute(
            new ChangeTicketState(SessionB, published.Number, TicketState.Done, "Accepted twice"));

        Assert.False(again.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", again.RejectionCode);
        Assert.Equal(done, again.Record);
        Assert.Equal(done, _harness.Store.FindTicket(published.Number));
    }

    [Fact]
    public void ChangeTicketState_UnknownNumber_RejectedAndNothingWritten()
    {
        IssuedTicket issued = _harness.IssueTicket();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new ChangeTicketState(SessionA, 2, TicketState.Cancelled));

        Assert.False(result.IsExecuted);
        Assert.Equal("NOT_FOUND", result.RejectionCode);
        Assert.Equal("Ticket T0002 does not exist.", result.Rejection);
        Assert.Null(result.Record);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal(issued.Ticket, _harness.Store.FindTicket(issued.Ticket.Number));
    }

    [Fact]
    public void ChangeTicketState_NewTicketToDone_RejectedWithCurrentRecord()
    {
        IssuedTicket issued = _harness.IssueTicket();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new ChangeTicketState(SessionA, 1, TicketState.Done));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Ticket T0001 cannot move from NEW to DONE. From NEW the ticket can move to CANCELLED. It is taken into work by publishing its statement.", result.Rejection);
        Assert.Equal(issued.Ticket, result.Record);
    }

    [Fact]
    public void GetOrCreateTicket_CreatorClientAndSession_StoredOnceAndNeverChangedByRepeatCommitOrStateChange()
    {
        IssuedTicket issued = _harness.Execute(
            new GetOrCreateTicket(SessionA, TicketRole.Coder, "creator-stays", _harness.DefaultTaskId, "antigravity"));
        Assert.Equal(("antigravity", SessionA), (issued.Ticket.CreatedByClient, issued.Ticket.CreatedInSessionId));

        IssuedTicket repeated = _harness.Execute(
            new GetOrCreateTicket(SessionB, TicketRole.Coder, "creator-stays", _harness.DefaultTaskId, "claude-code"));
        Assert.Equal(("antigravity", SessionA), (repeated.Ticket.CreatedByClient, repeated.Ticket.CreatedInSessionId));

        _harness.WriteStatement(issued);
        TicketRecord committed = _harness.Execute(new CommitTicket(SessionB, issued.Ticket.Number, "claude-code"));
        Assert.Equal(("antigravity", SessionA), (committed.CreatedByClient, committed.CreatedInSessionId));

        TicketRecord done = _harness.Execute(new ChangeTicketState(SessionC, issued.Ticket.Number, TicketState.Done, "Accepted", "codex"));
        Assert.Equal(("antigravity", SessionA), (done.CreatedByClient, done.CreatedInSessionId));
        TicketRecord stored = _harness.Store.FindTicket(issued.Ticket.Number)!;
        Assert.Equal(("antigravity", SessionA), (stored.CreatedByClient, stored.CreatedInSessionId));
        Assert.Equal(
            [
                ("CREATED", "antigravity", SessionA),
                ("PUBLISHED", "claude-code", SessionB),
                ("STATE_CHANGED", "codex", SessionC),
            ],
            _harness.Database.ReadJournal().Select(row => (row.Event, row.Client, row.SessionId)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("Claude")]
    [InlineData("claude_code")]
    [InlineData("claude code")]
    [InlineData("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0")]
    public void TicketCommands_InvalidClient_RejectedWithInvalidArgumentAndNothingStored(string client)
    {
        IssuedTicket issued = _harness.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "valid-ticket", _harness.DefaultTaskId, "antigravity"));
        _harness.WriteStatement(issued);
        int journalCount = _harness.Database.ReadJournal().Count;

        CommandResult<IssuedTicket> createRejected = _harness.Runner.Execute(
            new GetOrCreateTicket(SessionA, TicketRole.Coder, "bad-client", _harness.DefaultTaskId, client));
        CommandResult<TicketRecord> commitRejected = _harness.Runner.Execute(
            new CommitTicket(SessionB, issued.Ticket.Number, client));
        CommandResult<TicketRecord> stateRejected = _harness.Runner.Execute(
            new ChangeTicketState(SessionB, issued.Ticket.Number, TicketState.Cancelled, null, client));

        Assert.False(createRejected.IsExecuted);
        Assert.Equal(RejectionCodes.InvalidArgument, createRejected.RejectionCode);
        Assert.Null(createRejected.Record);
        Assert.False(commitRejected.IsExecuted);
        Assert.Equal(RejectionCodes.InvalidArgument, commitRejected.RejectionCode);
        Assert.False(stateRejected.IsExecuted);
        Assert.Equal(RejectionCodes.InvalidArgument, stateRejected.RejectionCode);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal(journalCount, _harness.Database.ReadJournal().Count);
    }

    /// <summary>Takes a new ticket to <paramref name="state"/> through the commands.</summary>
    private void BringTo(IssuedTicket issued, TicketState state)
    {
        int number = issued.Ticket.Number;
        switch (state)
        {
            case TicketState.New:
                break;
            case TicketState.InProgress:
                _harness.PublishTicket(issued);
                break;
            case TicketState.Done:
                _harness.PublishTicket(issued);
                _harness.Execute(new ChangeTicketState(SessionA, number, TicketState.Done, "Accepted"));
                break;
            case TicketState.Rejected:
                _harness.PublishTicket(issued);
                _harness.Execute(new ChangeTicketState(SessionA, number, TicketState.Rejected, "Not accepted"));
                break;
            case TicketState.Cancelled:
                _harness.Execute(new ChangeTicketState(SessionA, number, TicketState.Cancelled));
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(state), state, "No path to this state in the test.");
        }
    }
}
