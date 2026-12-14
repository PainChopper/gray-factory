namespace GrayFactory.Tracking.Tests;

/// <summary>
/// Every pair of states goes through the core and, separately, through a plain <c>UPDATE</c> in the database.
/// Both must allow exactly the transitions of the model.
/// </summary>
public sealed class TransitionTests : IAsyncLifetime
{
    private static readonly HashSet<(TaskState From, TaskState To)> ModelTaskTransitions =
    [
        (TaskState.New, TaskState.InProgress),
        (TaskState.New, TaskState.Cancelled),
        (TaskState.InProgress, TaskState.Paused),
        (TaskState.InProgress, TaskState.Blocked),
        (TaskState.InProgress, TaskState.InReview),
        (TaskState.InProgress, TaskState.Cancelled),
        (TaskState.Paused, TaskState.InProgress),
        (TaskState.Paused, TaskState.Cancelled),
        (TaskState.Blocked, TaskState.InProgress),
        (TaskState.Blocked, TaskState.Cancelled),
        (TaskState.InReview, TaskState.InProgress),
        (TaskState.InReview, TaskState.Done),
        (TaskState.InReview, TaskState.Cancelled),
    ];

    private static readonly HashSet<(TicketState From, TicketState To)> ModelTicketTransitions =
    [
        (TicketState.New, TicketState.InProgress),
        (TicketState.New, TicketState.Cancelled),
        (TicketState.InProgress, TicketState.Done),
        (TicketState.InProgress, TicketState.Rejected),
        (TicketState.InProgress, TicketState.Cancelled),
    ];

    private readonly TrackingHarness _harness = new();

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _harness.DisposeAsync();

    [Fact]
    public async Task TaskTransitions_CoreAndDatabaseAllowExactlyTheModelOnes()
    {
        (TaskState From, TaskState To)[] pairs = AllPairs<TaskState>();
        List<(TaskState, TaskState)> viaCore = [];
        List<(TaskState, TaskState)> viaDatabase = [];

        foreach ((TaskState from, TaskState to) in pairs)
        {
            if (await TryTaskTransitionThroughCoreAsync(from, to))
            {
                viaCore.Add((from, to));
            }

            int databaseTask = _harness.Database.InsertTask(from, LeadOf(from));
            if (_harness.Database.TryUpdateTaskStateWithTrigger(databaseTask, to))
            {
                viaDatabase.Add((from, to));
            }
        }

        List<(TaskState, TaskState)> expected = [.. pairs.Where(ModelTaskTransitions.Contains)];
        Assert.Equal(expected, viaCore);
        Assert.Equal(expected, viaDatabase);
    }

    [Fact]
    public async Task TicketTransitions_CoreAndDatabaseAllowExactlyTheModelOnes()
    {
        (TicketState From, TicketState To)[] pairs = AllPairs<TicketState>();
        List<(TicketState, TicketState)> viaCore = [];
        List<(TicketState, TicketState)> viaDatabase = [];

        foreach ((TicketState from, TicketState to) in pairs)
        {
            int coreTicket = _harness.Database.InsertTicket(from);
            CommandResult<TicketRecord> result = await _harness.Queue.SubmitAsync(
                new ChangeTicketState("lead-a", coreTicket, TicketRole.Coder, 1, to));
            if (result.IsExecuted)
            {
                viaCore.Add((from, to));
            }

            if (_harness.Database.TryUpdateTicket(_harness.Database.InsertTicket(from), to))
            {
                viaDatabase.Add((from, to));
            }
        }

        List<(TicketState, TicketState)> expected = [.. pairs.Where(ModelTicketTransitions.Contains)];
        Assert.Equal(expected, viaCore);
        Assert.Equal(expected, viaDatabase);
    }

    private static (TState From, TState To)[] AllPairs<TState>()
        where TState : struct, Enum =>
        [.. Enum.GetValues<TState>().SelectMany(from => Enum.GetValues<TState>().Select(to => (from, to)))];

    /// <summary>A task that has left <see cref="TaskState.New"/> has a lead; a new one has none.</summary>
    private static string? LeadOf(TaskState state) => state == TaskState.New ? null : "lead-a";

    /// <summary>A new task enters work only by being claimed; every other transition is a state change.</summary>
    private async Task<bool> TryTaskTransitionThroughCoreAsync(TaskState from, TaskState to)
    {
        int id = _harness.Database.InsertTask(from, LeadOf(from));
        TrackingCommand<TaskRecord> command = from == TaskState.New && to == TaskState.InProgress
            ? new ClaimTask("lead-b", id, 1)
            : new ChangeTaskState("lead-b", id, 1, to);
        CommandResult<TaskRecord> result = await _harness.Queue.SubmitAsync(command);
        return result.IsExecuted;
    }
}
