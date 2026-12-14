namespace GrayFactory.Tracking.Tests;

public sealed class TaskCommandTests : IAsyncLifetime
{
    private readonly TrackingHarness _harness = new();

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _harness.DisposeAsync();

    [Fact]
    public async Task CreateTask_StoresNewTaskWithoutLead()
    {
        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(new CreateTask("lead-a", "Ядро сервера", "GF-1"));

        TaskRecord expected = new(1, "GF-1", "Ядро сервера", null, TaskState.New, 1, TrackingHarness.Start, TrackingHarness.Start);
        Assert.Null(result.RejectionCode);
        Assert.Null(result.Rejection);
        Assert.Equal(expected, result.Record);
        Assert.Equal(expected, _harness.Store.FindTask(1));
    }

    [Theory]
    [InlineData("", "Task", "The caller name is required.")]
    [InlineData("lead-a", "", "The task title is required.")]
    public async Task CreateTask_InvalidInput_RejectedAndNothingStored(string caller, string title, string reason)
    {
        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(new CreateTask(caller, title));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Equal(reason, result.Rejection);
        Assert.Empty(_harness.Store.ListTasks(TaskState.New));
    }

    [Fact]
    public async Task ClaimTask_NewTask_RecordsCallerAsLeadAndStartsWork()
    {
        CommandResult<TaskRecord> created = await _harness.Queue.SubmitAsync(new CreateTask("lead-a", "Task"));
        _harness.Clock.Advance(TimeSpan.FromMinutes(5));

        CommandResult<TaskRecord> claimed = await _harness.Queue.SubmitAsync(new ClaimTask("lead-b", created.Record!.Id, 1));

        TaskRecord expected = created.Record with
        {
            LeadName = "lead-b",
            State = TaskState.InProgress,
            Version = 2,
            UpdatedAt = TrackingHarness.Start.AddMinutes(5),
        };
        Assert.Equal(expected, claimed.Record);
        Assert.Equal(expected, _harness.Store.FindTask(expected.Id));
    }

    [Fact]
    public async Task ClaimTask_TwoLeadsAtOnce_OneClaimsOtherIsRejectedWithFreshState()
    {
        CommandResult<TaskRecord> created = await _harness.Queue.SubmitAsync(new CreateTask("owner", "Task"));
        int id = created.Record!.Id;

        CommandResult<TaskRecord>[] results = await SubmitTogetherAsync(
            new ClaimTask("lead-a", id, 1),
            new ClaimTask("lead-b", id, 1));

        CommandResult<TaskRecord> winner = Assert.Single(results, result => result.IsExecuted);
        CommandResult<TaskRecord> loser = Assert.Single(results, result => !result.IsExecuted);
        Assert.Equal(winner.Record, loser.Record);
        Assert.Equal(winner.Record, _harness.Store.FindTask(id));
    }

    [Fact]
    public async Task ClaimTask_WrongVersion_RejectedAndTaskStaysFree()
    {
        CommandResult<TaskRecord> created = await _harness.Queue.SubmitAsync(new CreateTask("owner", "Task"));

        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(new ClaimTask("lead-a", created.Record!.Id, 2));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Task 1 has changed: expected version 2, current version 1.", result.Rejection);
        Assert.Equal(created.Record, result.Record);
        Assert.Equal(created.Record, _harness.Store.FindTask(created.Record.Id));
    }

    [Fact]
    public async Task ClaimTask_AlreadyClaimed_RejectedWithCurrentRecord()
    {
        TaskRecord claimed = await _harness.CreateClaimedTaskAsync("lead-a");

        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(new ClaimTask("lead-b", claimed.Id, claimed.Version));

        Assert.False(result.IsExecuted);
        Assert.Equal("NOT_CLAIMABLE", result.RejectionCode);
        Assert.Equal("Task 1 cannot be claimed: it is IN_PROGRESS, not NEW.", result.Rejection);
        Assert.Equal(claimed, result.Record);
    }

    [Fact]
    public async Task ChangeTaskState_StaleVersion_RejectedWithFreshStateAndNothingWritten()
    {
        TaskRecord claimed = await _harness.CreateClaimedTaskAsync("lead-a");

        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(
            new ChangeTaskState("lead-a", claimed.Id, claimed.Version - 1, TaskState.Paused));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Task 1 has changed: expected version 1, current version 2.", result.Rejection);
        Assert.Equal(claimed, result.Record);
        Assert.Equal(claimed, _harness.Store.FindTask(claimed.Id));
    }

    [Fact]
    public async Task ChangeTaskState_NewTaskToInProgress_RejectedBecauseOnlyClaimStartsWork()
    {
        CommandResult<TaskRecord> created = await _harness.Queue.SubmitAsync(new CreateTask("lead-a", "Task"));

        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(
            new ChangeTaskState("lead-a", created.Record!.Id, 1, TaskState.InProgress));

        Assert.False(result.IsExecuted);
        Assert.Equal("CLAIM_REQUIRED", result.RejectionCode);
        Assert.Equal("Task 1 is new: it is taken into work by claiming it.", result.Rejection);
        Assert.Equal(created.Record, _harness.Store.FindTask(created.Record.Id));
    }

    [Fact]
    public async Task ChangeTaskState_UnknownTask_Rejected()
    {
        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(new ChangeTaskState("lead-a", 42, 1, TaskState.Cancelled));

        Assert.False(result.IsExecuted);
        Assert.Equal("NOT_FOUND", result.RejectionCode);
        Assert.Equal("Task 42 does not exist.", result.Rejection);
        Assert.Null(result.Record);
    }

    [Fact]
    public async Task ChangeTaskState_NewTaskToPaused_RejectedWithCurrentRecord()
    {
        TaskRecord created = (await _harness.Queue.SubmitAsync(new CreateTask("lead-a", "Task"))).Record!;

        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(
            new ChangeTaskState("lead-a", created.Id, created.Version, TaskState.Paused));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Task 1 cannot move from NEW to PAUSED.", result.Rejection);
        Assert.Equal(created, result.Record);
    }

    /// <summary>Submits every command from its own thread, releasing them together through a barrier.</summary>
    private async Task<CommandResult<TaskRecord>[]> SubmitTogetherAsync(params TrackingCommand<TaskRecord>[] commands)
    {
        using Barrier barrier = new(commands.Length);
        Task<Task<CommandResult<TaskRecord>>>[] submissions = [.. commands.Select(command => Task.Factory.StartNew(
            () =>
            {
                barrier.SignalAndWait();
                return _harness.Queue.SubmitAsync(command);
            },
            CancellationToken.None,
            TaskCreationOptions.LongRunning,
            TaskScheduler.Default))];

        return await Task.WhenAll(await Task.WhenAll(submissions));
    }
}
