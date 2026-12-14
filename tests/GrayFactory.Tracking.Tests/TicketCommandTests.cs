using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class TicketCommandTests : IDisposable
{
    /// <summary>The file name prefix of the first ticket, created at <see cref="TrackingHarness.Start"/>: 20:52 local time.</summary>
    private const string FirstPrefix = "MAIL/CODER/IN/T0001_20261213-2052_CODER_";

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void GetOrCreateTicket_WithAndWithoutTask_CreatesUnpublishedTicketsAndReturnsFileNamePrefixes()
    {
        TaskRecord task = _harness.CreateClaimedTask(SessionA);

        CommandResult<IssuedTicket> first = _harness.Runner.Execute(
            new GetOrCreateTicket(SessionA, TicketRole.Coder, " Ядро: модель задач ", task.Id));
        _harness.Clock.Advance(TimeSpan.FromMinutes(70));
        CommandResult<IssuedTicket> second = _harness.Runner.Execute(
            new GetOrCreateTicket(null, TicketRole.Analyst, "Storage"));

        DateTimeOffset later = TrackingHarness.Start.AddMinutes(70);
        TicketRecord expectedFirst = new(
            1, task.Id, TicketRole.Coder, "Ядро: модель задач", TicketState.New, null, null, SessionA, 1,
            TrackingHarness.Start, TrackingHarness.Start);
        TicketRecord expectedSecond = new(
            2, null, TicketRole.Analyst, "Storage", TicketState.New, null, null, null, 1, later, later);
        Assert.Equal(new IssuedTicket(expectedFirst, FirstPrefix), first.Record);
        Assert.Equal(new IssuedTicket(expectedSecond, "MAIL/ANALYST/IN/T0002_20261213-2202_ANALYST_"), second.Record);
        Assert.Equal(expectedFirst, _harness.Store.FindTicket(1));
        Assert.Equal(expectedSecond, _harness.Store.FindTicket(2));
    }

    /// <summary>
    /// The repeat comes later, from another session, with spaces around the title. It must return the
    /// stored ticket in whatever state it is, issue no number and write nothing.
    /// </summary>
    [Theory]
    [InlineData(false, TicketState.New)]
    [InlineData(true, TicketState.New)]
    [InlineData(true, TicketState.InProgress)]
    [InlineData(false, TicketState.Done)]
    [InlineData(false, TicketState.Cancelled)]
    public void GetOrCreateTicket_SameTaskAndTitleAgain_ReturnsStoredTicketUnchanged(bool withTask, TicketState state)
    {
        int? taskId = withTask ? _harness.CreateClaimedTask(SessionA).Id : null;
        IssuedTicket issued = _harness.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "Ticket", taskId));
        BringTo(issued, state);
        TicketRecord stored = _harness.Store.FindTicket(issued.Ticket.Number)!;
        Assert.Equal(state, stored.State);
        Assert.Equal(SessionA, stored.CreatedInSessionId);
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        CommandResult<IssuedTicket> repeated = _harness.Runner.Execute(
            new GetOrCreateTicket(SessionB, TicketRole.Coder, "  Ticket ", taskId));

        Assert.True(repeated.IsExecuted);
        Assert.Equal(new IssuedTicket(stored, stored.TicketPath is null ? FirstPrefix : null), repeated.Record);
        Assert.Equal(stored, _harness.Store.FindTicket(stored.Number));
        Assert.Equal(journal, _harness.Database.ReadJournal());
        Assert.Equal(stored.Number + 1, _harness.IssueTicket(title: "Next").Ticket.Number);
    }

    [Fact]
    public void GetOrCreateTicket_SameKeyForOtherRole_RejectedWithStoredTicket()
    {
        IssuedTicket issued = _harness.IssueTicket(TicketRole.Coder, "Ticket");
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        CommandResult<IssuedTicket> result = _harness.Runner.Execute(new GetOrCreateTicket(SessionA, TicketRole.Tester, "Ticket"));

        Assert.False(result.IsExecuted);
        Assert.Equal("ROLE_MISMATCH", result.RejectionCode);
        Assert.Equal("Ticket T0001 with this task and title is addressed to CODER, not TESTER.", result.Rejection);
        Assert.Equal(issued, result.Record);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void GetOrCreateTicket_TitleInOtherCaseOrOtherTask_CreatesAnotherTicket()
    {
        int taskId = _harness.CreateClaimedTask(SessionA).Id;

        int[] numbers =
        [
            _harness.IssueTicket(title: "Ticket").Ticket.Number,
            _harness.IssueTicket(title: "ticket").Ticket.Number,
            _harness.IssueTicket(title: "Ticket", taskId: taskId).Ticket.Number,
        ];

        Assert.Equal([1, 2, 3], numbers);
    }

    [Theory]
    [InlineData("Title", 42, "NOT_FOUND", "Task 42 does not exist.")]
    [InlineData(" ", null, "INVALID_ARGUMENT", "The ticket title is required.")]
    public void GetOrCreateTicket_BlankTitleOrMissingTask_RejectedAndNothingStored(
        string title, int? taskId, string code, string reasonPrefix)
    {
        CommandResult<IssuedTicket> result = _harness.Runner.Execute(
            new GetOrCreateTicket(SessionA, TicketRole.Coder, title, taskId));

        Assert.False(result.IsExecuted);
        Assert.Equal(code, result.RejectionCode);
        Assert.StartsWith(reasonPrefix, result.Rejection, StringComparison.Ordinal);
        Assert.Equal(0, _harness.Database.CountTickets());
    }

    [Fact]
    public void GetOrCreateTicket_AfterLastTicketWasDeleted_DoesNotReuseItsNumber()
    {
        _harness.IssueTicket(title: "First");
        int deleted = _harness.IssueTicket(title: "Second").Ticket.Number;
        _harness.Database.DeleteTicket(deleted);

        IssuedTicket next = _harness.IssueTicket(title: "Third");

        Assert.Equal(deleted + 1, next.Ticket.Number);
    }

    [Fact]
    public void GetOrCreateTicket_AfterT9999_RejectedAndNothingStored()
    {
        _harness.Database.InsertTicket(TicketState.New, TicketRecord.MaxNumber);

        CommandResult<IssuedTicket> result = _harness.Runner.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "One too many"));

        Assert.False(result.IsExecuted);
        Assert.Equal("TICKET_NUMBERS_EXHAUSTED", result.RejectionCode);
        Assert.Equal("Ticket numbers are exhausted: T9999 is the last one.", result.Rejection);
        Assert.Equal(1, _harness.Database.CountTickets());
    }

    [Fact]
    public void CommitTicket_WrittenStatement_RecordsPathAndStartsWork()
    {
        IssuedTicket issued = _harness.IssueTicket();
        string path = _harness.WriteStatement(issued, "core-getorcreate");
        _harness.Clock.Advance(TimeSpan.FromMinutes(5));

        CommandResult<TicketRecord> result = _harness.Runner.Execute(
            new CommitTicket(SessionA, issued.Ticket.Number, TicketRole.Coder, issued.Ticket.Version, path));

        TicketRecord expected = issued.Ticket with
        {
            State = TicketState.InProgress,
            TicketPath = "MAIL/CODER/IN/T0001_20261213-2052_CODER_core-getorcreate.md",
            Version = 2,
            UpdatedAt = TrackingHarness.Start.AddMinutes(5),
        };
        Assert.Equal(expected, result.Record);
        Assert.Equal(expected, _harness.Store.FindTicket(expected.Number));
    }

    /// <summary>
    /// The statement is written under its right name before every attempt, so only the form of the given path or the
    /// absence of its file can cause the rejection. <c>{root}</c> stands for the runtime root, <c>{rootName}</c> for
    /// its directory name and <c>{prefix}</c> for the expected file name prefix.
    /// </summary>
    [Theory]
    [InlineData("{prefix}.md", false)]
    [InlineData("{prefix}two words.md", false)]
    [InlineData("{prefix}sub/ticket.md", false)]
    [InlineData("{prefix}ticket.txt", false)]
    [InlineData("MAIL/CODER/IN/T0002_20261213-2052_CODER_ticket.md", false)]
    [InlineData("MAIL/TESTER/IN/T0001_20261213-2052_TESTER_ticket.md", false)]
    [InlineData("MAIL/CODER/IN/T0001_20261213-1752_CODER_ticket.md", false)]
    [InlineData("../{rootName}/{prefix}ticket.md", false)]
    [InlineData("{root}/{prefix}ticket.md", false)]
    [InlineData("{prefix}missing.md", true)]
    public void CommitTicket_PathNotOfThisTicketOrFileMissing_RejectedAsInvalidArgument(string template, bool fileMissing)
    {
        IssuedTicket issued = _harness.IssueTicket();
        _harness.WriteStatement(issued);
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        string path = template
            .Replace("{root}", _harness.Database.DirectoryPath, StringComparison.Ordinal)
            .Replace("{rootName}", Path.GetFileName(_harness.Database.DirectoryPath), StringComparison.Ordinal)
            .Replace("{prefix}", issued.FileNamePrefix, StringComparison.Ordinal);

        CommandResult<TicketRecord> result = _harness.Runner.Execute(
            new CommitTicket(SessionA, issued.Ticket.Number, TicketRole.Coder, issued.Ticket.Version, path));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Contains(
            fileMissing ? $"The file '{path}' does not exist in the runtime root" : $"expected '{FirstPrefix}<slug>.md'",
            result.Rejection,
            StringComparison.Ordinal);
        Assert.Equal(issued.Ticket, result.Record);
        Assert.Equal(issued.Ticket, _harness.Store.FindTicket(issued.Ticket.Number));
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Theory]
    [InlineData(2, TicketRole.Coder, 1, false, "NOT_FOUND", "Ticket T0002 does not exist.")]
    [InlineData(1, TicketRole.Tester, 1, false, "ROLE_MISMATCH", "Ticket T0001 is addressed to CODER, not TESTER.")]
    [InlineData(1, TicketRole.Coder, 2, false, "VERSION_CONFLICT", "Ticket T0001 has changed: expected version 2, current version 1.")]
    [InlineData(1, TicketRole.Coder, 2, true, "INVALID_TRANSITION", "Ticket T0001 is CANCELLED: only a NEW ticket is published. CANCELLED is a final state: the ticket cannot move any further.")]
    public void CommitTicket_UnknownOtherRoleStaleOrNotNew_RejectedAndNothingWritten(
        int number, TicketRole role, int expectedVersion, bool cancelFirst, string code, string reason)
    {
        IssuedTicket issued = _harness.IssueTicket();
        string path = _harness.WriteStatement(issued);
        if (cancelFirst)
        {
            _harness.Execute(new ChangeTicketState(SessionA, 1, TicketRole.Coder, 1, TicketState.Cancelled));
        }

        TicketRecord before = _harness.Store.FindTicket(1)!;
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(new CommitTicket(SessionA, number, role, expectedVersion, path));

        Assert.False(result.IsExecuted);
        Assert.Equal(code, result.RejectionCode);
        Assert.Equal(reason, result.Rejection);
        Assert.Equal(code is "NOT_FOUND" or "ROLE_MISMATCH" ? null : before, result.Record);
        Assert.Equal(before, _harness.Store.FindTicket(1));
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void CommitTicket_TicketInWork_RejectedNamingTheStatesItCanMoveTo()
    {
        TicketRecord published = _harness.PublishTicket(_harness.IssueTicket());
        const string path = "MAIL/CODER/IN/T0001_20261213-2052_CODER_again.md";

        CommandResult<TicketRecord> result = _harness.Runner.Execute(
            new CommitTicket(SessionA, published.Number, TicketRole.Coder, published.Version, path));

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

        CommandResult<TicketRecord> result = _harness.Runner.Execute(
            new ChangeTicketState(SessionA, 1, TicketRole.Coder, 1, TicketState.InProgress));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Ticket T0001 is new: it is taken into work by publishing its statement.", result.Rejection);
        Assert.Equal(issued.Ticket, result.Record);
        Assert.Equal(issued.Ticket, _harness.Store.FindTicket(1));
    }

    [Fact]
    public void ChangeTicketState_NewToCancelled_ExecutesWithoutPath()
    {
        IssuedTicket issued = _harness.IssueTicket();

        TicketRecord cancelled = _harness.Execute(new ChangeTicketState(SessionA, 1, TicketRole.Coder, 1, TicketState.Cancelled, "Not needed"));

        TicketRecord expected = issued.Ticket with { State = TicketState.Cancelled, Outcome = "Not needed", Version = 2 };
        Assert.Equal(expected, cancelled);
        Assert.Equal(expected, _harness.Store.FindTicket(1));
    }

    [Fact]
    public void ChangeTicketState_PublishedThroughDone_RecordsOutcome()
    {
        TicketRecord published = _harness.PublishTicket(_harness.IssueTicket());
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        CommandResult<TicketRecord> done = _harness.Runner.Execute(
            new ChangeTicketState(SessionA, published.Number, TicketRole.Coder, 2, TicketState.Done, "Accepted"));

        TicketRecord expected = published with
        {
            State = TicketState.Done,
            Outcome = "Accepted",
            Version = 3,
            UpdatedAt = TrackingHarness.Start.AddHours(1),
        };
        Assert.Equal(expected, done.Record);
        Assert.Equal(expected, _harness.Store.FindTicket(published.Number));
    }

    [Theory]
    [InlineData(2, TicketRole.Coder, "NOT_FOUND", "Ticket T0002 does not exist.")]
    [InlineData(1, TicketRole.Tester, "ROLE_MISMATCH", "Ticket T0001 is addressed to CODER, not TESTER.")]
    public void ChangeTicketState_UnknownNumberOrOtherRole_RejectedAndNothingWritten(
        int number, TicketRole role, string code, string reason)
    {
        IssuedTicket issued = _harness.IssueTicket();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(
            new ChangeTicketState(SessionA, number, role, 1, TicketState.Cancelled));

        Assert.False(result.IsExecuted);
        Assert.Equal(code, result.RejectionCode);
        Assert.Equal(reason, result.Rejection);
        Assert.Null(result.Record);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal(issued.Ticket, _harness.Store.FindTicket(issued.Ticket.Number));
    }

    [Fact]
    public void ChangeTicketState_StaleVersion_RejectedWithFreshState()
    {
        TicketRecord published = _harness.PublishTicket(_harness.IssueTicket());

        CommandResult<TicketRecord> result = _harness.Runner.Execute(
            new ChangeTicketState(SessionB, published.Number, TicketRole.Coder, 1, TicketState.Cancelled));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Ticket T0001 has changed: expected version 1, current version 2.", result.Rejection);
        Assert.Equal(published, result.Record);
        Assert.Equal(published, _harness.Store.FindTicket(published.Number));
    }

    [Fact]
    public void ChangeTicketState_NewTicketToDone_RejectedWithCurrentRecord()
    {
        IssuedTicket issued = _harness.IssueTicket();

        CommandResult<TicketRecord> result = _harness.Runner.Execute(
            new ChangeTicketState(SessionA, 1, TicketRole.Coder, 1, TicketState.Done));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Ticket T0001 cannot move from NEW to DONE. From NEW the ticket can move to CANCELLED. It is taken into work by publishing its statement.", result.Rejection);
        Assert.Equal(issued.Ticket, result.Record);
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
                _harness.Execute(new ChangeTicketState(SessionA, number, TicketRole.Coder, 2, TicketState.Done, "Accepted"));
                break;
            case TicketState.Cancelled:
                _harness.Execute(new ChangeTicketState(SessionA, number, TicketRole.Coder, 1, TicketState.Cancelled));
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(state), state, "No path to this state in the test.");
        }
    }
}
