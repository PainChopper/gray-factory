using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class TaskCommandTests : IDisposable
{
    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void GetOrCreateTask_NewTitle_StoresTrimmedTitleWithoutClaimingSession()
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new GetOrCreateTask(SessionA, "  Ядро сервера\t", "GF-1"));

        TaskRecord expected = new(1, "GF-1", "Ядро сервера", null, TaskState.New, 1, TrackingHarness.Start, TrackingHarness.Start);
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

    [Fact]
    public void GetOrCreateTask_ExternalIdWithSurroundingSpaces_StoredTrimmedAndFoundByTrimmedNumber()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", "  GF-1 "));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        TaskRecord byTrimmed = _harness.Execute(new GetOrCreateTask(SessionA, "Task", "GF-1"));
        TaskRecord byPadded = _harness.Execute(new GetOrCreateTask(SessionA, "Task", "\tGF-1  "));
        CommandResult<TaskRecord> otherTitle = _harness.Runner.Execute(new GetOrCreateTask(SessionA, "Other task", " GF-1"));

        Assert.Equal("GF-1", created.ExternalId);
        Assert.Equal(created, byTrimmed);
        Assert.Equal(created, byPadded);
        Assert.Equal("EXTERNAL_ID_MISMATCH", otherTitle.RejectionCode);
        Assert.Equal(created, otherTitle.Record);
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    /// <summary>The task is claimed in between, so a repeat must return it in its current state, not recreate it.</summary>
    [Theory]
    [InlineData("Task", "GF-1")]
    [InlineData(" Task  ", null)]
    public void GetOrCreateTask_SameTitleAgain_ReturnsStoredTaskUnchangedWithoutJournalLine(string title, string? externalId)
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", "GF-1"));
        TaskRecord claimed = _harness.Execute(new ClaimTask(SessionA, created.Id, created.Version));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        CommandResult<TaskRecord> repeated = _harness.Runner.Execute(new GetOrCreateTask(SessionB, title, externalId));

        Assert.True(repeated.IsExecuted);
        Assert.Equal(claimed, repeated.Record);
        Assert.Equal(claimed, _harness.Store.FindTask(claimed.Id));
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

    [Theory]
    [InlineData("GF-1", "Task", "GF-2", "Task 1 with this title has external ID 'GF-1', not 'GF-2'.")]
    [InlineData(null, "Task", "GF-2", "Task 1 with this title has external ID none, not 'GF-2'.")]
    [InlineData("GF-1", "Other task", "GF-1", "External ID 'GF-1' belongs to task 1, which has another title.")]
    public void GetOrCreateTask_ConflictingExternalId_RejectedWithStoredTask(
        string? storedExternalId, string title, string externalId, string reason)
    {
        TaskRecord stored = _harness.Execute(new GetOrCreateTask(SessionA, "Task", storedExternalId));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new GetOrCreateTask(SessionA, title, externalId));

        Assert.False(result.IsExecuted);
        Assert.Equal("EXTERNAL_ID_MISMATCH", result.RejectionCode);
        Assert.Equal(reason, result.Rejection);
        Assert.Equal(stored, result.Record);
        Assert.Equal([stored], _harness.Store.ListTasks(TaskState.New));
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void ClaimTask_NewTask_RecordsSessionAndStartsWork()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));
        _harness.Clock.Advance(TimeSpan.FromMinutes(5));

        CommandResult<TaskRecord> claimed = _harness.Runner.Execute(new ClaimTask(SessionB, created.Id, 1));

        TaskRecord expected = created with
        {
            ClaimedInSessionId = SessionB,
            State = TaskState.InProgress,
            Version = 2,
            UpdatedAt = TrackingHarness.Start.AddMinutes(5),
        };
        Assert.Equal(expected, claimed.Record);
        Assert.Equal(expected, _harness.Store.FindTask(expected.Id));
    }

    [Fact]
    public void ClaimTask_WithoutSession_StartsWorkAndStoresNoSession()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));

        TaskRecord claimed = _harness.Execute(new ClaimTask(null, created.Id, created.Version));

        Assert.Equal((TaskState.InProgress, null, 2), (claimed.State, claimed.ClaimedInSessionId, claimed.Version));
        Assert.Equal(claimed, _harness.Store.FindTask(created.Id));
    }

    [Fact]
    public void ChangeTaskState_FromAnotherSession_KeepsTheSessionThatClaimed()
    {
        TaskRecord claimed = _harness.CreateClaimedTask(SessionA);

        TaskRecord paused = _harness.Execute(new ChangeTaskState(SessionB, claimed.Id, claimed.Version, TaskState.Paused));

        Assert.Equal(SessionA, paused.ClaimedInSessionId);
        Assert.Equal(SessionA, _harness.Store.FindTask(claimed.Id)!.ClaimedInSessionId);
        Assert.Equal(SessionB, _harness.Database.ReadJournal()[^1].SessionId);
    }

    [Fact]
    public void ClaimTask_WrongVersion_RejectedAndTaskStaysFree()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionB, "Task"));

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new ClaimTask(SessionA, created.Id, 2));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Task 1 has changed: expected version 2, current version 1.", result.Rejection);
        Assert.Equal(created, result.Record);
        Assert.Equal(created, _harness.Store.FindTask(created.Id));
    }

    [Fact]
    public void ClaimTask_AlreadyClaimed_RejectedWithCurrentRecord()
    {
        TaskRecord claimed = _harness.CreateClaimedTask(SessionA);

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new ClaimTask(SessionB, claimed.Id, claimed.Version));

        Assert.False(result.IsExecuted);
        Assert.Equal("NOT_CLAIMABLE", result.RejectionCode);
        Assert.Equal("Task 1 cannot be claimed: it is IN_PROGRESS, not NEW.", result.Rejection);
        Assert.Equal(claimed, result.Record);
    }

    [Fact]
    public void ChangeTaskState_StaleVersion_RejectedWithFreshStateAndNothingWritten()
    {
        TaskRecord claimed = _harness.CreateClaimedTask(SessionA);

        CommandResult<TaskRecord> result = _harness.Runner.Execute(
            new ChangeTaskState(SessionA, claimed.Id, claimed.Version - 1, TaskState.Paused));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Task 1 has changed: expected version 1, current version 2.", result.Rejection);
        Assert.Equal(claimed, result.Record);
        Assert.Equal(claimed, _harness.Store.FindTask(claimed.Id));
    }

    [Fact]
    public void ChangeTaskState_NewTaskToInProgress_RejectedBecauseOnlyClaimStartsWork()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new ChangeTaskState(SessionA, created.Id, 1, TaskState.InProgress));

        Assert.False(result.IsExecuted);
        Assert.Equal("CLAIM_REQUIRED", result.RejectionCode);
        Assert.Equal("Task 1 is new: it is taken into work by claiming it.", result.Rejection);
        Assert.Equal(created, _harness.Store.FindTask(created.Id));
    }

    [Fact]
    public void ChangeTaskState_UnknownTask_Rejected()
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new ChangeTaskState(SessionA, 42, 1, TaskState.Cancelled));

        Assert.False(result.IsExecuted);
        Assert.Equal("NOT_FOUND", result.RejectionCode);
        Assert.Equal("Task 42 does not exist.", result.Rejection);
        Assert.Null(result.Record);
    }

    [Fact]
    public void ChangeTaskState_NewTaskToPaused_RejectedWithCurrentRecord()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));

        CommandResult<TaskRecord> result = _harness.Runner.Execute(
            new ChangeTaskState(SessionA, created.Id, created.Version, TaskState.Paused));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Task 1 cannot move from NEW to PAUSED. From NEW the task can move to CANCELLED. It is taken into work by claiming it.", result.Rejection);
        Assert.Equal(created, result.Record);
    }
}
