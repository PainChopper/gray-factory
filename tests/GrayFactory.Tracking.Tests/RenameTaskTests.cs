using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class RenameTaskTests : IDisposable
{
    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    /// <summary>Only the title changes; the journal line has the previous title and the time of the change, not the update time of the task.</summary>
    [Fact]
    public void RenameTask_OpenTask_ChangesOnlyTheTitleAndJournalsThePreviousOne()
    {
        TaskRecord task = _harness.CreateTaskInProgress(SessionA, "Study");
        int journalLines = _harness.Database.ReadJournal().Count;
        _harness.Clock.Advance(TimeSpan.FromHours(5));

        TaskRecord renamed = _harness.Execute(new RenameTask(SessionB, task.Id, "  Fix  ", "antigravity"));

        TaskRecord expected = task with { Title = "Fix" };
        Assert.Equal(expected, renamed);
        Assert.Equal(expected, _harness.Store.FindTask(task.Id));
        Assert.Equal(task.UpdatedAt, _harness.Store.FindTask(task.Id)!.UpdatedAt);
        JournalRow line = Assert.Single(_harness.Database.ReadJournal().Skip(journalLines));
        Assert.Equal(
            new JournalRow(
                line.Id, "2026-12-13T22:52:00.0000000Z", SessionB, "antigravity", "RENAMED", "TASK", task.Id, "IN_PROGRESS", "IN_PROGRESS", null, null, "Study"),
            line);
    }

    [Theory]
    [InlineData(TaskState.New)]
    [InlineData(TaskState.InProgress)]
    [InlineData(TaskState.Paused)]
    [InlineData(TaskState.Blocked)]
    [InlineData(TaskState.InReview)]
    [InlineData(TaskState.Done)]
    [InlineData(TaskState.Cancelled)]
    public void RenameTask_TaskInAnyState_IsRenamedWithTheStateKept(TaskState state)
    {
        int id = _harness.Database.InsertTask(state, null);
        TaskRecord before = _harness.Store.FindTask(id)!;

        TaskRecord renamed = _harness.Execute(new RenameTask(SessionA, id, "New title"));

        Assert.Equal(before with { Title = "New title" }, renamed);
        Assert.Equal(renamed, _harness.Store.FindTask(id));
    }

    [Fact]
    public void RenameTask_SameTitleAgain_ReturnsTheTaskAndWritesNothing()
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));
        TaskRecord renamed = _harness.Execute(new RenameTask(SessionA, task.Id, "Fix"));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        TaskRecord again = _harness.Execute(new RenameTask(SessionA, task.Id, " Fix "));
        TaskRecord sameAsStored = _harness.Execute(new RenameTask(SessionA, task.Id, "Fix"));

        Assert.Equal(renamed, again);
        Assert.Equal(renamed, sameAsStored);
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Fact]
    public void RenameTask_TitleOfAnotherOpenTask_RejectedNamingThatTaskAndNothingChanges()
    {
        TaskRecord first = _harness.Execute(new GetOrCreateTask(SessionA, "First"));
        TaskRecord second = _harness.Execute(new GetOrCreateTask(SessionA, "Second"));

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new RenameTask(SessionA, second.Id, " First"));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Contains($"task {first.Id}", result.Rejection, StringComparison.Ordinal);
        Assert.Equal(second, result.Record);
        Assert.Equal(second, _harness.Store.FindTask(second.Id));
        Assert.Equal(first, _harness.Store.FindTask(first.Id));
    }

    [Fact]
    public void RenameTask_ClosedTask_MayTakeTheTitleOfAnOpenTaskAndOfAnotherClosedOne()
    {
        TaskRecord open = _harness.Execute(new GetOrCreateTask(SessionA, "Open"));
        int closed = _harness.Database.InsertTask(TaskState.Done, null);
        int cancelled = _harness.Database.InsertTask(TaskState.Cancelled, null);

        TaskRecord first = _harness.Execute(new RenameTask(SessionA, closed, "Open"));
        TaskRecord second = _harness.Execute(new RenameTask(SessionA, cancelled, "Open"));

        Assert.Equal(("Open", "Open"), (first.Title, second.Title));
        Assert.Equal(open, _harness.Store.FindTask(open.Id));
    }

    [Fact]
    public void RenameTask_ClosedTaskTitleIsFree_OpenTaskMayTakeIt()
    {
        int closed = _harness.Database.InsertTask(TaskState.Done, null);
        _harness.Execute(new RenameTask(SessionA, closed, "Taken by closed"));
        TaskRecord open = _harness.Execute(new GetOrCreateTask(SessionA, "Open"));

        TaskRecord renamed = _harness.Execute(new RenameTask(SessionA, open.Id, "Taken by closed"));

        Assert.Equal("Taken by closed", renamed.Title);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void RenameTask_BlankTitle_RejectedAndTitleKept(string title)
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Task"));

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new RenameTask(SessionA, task.Id, title));

        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Equal("The task title is required.", result.Rejection);
        Assert.Equal(task, _harness.Store.FindTask(task.Id));
    }

    [Fact]
    public void RenameTask_NoSuchTask_NotFoundNamingTheNumber()
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new RenameTask(SessionA, 77, "Title"));

        Assert.Equal("NOT_FOUND", result.RejectionCode);
        Assert.Contains("77", result.Rejection, StringComparison.Ordinal);
        Assert.Null(result.Record);
    }

    [Fact]
    public void RenameTask_ThenGetOrCreateTask_FindsTheTaskByNewTitleAndOldTitleIsFree()
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Study"));
        _harness.Execute(new RenameTask(SessionA, task.Id, "Fix"));

        TaskRecord byNew = _harness.Execute(new GetOrCreateTask(SessionA, "Fix"));
        TaskRecord byOld = _harness.Execute(new GetOrCreateTask(SessionA, "Study"));

        Assert.Equal(task.Id, byNew.Id);
        Assert.Equal(task with { Title = "Fix" }, byNew);
        Assert.NotEqual(task.Id, byOld.Id);
    }
}
