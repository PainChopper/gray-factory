using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

public sealed class TaskDescriptionTests : IDisposable
{
    private const int MaxLength = 2000;

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void GetOrCreateTask_NewTaskWithDescription_StoresItTrimmedWithItsLines()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: "  Зачем: доска\nГотово: тесты\n"));

        Assert.Equal("Зачем: доска\nГотово: тесты", created.Description);
        Assert.Equal(created, _harness.Store.FindTask(created.Id));
    }

    /// <summary>An existing task keeps its description, also when it has none: only <see cref="SetTaskDescription"/> writes it afterwards.</summary>
    [Theory]
    [InlineData(null)]
    [InlineData("Stored")]
    public void GetOrCreateTask_ExistingTask_IsReturnedWithItsOwnDescription(string? stored)
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: stored));

        TaskRecord repeated = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: "Other"));

        Assert.Equal(created, repeated);
        Assert.Equal(stored, _harness.Store.FindTask(created.Id)!.Description);
    }

    /// <summary>
    /// The whole text is replaced; the update time, which the board counts the age from, stays, and the journal line has
    /// the previous text and the time of the change.
    /// </summary>
    [Theory]
    [InlineData("First line\nSecond line")]
    [InlineData(null)]
    public void SetTaskDescription_OpenTask_ReplacesTheWholeTextAndJournalsThePreviousOne(string? previous)
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: previous));
        int journalLines = _harness.Database.ReadJournal().Count;
        _harness.Clock.Advance(TimeSpan.FromHours(5));

        TaskRecord changed = _harness.Execute(new SetTaskDescription(SessionB, created.Id, "  New text ", "antigravity"));

        Assert.Equal(created with { Description = "New text" }, changed);
        Assert.Equal(changed, _harness.Store.FindTask(created.Id));
        JournalRow line = Assert.Single(_harness.Database.ReadJournal().Skip(journalLines));
        Assert.Equal(
            new JournalRow(
                line.Id, "2026-12-13T22:52:00.0000000Z", SessionB, "antigravity", "DESCRIBED", "TASK", created.Id, "NEW", "NEW", null, null, previous),
            line);
    }

    [Fact]
    public void SetTaskDescription_SameTextAgain_ReturnsTheTaskAndWritesNothing()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: "Stored"));
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();

        TaskRecord again = _harness.Execute(new SetTaskDescription(SessionA, created.Id, " Stored "));

        Assert.Equal(created, again);
        Assert.Equal(journal, _harness.Database.ReadJournal());
    }

    [Theory]
    [InlineData(TaskState.New, true)]
    [InlineData(TaskState.InProgress, true)]
    [InlineData(TaskState.Paused, true)]
    [InlineData(TaskState.Blocked, true)]
    [InlineData(TaskState.InReview, true)]
    [InlineData(TaskState.Done, false)]
    [InlineData(TaskState.Cancelled, false)]
    public void SetTaskDescription_OnlyATaskThatIsNotClosedTakesIt(TaskState state, bool accepted)
    {
        int id = _harness.Database.InsertTask(state, null);
        TaskRecord before = _harness.Store.FindTask(id)!;

        CommandResult<TaskRecord> result = _harness.Runner.Execute(new SetTaskDescription(SessionA, id, "Text"));

        TaskRecord expected = accepted ? before with { Description = "Text" } : before;
        Assert.Equal(accepted ? null : "INVALID_ARGUMENT", result.RejectionCode);
        Assert.Equal(expected, result.Record);
        Assert.Equal(expected, _harness.Store.FindTask(id));
    }

    [Fact]
    public void Description_LongestAllowedText_IsStoredByBothCommands()
    {
        string text = new('ж', MaxLength);

        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionA, "Created", Description: text));
        TaskRecord other = _harness.Execute(new GetOrCreateTask(SessionA, "Changed"));
        TaskRecord changed = _harness.Execute(new SetTaskDescription(SessionA, other.Id, $" {text} "));

        Assert.Equal((text, text), (created.Description, changed.Description));
    }

    public static TheoryData<string, string> RefusedTexts => new()
    {
        { "", "The task description is empty." },
        { " \n\t", "The task description is empty." },
        { new string('ж', MaxLength + 1), "The task description has 2001 characters; at most 2000 are allowed." },
    };

    [Theory]
    [MemberData(nameof(RefusedTexts))]
    public void Description_BlankOrTooLong_IsRejectedByBothCommandsAndNothingIsStored(string text, string reason)
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: "Stored"));

        CommandResult<TaskRecord> create = _harness.Runner.Execute(new GetOrCreateTask(SessionA, "Other", Description: text));
        CommandResult<TaskRecord> change = _harness.Runner.Execute(new SetTaskDescription(SessionA, task.Id, text));

        Assert.Equal(("INVALID_ARGUMENT", reason), (create.RejectionCode, create.Rejection));
        Assert.Equal(("INVALID_ARGUMENT", reason), (change.RejectionCode, change.Rejection));
        Assert.Equal([task], _harness.Store.ListOpenTasks());
    }

    /// <summary>The text is checked only when a task is created: an existing one is returned whatever the call carries.</summary>
    [Theory]
    [MemberData(nameof(RefusedTexts))]
    public void GetOrCreateTask_ExistingTask_IsReturnedAlsoWithATextThatCouldNotBeStored(string text, string reason)
    {
        TaskRecord task = _harness.Execute(new GetOrCreateTask(SessionA, "Task", Description: "Stored"));

        CommandResult<TaskRecord> repeated = _harness.Runner.Execute(new GetOrCreateTask(SessionA, "Task", Description: text));

        Assert.True(repeated.IsExecuted, $"{reason} {repeated.Rejection}");
        Assert.Equal(task, repeated.Record);
    }

    [Fact]
    public void SetTaskDescription_NoSuchTask_NotFoundNamingTheNumber()
    {
        CommandResult<TaskRecord> result = _harness.Runner.Execute(new SetTaskDescription(SessionA, 77, "Text"));

        Assert.Equal(("NOT_FOUND", "Task 77 does not exist."), (result.RejectionCode, result.Rejection));
        Assert.Null(result.Record);
    }
}
