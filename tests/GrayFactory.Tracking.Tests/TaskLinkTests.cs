using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class TaskLinkTests : IDisposable
{
    private static readonly TaskState[] OpenStates =
        [TaskState.New, TaskState.InProgress, TaskState.Paused, TaskState.Blocked, TaskState.InReview];

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    public static TheoryData<TaskState, TaskState> AllowedMoves => new()
    {
        { TaskState.New, TaskState.InProgress },
        { TaskState.New, TaskState.Cancelled },
        { TaskState.InProgress, TaskState.Paused },
        { TaskState.InProgress, TaskState.Blocked },
        { TaskState.InProgress, TaskState.InReview },
        { TaskState.InProgress, TaskState.Cancelled },
        { TaskState.Paused, TaskState.InProgress },
        { TaskState.Paused, TaskState.Cancelled },
        { TaskState.Blocked, TaskState.InProgress },
        { TaskState.Blocked, TaskState.Cancelled },
        { TaskState.InReview, TaskState.InProgress },
        { TaskState.InReview, TaskState.Done },
        { TaskState.InReview, TaskState.Cancelled },
    };

    /// <summary>A blocking task holds only the start of the blocked one, NEW to IN_PROGRESS, and only until it is closed.</summary>
    [Theory]
    [MemberData(nameof(AllowedMoves))]
    public void ChangeTaskState_BlockedTask_OnlyItsStartWaitsForTheBlockingTaskToClose(TaskState from, TaskState to)
    {
        foreach (TaskState blockerState in Enum.GetValues<TaskState>())
        {
            int blocker = InsertTask(blockerState);
            int blocked = InsertTask(from);
            Link(blocker, TaskLinkKind.Blocks, blocked);
            bool refused = from == TaskState.New && to == TaskState.InProgress && OpenStates.Contains(blockerState);

            CommandResult<TaskRecord> result = _harness.Runner.Execute(new ChangeTaskState(SessionA, blocked, to));

            Assert.Equal((blockerState, refused ? "BLOCKED_BY_TASK" : null), (blockerState, result.RejectionCode));
            Assert.Equal(refused ? from : to, result.Record!.State);
            Assert.Equal(result.Record, _harness.Store.FindTask(blocked));
            Assert.Equal(blockerState, _harness.Store.FindTask(blocker)!.State);
        }
    }

    /// <summary>The refusal names every blocking task that is still open, and one open task is enough to refuse.</summary>
    [Fact]
    public void ChangeTaskState_SeveralBlockingTasks_StartsOnlyAfterTheLastOneIsClosed()
    {
        TaskRecord first = _harness.Execute(new GetOrCreateTask(SessionA, "First"));
        TaskRecord second = _harness.CreateTaskInProgress(SessionA, "Second");
        TaskRecord blocked = _harness.Execute(new GetOrCreateTask(SessionA, "Blocked"));
        TaskRecord held = _harness.Execute(new GetOrCreateTask(SessionA, "Held by the blocked one"));
        TaskRecord related = _harness.Execute(new GetOrCreateTask(SessionA, "Related"));
        Link(second.Id, TaskLinkKind.Blocks, blocked.Id);
        Link(first.Id, TaskLinkKind.Blocks, blocked.Id);
        Link(blocked.Id, TaskLinkKind.Blocks, held.Id);
        Link(blocked.Id, TaskLinkKind.Related, related.Id);
        int journalLines = _harness.Database.ReadJournal().Count;

        CommandResult<TaskRecord> both = Start(blocked.Id);

        Assert.Equal("BLOCKED_BY_TASK", both.RejectionCode);
        Assert.Equal(
            "Task 3 cannot be started: it is blocked by task 1 'First' (NEW), task 2 'Second' (IN_PROGRESS). It can be started when every blocking task is DONE or CANCELLED.",
            both.Rejection);
        Assert.Equal(blocked, both.Record);
        Assert.Equal(journalLines, _harness.Database.ReadJournal().Count);

        _harness.Execute(new ChangeTaskState(SessionA, first.Id, TaskState.Cancelled));
        CommandResult<TaskRecord> one = Start(blocked.Id);
        Assert.Equal("BLOCKED_BY_TASK", one.RejectionCode);
        Assert.DoesNotContain("First", one.Rejection, StringComparison.Ordinal);

        _harness.Execute(new ChangeTaskState(SessionA, second.Id, TaskState.InReview));
        _harness.Execute(new ChangeTaskState(SessionA, second.Id, TaskState.Done));
        Assert.Equal(TaskState.InProgress, Start(blocked.Id).Record!.State);
    }

    /// <summary>A link is allowed between tasks in any state and changes nothing in either of them.</summary>
    [Fact]
    public void LinkTasks_BlockedTaskAlreadyStartedAndBlockingOneClosed_LinksWithoutTouchingTheTasks()
    {
        TaskRecord open = _harness.Execute(new GetOrCreateTask(SessionA, "Open"));
        TaskRecord started = _harness.CreateTaskInProgress(SessionA, "Started");
        TaskRecord closed = _harness.Execute(new ChangeTaskState(SessionA, _harness.Execute(new GetOrCreateTask(SessionA, "Closed")).Id, TaskState.Cancelled));
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        Link(open.Id, TaskLinkKind.Blocks, started.Id);
        TaskWithLinks seen = Link(closed.Id, TaskLinkKind.Blocks, started.Id);

        Assert.Equal(closed, seen.Task);
        Assert.Equal([new LinkedTask(new TaskLink(TaskLinkKind.Blocks, closed.Id, started.Id), started)], seen.Links);
        TrackingSnapshot snapshot = _harness.Store.ReadSnapshot();
        Assert.Equal([open, started, closed], snapshot.Tasks);
        Assert.Equal(
            [new TaskLink(TaskLinkKind.Blocks, open.Id, started.Id), new TaskLink(TaskLinkKind.Blocks, closed.Id, started.Id)],
            snapshot.TaskLinks);
    }

    /// <summary>
    /// A link and its removal are one line each: of the first task of the call, with the link as stored and the time of
    /// the change. The same link again adds none.
    /// </summary>
    [Fact]
    public void LinkAndUnlinkTasks_EachWriteOneJournalLineNamingTheLink()
    {
        int first = InsertTask(TaskState.Done);
        int second = InsertTask(TaskState.InProgress);

        _harness.Execute(new LinkTasks(SessionA, second, TaskLinkKind.Related, first, "codex"));
        _harness.Execute(new LinkTasks(SessionA, second, TaskLinkKind.Related, first, "codex"));
        _harness.Clock.Advance(TimeSpan.FromHours(1));
        _harness.Execute(new UnlinkTasks(SessionB, first, second, "claude-code"));
        _harness.Execute(new LinkTasks(SessionA, second, TaskLinkKind.Blocks, first));

        Assert.Equal(
            [
                new JournalRow(1, "2026-12-13T17:52:00.0000000Z", SessionA, "codex", "LINKED", "TASK", second, "IN_PROGRESS", "IN_PROGRESS", null, null, "1 RELATED 2"),
                new JournalRow(2, "2026-12-13T18:52:00.0000000Z", SessionB, "claude-code", "UNLINKED", "TASK", first, "DONE", "DONE", null, null, "1 RELATED 2"),
                new JournalRow(3, "2026-12-13T18:52:00.0000000Z", SessionA, null, "LINKED", "TASK", second, "IN_PROGRESS", "IN_PROGRESS", null, null, "2 BLOCKS 1"),
            ],
            _harness.Database.ReadJournal());
    }

    [Fact]
    public void FindTaskWithLinks_ReturnsTheLinksOfTheTaskInBothDirectionsByNumberOfTheOtherTask()
    {
        TaskRecord[] tasks = [.. Enumerable.Range(1, 5).Select(index => _harness.Execute(new GetOrCreateTask(SessionA, $"Task {index}")))];
        Link(3, TaskLinkKind.Related, 4);
        Link(3, TaskLinkKind.Blocks, 2);
        Link(1, TaskLinkKind.Blocks, 3);
        Link(4, TaskLinkKind.Blocks, 5);

        TaskWithLinks found = _harness.Store.FindTaskWithLinks(3)!;

        Assert.Equal(tasks[2], found.Task);
        Assert.Equal(
            [
                new LinkedTask(new TaskLink(TaskLinkKind.Blocks, 1, 3), tasks[0]),
                new LinkedTask(new TaskLink(TaskLinkKind.Blocks, 3, 2), tasks[1]),
                new LinkedTask(new TaskLink(TaskLinkKind.Related, 3, 4), tasks[3]),
            ],
            found.Links);
        Assert.Null(_harness.Store.FindTaskWithLinks(99));
    }

    /// <summary>The same link again is no error, and RELATED has no direction: the smaller number is stored first.</summary>
    [Theory]
    [InlineData(TaskLinkKind.Blocks, 2, 1, 2, 1)]
    [InlineData(TaskLinkKind.Related, 2, 1, 2, 1)]
    [InlineData(TaskLinkKind.Related, 2, 1, 1, 2)]
    public void LinkTasks_SameLinkAgain_SucceedsAndKeepsOneLink(TaskLinkKind kind, int from, int to, int againFrom, int againTo)
    {
        InsertTasks(2);
        Link(from, kind, to);

        Link(againFrom, kind, againTo);

        TaskLink expected = kind == TaskLinkKind.Related ? new(kind, 1, 2) : new(kind, 2, 1);
        Assert.Equal([expected], StoredLinks());
    }

    /// <summary>A pair of tasks has one link: another kind, or a blocking one in the other direction, names the link that is there.</summary>
    [Theory]
    [InlineData(TaskLinkKind.Blocks, TaskLinkKind.Related, 1, 2, "1 BLOCKS 2")]
    [InlineData(TaskLinkKind.Related, TaskLinkKind.Blocks, 1, 2, "1 RELATED 2")]
    [InlineData(TaskLinkKind.Blocks, TaskLinkKind.Blocks, 2, 1, "1 BLOCKS 2")]
    public void LinkTasks_PairHasAnotherLink_RejectedNamingItAndNothingChanges(
        TaskLinkKind stored, TaskLinkKind kind, int from, int to, string named)
    {
        InsertTasks(2);
        Link(1, stored, 2);

        CommandResult<TaskWithLinks> result = _harness.Runner.Execute(new LinkTasks(SessionA, from, kind, to));

        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Contains(named, result.Rejection, StringComparison.Ordinal);
        Assert.Equal(new TaskLink(stored, 1, 2), Assert.Single(result.Record!.Links).Link);
        Assert.Equal([new TaskLink(stored, 1, 2)], StoredLinks());
    }

    [Theory]
    [InlineData(TaskLinkKind.Blocks)]
    [InlineData(TaskLinkKind.Related)]
    public void LinkTasks_TaskWithItself_Rejected(TaskLinkKind kind)
    {
        InsertTasks(1);

        CommandResult<TaskWithLinks> result = _harness.Runner.Execute(new LinkTasks(SessionA, 1, kind, 1));

        Assert.Equal(("INVALID_ARGUMENT", "Task 1 cannot be linked to itself."), (result.RejectionCode, result.Rejection));
        Assert.Empty(StoredLinks());
    }

    /// <summary>The refusal shows the shortest chain of the cycle; a branch that leads nowhere is not in it.</summary>
    [Theory]
    [InlineData(3, "3 BLOCKS 1 BLOCKS 2 BLOCKS 3")]
    [InlineData(5, "5 BLOCKS 1 BLOCKS 2 BLOCKS 3 BLOCKS 4 BLOCKS 5")]
    public void LinkTasks_BlockingLinkClosesACycle_RejectedWithTheChain(int length, string chain)
    {
        InsertTasks(length + 1);
        Link(1, TaskLinkKind.Blocks, length + 1);
        for (int id = 1; id < length; id++)
        {
            Link(id, TaskLinkKind.Blocks, id + 1);
        }

        IReadOnlyList<TaskLink> before = StoredLinks();

        CommandResult<TaskWithLinks> result = _harness.Runner.Execute(new LinkTasks(SessionA, length, TaskLinkKind.Blocks, 1));

        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Contains($"cycle: {chain}.", result.Rejection, StringComparison.Ordinal);
        Assert.Equal(before, StoredLinks());
    }

    /// <summary>Two ways from one task to another are a net, not a cycle.</summary>
    [Fact]
    public void LinkTasks_TwoBlockingWaysToOneTask_Accepted()
    {
        InsertTasks(4);
        Link(1, TaskLinkKind.Blocks, 2);
        Link(1, TaskLinkKind.Blocks, 3);
        Link(2, TaskLinkKind.Blocks, 4);

        Link(3, TaskLinkKind.Blocks, 4);
        Link(1, TaskLinkKind.Blocks, 4);

        Assert.Equal(5, StoredLinks().Count);
    }

    /// <summary>RELATED holds nothing, so a cycle that needs it is allowed, whichever link comes last.</summary>
    [Theory]
    [InlineData(TaskLinkKind.Related, TaskLinkKind.Blocks)]
    [InlineData(TaskLinkKind.Blocks, TaskLinkKind.Related)]
    public void LinkTasks_CycleThroughRelated_Accepted(TaskLinkKind second, TaskLinkKind last)
    {
        InsertTasks(3);
        Link(1, TaskLinkKind.Blocks, 2);
        Link(2, second, 3);

        Link(3, last, 1);

        Assert.Equal(3, StoredLinks().Count);
    }

    [Theory]
    [InlineData(1, 77)]
    [InlineData(77, 1)]
    public void LinkAndUnlinkTasks_NoSuchTask_NotFoundNamingTheNumber(int taskId, int otherTaskId)
    {
        InsertTasks(1);

        CommandResult<TaskWithLinks> link = _harness.Runner.Execute(new LinkTasks(SessionA, taskId, TaskLinkKind.Blocks, otherTaskId));
        CommandResult<TaskWithLinks> unlink = _harness.Runner.Execute(new UnlinkTasks(SessionA, taskId, otherTaskId));

        Assert.Equal(("NOT_FOUND", "Task 77 does not exist."), (link.RejectionCode, link.Rejection));
        Assert.Equal(("NOT_FOUND", "Task 77 does not exist."), (unlink.RejectionCode, unlink.Rejection));
    }

    /// <summary>The order of the numbers does not matter; only the link of this pair goes, and the blocked task may then start.</summary>
    [Theory]
    [InlineData(1, 2)]
    [InlineData(2, 1)]
    public void UnlinkTasks_LinkedPair_RemovesOnlyThatLinkAndASecondCallFindsNone(int taskId, int otherTaskId)
    {
        InsertTasks(3);
        Link(1, TaskLinkKind.Blocks, 2);
        Link(2, TaskLinkKind.Related, 3);

        TaskWithLinks unlinked = _harness.Execute(new UnlinkTasks(SessionA, taskId, otherTaskId));
        CommandResult<TaskWithLinks> again = _harness.Runner.Execute(new UnlinkTasks(SessionA, taskId, otherTaskId));

        Assert.Equal(taskId, unlinked.Task.Id);
        Assert.DoesNotContain(unlinked.Links, link => link.Task.Id == otherTaskId);
        Assert.Equal([new TaskLink(TaskLinkKind.Related, 2, 3)], StoredLinks());
        Assert.Equal(("NOT_FOUND", $"Tasks {taskId} and {otherTaskId} are not linked."), (again.RejectionCode, again.Rejection));
        Assert.Equal(TaskState.InProgress, Start(2).Record!.State);
    }

    private int InsertTask(TaskState state) => _harness.Database.InsertTask(state, null);

    /// <summary>Inserts new tasks into the empty database; they get the numbers from 1 to <paramref name="count"/>.</summary>
    private void InsertTasks(int count)
    {
        for (int index = 0; index < count; index++)
        {
            InsertTask(TaskState.New);
        }
    }

    private TaskWithLinks Link(int taskId, TaskLinkKind kind, int otherTaskId) =>
        _harness.Execute(new LinkTasks(SessionA, taskId, kind, otherTaskId));

    private CommandResult<TaskRecord> Start(int taskId) =>
        _harness.Runner.Execute(new ChangeTaskState(SessionA, taskId, TaskState.InProgress));

    private IReadOnlyList<TaskLink> StoredLinks() => _harness.Store.ReadSnapshot().TaskLinks;
}
