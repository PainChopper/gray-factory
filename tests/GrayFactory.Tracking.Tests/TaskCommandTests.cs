using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class TaskCommandTests : IDisposable
{
    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void GetOrCreateTask_NewTitle_StoresTrimmedTitleWithoutSessionOfTheTask()
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new GetOrCreateTask(SessionA, "  Ядро сервера\t", "GF-1"));

        TaskRecord expected = new(1, "GF-1", "Ядро сервера", null, TaskState.New, TrackingHarness.Start, TrackingHarness.Start);
        Assert.Null(result.RejectionCode);
        Assert.Null(result.Rejection);
        Assert.Equal(expected, result.Record);
        Assert.Equal(expected, _harness.Store.FindTask(1));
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
}
