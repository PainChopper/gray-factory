using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class ReturnTaskTests : IDisposable
{
    /// <summary>The local time of <see cref="TrackingHarness.Start"/>.</summary>
    private const string Stamp = "2026-12-13 20:52";

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void ReturnTask_TaskInReview_GoesBackToWorkWithTheNoteOnTopAndOneJournalLine()
    {
        TaskRecord task = CreateInReview("Old description");
        int journalLines = _harness.Database.ReadJournal().Count;

        TaskRecord returned = _harness.Execute(new ReturnTask(null, task.Id, "  Fix the button \n", Client: "owner"));

        Assert.Equal(TaskState.InProgress, returned.State);
        Assert.Equal($"Returned by the owner {Stamp}\nFix the button\n\nOld description", returned.Description);
        Assert.Equal(returned, _harness.Store.FindTask(task.Id));
        JournalRow line = Assert.Single(_harness.Database.ReadJournal().Skip(journalLines));
        Assert.Equal(
            ("STATE_CHANGED", "TASK", (long)task.Id, "IN_REVIEW", "IN_PROGRESS", "owner", (string?)null),
            (line.Event, line.Entity, line.EntityKey, line.StateBefore, line.StateAfter, line.Client, line.SessionId));
    }

    [Theory]
    [InlineData(1, "1 file")]
    [InlineData(3, "3 files")]
    public void ReturnTask_WithAttachments_NamesTheirNumberAndPaths(int count, string counted)
    {
        TaskRecord task = CreateInReview(null);
        string[] paths = [.. Enumerable.Range(1, count).Select(index => $"MAIL/LEAD/IN/task{task.Id}_{index}.png")];

        TaskRecord returned = _harness.Execute(new ReturnTask(null, task.Id, "Look", paths));

        Assert.Equal($"Returned by the owner {Stamp} · {counted}\nLook\n{string.Join('\n', paths)}", returned.Description);
    }

    [Fact]
    public void ReturnTask_SecondReturn_KeepsTheEarlierNoteBelowTheNewOne()
    {
        TaskRecord task = CreateInReview(null);
        _harness.Execute(new ReturnTask(null, task.Id, "First"));
        _harness.Execute(new ChangeTaskState(SessionA, task.Id, TaskState.InReview));
        _harness.Clock.Advance(TimeSpan.FromHours(1));

        TaskRecord returned = _harness.Execute(new ReturnTask(null, task.Id, "Second"));

        Assert.Equal(
            $"Returned by the owner 2026-12-13 21:52\nSecond\n\nReturned by the owner {Stamp}\nFirst",
            returned.Description);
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

    [Fact]
    public void ReturnTask_DescriptionUpToTheLimit_IsStoredAndOneCharacterMoreChangesNothing()
    {
        TaskRecord task = CreateInReview(new string('a', 1000));
        // Header, line break, note, empty line and the 1000 characters of the old description.
        int room = 2000 - $"Returned by the owner {Stamp}\n".Length - "\n\n".Length - 1000;

        AssertRejected(new ReturnTask(null, task.Id, new string('b', room + 1)), "INVALID_ARGUMENT", task.Id);
        TaskRecord returned = _harness.Execute(new ReturnTask(null, task.Id, new string('b', room)));

        Assert.Equal(2000, returned.Description!.Length);
    }

    [Fact]
    public void ReturnTask_NoSuchTask_NotFound() =>
        Assert.Equal("NOT_FOUND", _harness.RejectionCodeOf(new ReturnTask(null, 77, "Note")));

    private TaskRecord CreateInReview(string? description)
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: description));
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
