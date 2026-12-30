using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class ReturnTaskTests : IDisposable
{
    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void ReturnTask_TaskInReview_GoesBackToWorkWithItsDescriptionKeptAndTheNoteInOneJournalLine()
    {
        TaskRecord task = CreateInReview("Old description");
        int journalLines = _harness.Database.ReadJournal().Count;
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        TaskRecord returned = _harness.Execute(new ReturnTask(null, task.Id, "  Fix the button \n", Client: "owner"));

        Assert.Equal(task with { State = TaskState.InProgress, UpdatedAt = Start.AddHours(1) }, returned);
        Assert.Equal(returned, _harness.Store.FindTask(task.Id));
        JournalRow line = Assert.Single(_harness.Database.ReadJournal().Skip(journalLines));
        Assert.Equal(
            new JournalRow(
                line.Id, "2026-12-13T18:52:00.0000000Z", null, "owner", "RETURNED", "TASK", task.Id, "IN_REVIEW", "IN_PROGRESS", null, null, "Fix the button"),
            line);
        Assert.Equal([new TaskReturn(returned.UpdatedAt, "Fix the button")], ReturnsOf(task.Id));
    }

    [Fact]
    public void ReturnTask_WithAttachments_NamesTheirPathsBelowTheNote()
    {
        TaskRecord task = CreateInReview(null);

        _harness.Execute(new ReturnTask(null, task.Id, "Look\nhere", ["MAIL/LEAD/IN/task1_a.png", "MAIL/LEAD/IN/task1_b.png"]));

        Assert.Equal("Look\nhere\nMAIL/LEAD/IN/task1_a.png\nMAIL/LEAD/IN/task1_b.png", Assert.Single(ReturnsOf(task.Id)).Note);
    }

    /// <summary>The returns of a task stay in both reads, the newest first, also after its description is replaced.</summary>
    [Fact]
    public void ReturnTask_SeveralReturns_AllStayNewestFirstAlsoAfterTheDescriptionIsReplaced()
    {
        TaskRecord task = CreateInReview("Old description");
        TaskRecord other = CreateInReview(null, "Other");
        TaskRecord never = _harness.Execute(new GetOrCreateTask(SessionA, "Never returned"));
        _harness.Execute(new ReturnTask(null, task.Id, "First"));
        _harness.Execute(new ReturnTask(null, other.Id, "Of the other task"));
        _harness.Execute(new ChangeTaskState(SessionA, task.Id, TaskState.InReview));
        _harness.Clock.Advance(TimeSpan.FromHours(1));
        _harness.Execute(new ReturnTask(null, task.Id, "Second"));

        _harness.Execute(new SetTaskDescription(SessionA, task.Id, "New description"));

        TaskReturn[] expected = [new(Start.AddHours(1), "Second"), new(Start, "First")];
        Assert.Equal(expected, ReturnsOf(task.Id));
        Assert.Empty(ReturnsOf(never.Id));
        ILookup<int, TaskReturn> all = _harness.Store.ReadSnapshot().Returns;
        Assert.Equal(expected, all[task.Id]);
        Assert.Equal([new TaskReturn(Start, "Of the other task")], all[other.Id]);
        Assert.Empty(all[never.Id]);
    }

    [Theory]
    [InlineData(TaskState.New)]
    [InlineData(TaskState.InProgress)]
    [InlineData(TaskState.Paused)]
    [InlineData(TaskState.Blocked)]
    [InlineData(TaskState.Done)]
    [InlineData(TaskState.Cancelled)]
    public void ReturnTask_TaskNotInReview_IsRejectedAndNothingChanges(TaskState state)
    {
        int id = _harness.Database.InsertTask(state, null);

        AssertRejected(new ReturnTask(null, id, "Note"), "INVALID_TRANSITION", id);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" \n\t")]
    public void ReturnTask_BlankNote_IsRejectedAndNothingChanges(string note)
    {
        TaskRecord task = CreateInReview("Stored");

        AssertRejected(new ReturnTask(null, task.Id, note), "INVALID_ARGUMENT", task.Id);
    }

    /// <summary>The limit is on the note alone: neither the longest description nor the paths take room from it.</summary>
    [Fact]
    public void ReturnTask_LongestNoteOnTheLongestDescription_IsStoredAndOneCharacterMoreChangesNothing()
    {
        string description = new('a', 2000);
        string note = new('b', 2000);
        TaskRecord task = CreateInReview(description);

        AssertRejected(new ReturnTask(null, task.Id, note + "b"), "INVALID_ARGUMENT", task.Id);
        TaskRecord returned = _harness.Execute(new ReturnTask(null, task.Id, $" {note} ", ["MAIL/LEAD/IN/a.png"]));

        Assert.Equal(description, returned.Description);
        Assert.Equal($"{note}\nMAIL/LEAD/IN/a.png", Assert.Single(ReturnsOf(task.Id)).Note);
    }

    [Fact]
    public void ReturnTask_NoSuchTask_NotFound() =>
        Assert.Equal("NOT_FOUND", _harness.RejectionCodeOf(new ReturnTask(null, 77, "Note")));

    private IReadOnlyList<TaskReturn> ReturnsOf(int taskId) => _harness.Store.FindTaskWithLinks(taskId)!.Returns;

    private TaskRecord CreateInReview(string? description, string title = "Task")
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, title, Description: description));
        _harness.Execute(new ChangeTaskState(SessionA, task.Id, TaskState.InProgress));
        return _harness.Execute(new ChangeTaskState(SessionA, task.Id, TaskState.InReview));
    }

    private void AssertRejected(ReturnTask command, string code, int taskId)
    {
        TaskRecord before = _harness.Store.FindTask(taskId)!;
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        Assert.Equal(code, _harness.RejectionCodeOf(command));
        Assert.Equal(before, _harness.Store.FindTask(taskId));
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }
}
