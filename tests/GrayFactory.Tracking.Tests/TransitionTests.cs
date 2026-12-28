using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// Every pair of states goes through the core, which alone decides which transitions are allowed; the database
/// checks only the values of the states. The core must allow exactly the transitions of the model.
/// </summary>
public sealed class TransitionTests : IDisposable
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

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void TaskTransitions_CoreAllowsExactlyTheModelOnes()
    {
        (TaskState From, TaskState To)[] pairs = AllPairs<TaskState>();
        List<(TaskState, TaskState)> viaCore = [];

        foreach ((TaskState from, TaskState to) in pairs)
        {
            int id = _harness.Database.InsertTask(from, ClaimedSessionOf(from));
            if (_harness.Runner.Execute(new ChangeTaskState(SessionB, id, to)).IsExecuted)
            {
                viaCore.Add((from, to));
            }
        }

        Assert.Equal([.. pairs.Where(ModelTaskTransitions.Contains)], viaCore);
    }

    [Fact]
    public void TicketTransitions_CoreAllowsExactlyTheModelOnes()
    {
        (TicketState From, TicketState To)[] pairs = AllPairs<TicketState>();
        List<(TicketState, TicketState)> viaCore = [];

        foreach ((TicketState from, TicketState to) in pairs)
        {
            if (TryTicketTransitionThroughCore(from, to))
            {
                viaCore.Add((from, to));
            }
        }

        Assert.Equal([.. pairs.Where(ModelTicketTransitions.Contains)], viaCore);
    }

    [Fact]
    public void TaskTransitionRejection_NamesExactlyTheStatesTheModelAllowsFromTheCurrentOne()
    {
        foreach ((TaskState from, TaskState to) in AllPairs<TaskState>().Where(pair => !ModelTaskTransitions.Contains(pair)))
        {
            int id = _harness.Database.InsertTask(from, ClaimedSessionOf(from));

            CommandResult<TaskRecord> result = _harness.Runner.Execute(new ChangeTaskState(SessionB, id, to));

            Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
            string[] targets = [.. ModelTaskTransitions
                .Where(pair => pair.From == from)
                .OrderBy(pair => pair.To)
                .Select(pair => ModelNames.ToText(pair.To))];
            Assert.EndsWith(ExpectedMoves("task", ModelNames.ToText(from), targets, null), result.Rejection, StringComparison.Ordinal);
        }
    }

    [Fact]
    public void TicketTransitionRejection_NamesExactlyTheStatesTheModelAllowsFromTheCurrentOne()
    {
        foreach ((TicketState from, TicketState to) in AllPairs<TicketState>().Where(pair => !ModelTicketTransitions.Contains(pair)))
        {
            int number = _harness.Database.InsertTicket(from);

            CommandResult<TicketRecord> result = _harness.Runner.Execute(new ChangeTicketState(SessionA, number, to));

            Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
            string[] targets = [.. ModelTicketTransitions
                .Where(pair => pair.From == from && !(from == TicketState.New && pair.To == TicketState.InProgress))
                .OrderBy(pair => pair.To)
                .Select(pair => ModelNames.ToText(pair.To))];
            Assert.EndsWith(
                ExpectedMoves("ticket", ModelNames.ToText(from), targets, from == TicketState.New ? "publishing its statement" : null),
                result.Rejection,
                StringComparison.Ordinal);
        }
    }

    private static string ExpectedMoves(string kind, string from, string[] targets, string? takenIntoWorkBy)
    {
        string moves = targets.Length == 0
            ? $"{from} is a final state: the {kind} cannot move any further."
            : $"From {from} the {kind} can move to {string.Join(", ", targets)}.";
        return takenIntoWorkBy is null ? moves : $"{moves} It is taken into work by {takenIntoWorkBy}.";
    }

    private static (TState From, TState To)[] AllPairs<TState>()
        where TState : struct, Enum =>
        [.. Enum.GetValues<TState>().SelectMany(from => Enum.GetValues<TState>().Select(to => (from, to)))];

    /// <summary>A task that has left <see cref="TaskState.New"/> was taken into work from a session; a new one was not.</summary>
    private static string? ClaimedSessionOf(TaskState state) => state == TaskState.New ? null : SessionA;

    /// <summary>
    /// A new ticket enters work only by publishing its written statement; every other transition is a state change.
    /// The direct ticket is created at 00:00 UTC, 03:00 in the local time zone of the harness clock.
    /// </summary>
    private bool TryTicketTransitionThroughCore(TicketState from, TicketState to)
    {
        int number = _harness.Database.InsertTicket(from);
        if (from != TicketState.New || to != TicketState.InProgress)
        {
            return _harness.Runner.Execute(new ChangeTicketState(SessionA, number, to)).IsExecuted;
        }

        string name = _harness.Store.FindTicket(number)!.Name;
        string path = $"MAIL/CODER/IN/{TicketRecord.FormatTicketId(number)}_20261213-0300_CODER_{name}.md";
        string fullPath = Path.Combine(_harness.Database.DirectoryPath, path);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        File.WriteAllText(fullPath, "# Transition");
        return _harness.Runner.Execute(new CommitTicket(SessionA, number)).IsExecuted;
    }
}
