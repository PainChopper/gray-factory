using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class TaskCommandTests : IDisposable
{
    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void GetOrCreateTask_NewTitle_StoresTrimmedTitleWithoutSessionOfTheTask()
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new GetOrCreateTask(SessionA, "  Ядро сервера\t", "GF-1", "antigravity"));

        TaskRecord expected = new(
            1, "GF-1", "Ядро сервера", null, TaskState.New, TrackingHarness.Start, TrackingHarness.Start,
            "antigravity", SessionA, null);
        Assert.Null(result.RejectionCode);
        Assert.Null(result.Rejection);
        Assert.Equal(expected, result.Record);
        Assert.Equal(expected, _harness.Store.FindTask(1));
        JournalRow journal = Assert.Single(_harness.Database.ReadJournal());
        Assert.Equal(("antigravity", SessionA), (journal.Client, journal.SessionId));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void GetOrCreateTask_BlankTitle_RejectedAndNothingStored(string title)
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new GetOrCreateTask(SessionA, title));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Equal("The task title is required.", result.Rejection);
        Assert.Empty(_harness.Store.ListTasks(TaskState.New));
    }

    /// <summary>The runner checks the session hash of every command the same way; a task command stands for all.</summary>
    [Theory]
    [InlineData("")]
    [InlineData("session-1")]
    [InlineData("0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF")]
    [InlineData("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcde")]
    [InlineData("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdefa")]
    [InlineData("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdeg")]
    public void GetOrCreateTask_SessionIdNotASha256Hash_RejectedAndNothingStored(string sessionId)
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new GetOrCreateTask(sessionId, "Task"));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.StartsWith($"The session ID '{sessionId}' is not a SHA-256 hash", result.Rejection, StringComparison.Ordinal);
        Assert.Empty(_harness.Store.ListTasks(TaskState.New));
        Assert.Empty(_harness.Database.ReadJournal());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t\r\n")]
    public void GetOrCreateTask_BlankExternalId_CreatesTaskWithoutNumberAndRepeatReturnsIt(string externalId)
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", externalId));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        TaskRecord repeated = _harness.Execute(new GetOrCreateTask(SessionA, "Task", externalId));
        TaskRecord other = _harness.Execute(new GetOrCreateTask(SessionA, "Other task", externalId));

        Assert.Null(created.ExternalId);
        Assert.Equal(created, repeated);
        Assert.Null(other.ExternalId);
        Assert.NotEqual(created.Id, other.Id);
        Assert.Equal(journal.Count + 1, _harness.Database.ReadJournal().Count);
    }

    /// <summary>The external number is a plain field: trimmed, stored when the task is created, and shared by tasks that carry the same one.</summary>
    [Fact]
    public void GetOrCreateTask_ExternalIdWithSurroundingSpaces_StoredTrimmedAndTwoTasksMayShareIt()
    {
        TaskRecord first = _harness.Execute(new GetOrCreateTask(SessionA, "Task", "  GF-1 "));

        TaskRecord second = _harness.Execute(new GetOrCreateTask(SessionA, "Other task", " GF-1"));

        Assert.Equal("GF-1", first.ExternalId);
        Assert.Equal("GF-1", second.ExternalId);
        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal([first, second], _harness.Store.ListTasks(TaskState.New));
    }

    /// <summary>
    /// The task is taken into work in between, so a repeat must return it in its current state, not recreate it,
    /// whatever external number the repeat carries.
    /// </summary>
    [Theory]
    [InlineData("Task", "GF-1")]
    [InlineData("Task", "GF-2")]
    [InlineData(" Task  ", null)]
    public void GetOrCreateTask_SameTitleAgain_ReturnsStoredTaskUnchangedWithoutJournalLine(string title, string? externalId)
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", "GF-1"));
        TaskRecord inProgress = _harness.Execute(new ChangeTaskState(SessionA, created.Id, TaskState.InProgress));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        CommandResult<TaskRecord> repeated = _harness.Runner.Execute(new GetOrCreateTask(SessionB, title, externalId));

        Assert.True(repeated.IsExecuted);
        Assert.Equal(inProgress, repeated.Record);
        Assert.Equal("GF-1", repeated.Record.ExternalId);
        Assert.Equal(inProgress, _harness.Store.FindTask(inProgress.Id));
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    /// <summary>Every state that is not closed holds the title: the repeat returns the stored task, issues no number and writes nothing.</summary>
    [Theory]
    [InlineData(TaskState.New)]
    [InlineData(TaskState.InProgress)]
    [InlineData(TaskState.Paused)]
    [InlineData(TaskState.Blocked)]
    [InlineData(TaskState.InReview)]
    public void GetOrCreateTask_SameTitleWhileNotClosed_ReturnsStoredTask(TaskState state)
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));
        TaskRecord stored = BringTo(created, state);
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        CommandResult<TaskRecord> repeated = _harness.Runner.Execute(new GetOrCreateTask(SessionB, " Task "));

        Assert.True(repeated.IsExecuted);
        Assert.Equal(stored, repeated.Record);
        Assert.Equal(state, repeated.Record.State);
        Assert.Equal(journal, _harness.Database.ReadJournal());
        Assert.Equal(stored.Id + 1, _harness.Execute(new GetOrCreateTask(SessionA, "Next")).Id);
    }

    /// <summary>A closed task does not hold its title: the same call creates a new task with a new number that can be taken into work, and the closed one stays as it was.</summary>
    [Theory]
    [InlineData(TaskState.Done)]
    [InlineData(TaskState.Cancelled)]
    public void GetOrCreateTask_SameTitleAfterTheTaskWasClosed_CreatesNewTaskThatCanBeTaken(TaskState closedState)
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", "GF-1"));
        TaskRecord closed = BringTo(created, closedState);
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        TaskRecord again = _harness.Execute(new GetOrCreateTask(SessionB, "Task", "GF-2"));
        TaskRecord taken = _harness.Execute(new ChangeTaskState(SessionB, again.Id, TaskState.InProgress));

        TaskRecord expected = new(
            2, "GF-2", "Task", null, TaskState.New, TrackingHarness.Start.AddHours(1), TrackingHarness.Start.AddHours(1),
            null, SessionB, null);
        Assert.Equal(expected, again);
        Assert.Equal((TaskState.InProgress, SessionB), (taken.State, taken.ClaimedInSessionId));
        Assert.Equal(closed, _harness.Store.FindTask(closed.Id));
        Assert.Equal(taken, _harness.Execute(new GetOrCreateTask(SessionA, "Task")));
    }

    /// <summary>The tickets of a closed task stay with it and do not move to the new task of the same title.</summary>
    [Fact]
    public void GetOrCreateTask_SameTitleAfterTheTaskWasClosed_TicketsStayWithTheClosedTask()
    {
        TaskRecord first = _harness.CreateTaskInProgress(SessionA);
        IssuedTicket ticket = _harness.IssueTicket(taskId: first.Id);
        BringTo(first, TaskState.Cancelled);

        TaskRecord second = _harness.Execute(new GetOrCreateTask(SessionA, "Task in progress"));

        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal(first.Id, _harness.Store.FindTicket(ticket.Ticket.Number)!.TaskId);
        Assert.Equal([ticket.Ticket.Number], _harness.Store.ListTicketsByTask(first.Id).Select(found => found.Number));
        Assert.Empty(_harness.Store.ListTicketsByTask(second.Id));
    }

    [Fact]
    public void GetOrCreateTask_TitleInOtherCase_CreatesAnotherTask()
    {
        TaskRecord first = _harness.Execute(new GetOrCreateTask(SessionA, "Core"));

        TaskRecord second = _harness.Execute(new GetOrCreateTask(SessionA, "core"));

        Assert.Equal((1, 2), (first.Id, second.Id));
        Assert.Equal(["Core", "core"], _harness.Store.ListTasks(TaskState.New).Select(task => task.Title));
    }

    [Fact]
    public void ChangeTaskState_NewToInProgress_RecordsSessionOfTheCommand()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));
        _harness.Clock.Advance(TimeSpan.FromMinutes(5));

        CommandResult<TaskRecord> taken = _harness.Runner.Execute(new ChangeTaskState(SessionB, created.Id, TaskState.InProgress));

        TaskRecord expected = created with
        {
            ClaimedInSessionId = SessionB,
            State = TaskState.InProgress,
            UpdatedAt = TrackingHarness.Start.AddMinutes(5),
        };
        Assert.Equal(expected, taken.Record);
        Assert.Equal(expected, _harness.Store.FindTask(expected.Id));
    }

    [Fact]
    public void ChangeTaskState_NewToInProgressWithoutSession_StoresNoSession()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));

        TaskRecord taken = _harness.Execute(new ChangeTaskState(null, created.Id, TaskState.InProgress));

        Assert.Equal((TaskState.InProgress, null), (taken.State, taken.ClaimedInSessionId));
        Assert.Equal(taken, _harness.Store.FindTask(created.Id));
    }

    [Fact]
    public void ChangeTaskState_FromAnotherSession_KeepsTheSessionThatTookTheTask()
    {
        TaskRecord inProgress = _harness.CreateTaskInProgress(SessionA);

        TaskRecord paused = _harness.Execute(new ChangeTaskState(SessionB, inProgress.Id, TaskState.Paused));
        TaskRecord resumed = _harness.Execute(new ChangeTaskState(SessionC, inProgress.Id, TaskState.InProgress));

        Assert.Equal(SessionA, paused.ClaimedInSessionId);
        Assert.Equal(SessionA, resumed.ClaimedInSessionId);
        Assert.Equal(SessionA, _harness.Store.FindTask(inProgress.Id)!.ClaimedInSessionId);
        Assert.Equal([SessionA, SessionA, SessionB, SessionC], _harness.Database.ReadJournal().Select(line => line.SessionId));
    }

    [Fact]
    public void ChangeTaskState_TaskAlreadyInProgress_RejectedWithCurrentRecordAndAllowedStates()
    {
        TaskRecord inProgress = _harness.CreateTaskInProgress(SessionA);

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new ChangeTaskState(SessionB, inProgress.Id, TaskState.InProgress));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Task 1 is already IN_PROGRESS. From IN_PROGRESS the task can move to PAUSED, BLOCKED, IN_REVIEW, CANCELLED.", result.Rejection);
        Assert.Equal(inProgress, result.Record);
        Assert.Equal(inProgress, _harness.Store.FindTask(inProgress.Id));
        Assert.Equal(2, _harness.Database.ReadJournal().Count);
    }

    [Fact]
    public void ChangeTaskState_UnknownTask_Rejected()
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new ChangeTaskState(SessionA, 42, TaskState.Cancelled));

        Assert.False(result.IsExecuted);
        Assert.Equal("NOT_FOUND", result.RejectionCode);
        Assert.Equal("Task 42 does not exist.", result.Rejection);
        Assert.Null(result.Record);
    }

    [Fact]
    public void ChangeTaskState_NewTaskToPaused_RejectedWithCurrentRecord()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new ChangeTaskState(SessionA, created.Id, TaskState.Paused));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Task 1 cannot move from NEW to PAUSED. From NEW the task can move to IN_PROGRESS, CANCELLED.", result.Rejection);
        Assert.Equal(created, result.Record);
    }

    [Fact]
    public void TaskLifecycle_CreatedClaimedAndMovedByDifferentClients_PreservesCreatorAndClaimerAndJournalsEveryClient()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Handoff task", "GF-10", "antigravity"));
        Assert.Equal(("antigravity", SessionA, (string?)null, (string?)null),
            (created.CreatedByClient, created.CreatedInSessionId, created.ClaimedByClient, created.ClaimedInSessionId));

        TaskRecord repeated = _harness.Execute(new GetOrCreateTask(SessionB, "Handoff task", "GF-99", "claude-code"));
        Assert.Equal(created, repeated);

        _harness.Clock.Advance(TimeSpan.FromMinutes(5));
        TaskRecord claimed = _harness.Execute(new ChangeTaskState(SessionB, created.Id, TaskState.InProgress, "claude-code"));
        Assert.Equal(("antigravity", SessionA, "claude-code", SessionB),
            (claimed.CreatedByClient, claimed.CreatedInSessionId, claimed.ClaimedByClient, claimed.ClaimedInSessionId));

        _harness.Clock.Advance(TimeSpan.FromMinutes(5));
        TaskRecord inReview = _harness.Execute(new ChangeTaskState(SessionC, created.Id, TaskState.InReview, "codex"));
        _harness.Clock.Advance(TimeSpan.FromMinutes(5));
        TaskRecord done = _harness.Execute(new ChangeTaskState(SessionC, created.Id, TaskState.Done, "codex"));

        Assert.Equal(("antigravity", SessionA, "claude-code", SessionB),
            (inReview.CreatedByClient, inReview.CreatedInSessionId, inReview.ClaimedByClient, inReview.ClaimedInSessionId));
        Assert.Equal(("antigravity", SessionA, "claude-code", SessionB),
            (done.CreatedByClient, done.CreatedInSessionId, done.ClaimedByClient, done.ClaimedInSessionId));
        Assert.Equal(done, _harness.Store.FindTask(created.Id));

        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        Assert.Equal(
            [
                ("CREATED", "antigravity", SessionA),
                ("STATE_CHANGED", "claude-code", SessionB),
                ("STATE_CHANGED", "codex", SessionC),
                ("STATE_CHANGED", "codex", SessionC),
            ],
            journal.Select(row => (row.Event, row.Client, row.SessionId)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("Claude")]
    [InlineData("claude_code")]
    [InlineData("claude code")]
    [InlineData("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0")]
    public void TaskCommands_InvalidClientSlug_RejectedWithInvalidArgumentAndNothingStored(string client)
    {
        TaskRecord existing = _harness.Execute(new GetOrCreateTask(SessionA, "Existing", null, "antigravity"));
        int journalCount = _harness.Database.ReadJournal().Count;

        CommandResult<TaskRecord> createResult = _harness.Runner.Execute(new GetOrCreateTask(SessionB, "Another", null, client));
        CommandResult<TaskRecord> moveResult = _harness.Runner.Execute(new ChangeTaskState(SessionB, existing.Id, TaskState.InProgress, client));

        Assert.False(createResult.IsExecuted);
        Assert.Equal(RejectionCodes.InvalidArgument, createResult.RejectionCode);
        Assert.False(moveResult.IsExecuted);
        Assert.Equal(RejectionCodes.InvalidArgument, moveResult.RejectionCode);
        Assert.Equal(existing, _harness.Store.FindTask(existing.Id));
        Assert.Equal(journalCount, _harness.Database.ReadJournal().Count);
    }

    /// <summary>Moves a new task to <paramref name="state"/> along allowed transitions and returns it as stored.</summary>
    private TaskRecord BringTo(TaskRecord task, TaskState state)
    {
        TaskState[] path = state switch
        {
            TaskState.New => [],
            TaskState.Cancelled => [TaskState.Cancelled],
            TaskState.InProgress => [TaskState.InProgress],
            TaskState.Paused => [TaskState.InProgress, TaskState.Paused],
            TaskState.Blocked => [TaskState.InProgress, TaskState.Blocked],
            TaskState.InReview => [TaskState.InProgress, TaskState.InReview],
            TaskState.Done => [TaskState.InProgress, TaskState.InReview, TaskState.Done],
            _ => throw new ArgumentOutOfRangeException(nameof(state)),
        };

        TaskRecord current = task;
        foreach (TaskState step in path)
        {
            current = _harness.Execute(new ChangeTaskState(SessionA, task.Id, step));
        }

        return current;
    }
}
