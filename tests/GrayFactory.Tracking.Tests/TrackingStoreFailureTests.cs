namespace GrayFactory.Tracking.Tests;

public sealed class TrackingStoreFailureTests
{
    [Fact]
    public async Task SubmitAsync_StoreThrows_PropagatesExceptionAndExecutesNextCommand()
    {
        InvalidOperationException storeDown = new("The store is unavailable.");
        StoreStub store = new()
        {
            OnInsertTask = task => task.Title == "First task" ? throw storeDown : task with { Id = 1 },
        };
        await using CommandQueue queue = CreateQueue(store);
        TimeSpan timeout = TimeSpan.FromSeconds(10);

        InvalidOperationException failure = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            queue.SubmitAsync(new CreateTask("lead-a", "First task")).WaitAsync(timeout));
        Assert.Same(storeDown, failure);

        CommandResult<TaskRecord> result =
            await queue.SubmitAsync(new CreateTask("lead-a", "Second task")).WaitAsync(timeout);

        Assert.True(result.IsExecuted);
        Assert.NotNull(result.Record);
        Assert.Equal(1, result.Record.Id);
        Assert.Equal("Second task", result.Record.Title);
    }

    [Fact]
    public async Task SubmitAsync_TaskWriteConflicts_RejectsWithFreshTask()
    {
        DateTimeOffset start = TrackingHarness.Start;
        TaskRecord original = new(1, null, "Task", "lead-a", TaskState.InProgress, 1, start, start);
        TaskRecord fresh = original with { State = TaskState.Blocked, Version = 2, UpdatedAt = start.AddMinutes(1) };
        TaskRecord current = original;
        StoreStub store = new()
        {
            OnFindTask = id => id == current.Id ? current : null,
            OnUpdateTask = (_, expectedVersion) =>
            {
                Assert.Same(original, current);
                Assert.Equal(original.Version, expectedVersion);
                current = fresh;
                return false;
            },
        };
        await using CommandQueue queue = CreateQueue(store);

        CommandResult<TaskRecord> result = await queue.SubmitAsync(
            new ChangeTaskState("lead-a", original.Id, original.Version, TaskState.Paused));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Task 1 was changed outside the command queue.", result.Rejection);
        Assert.Equal(fresh, result.Record);
    }

    [Fact]
    public async Task SubmitAsync_TicketWriteConflicts_RejectsWithFreshTicket()
    {
        DateTimeOffset start = TrackingHarness.Start;
        TicketRecord original = new(1, null, TicketRole.Coder, "Ticket", TicketState.InProgress, null,
            "MAIL/CODER/IN/T0001_20261213-2052_CODER_ticket.md", 1, start, start);
        TicketRecord fresh = original with
        {
            State = TicketState.Rejected,
            Outcome = "Changes requested.",
            Version = 2,
            UpdatedAt = start.AddMinutes(1),
        };
        TicketRecord current = original;
        StoreStub store = new()
        {
            OnFindTicket = number => number == current.Number ? current : null,
            OnUpdateTicket = (_, expectedVersion) =>
            {
                Assert.Same(original, current);
                Assert.Equal(original.Version, expectedVersion);
                current = fresh;
                return false;
            },
        };
        await using CommandQueue queue = CreateQueue(store);

        CommandResult<TicketRecord> result = await queue.SubmitAsync(
            new ChangeTicketState("lead-a", original.Number, original.Role, original.Version, TicketState.Done, "Done."));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Ticket T0001 was changed outside the command queue.", result.Rejection);
        Assert.Equal(fresh, result.Record);
    }

    private static CommandQueue CreateQueue(ITrackingStore store) =>
        new(store, new RecordingJournal(), new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc));

    private sealed class StoreStub : ITrackingStore
    {
        public Func<TaskRecord, TaskRecord>? OnInsertTask { get; init; }
        public Func<int, TaskRecord?>? OnFindTask { get; init; }
        public Func<TaskRecord, int, bool>? OnUpdateTask { get; init; }
        public Func<int, TicketRecord?>? OnFindTicket { get; init; }
        public Func<TicketRecord, int, bool>? OnUpdateTicket { get; init; }

        public TaskRecord InsertTask(TaskRecord task) =>
            (OnInsertTask ?? throw new NotSupportedException())(task);

        public TaskRecord? FindTask(int id) =>
            (OnFindTask ?? throw new NotSupportedException())(id);

        public bool UpdateTask(TaskRecord task, int expectedVersion) =>
            (OnUpdateTask ?? throw new NotSupportedException())(task, expectedVersion);

        public TicketRecord? FindTicket(int number) =>
            (OnFindTicket ?? throw new NotSupportedException())(number);

        public bool UpdateTicket(TicketRecord ticket, int expectedVersion) =>
            (OnUpdateTicket ?? throw new NotSupportedException())(ticket, expectedVersion);

        public IReadOnlyList<TaskRecord> ListTasks(TaskState state) => throw new NotSupportedException();

        public IReadOnlyList<TicketRecord> ListTickets(TicketRole role, TicketState state) => throw new NotSupportedException();

        public IReadOnlyList<TicketRecord> ListTicketsByTask(int taskId) => throw new NotSupportedException();

        public IReadOnlyList<TicketRecord> SearchTickets(string fragment) => throw new NotSupportedException();

        public int ReadLastTicketNumber() => throw new NotSupportedException();

        public void InsertTicket(TicketRecord ticket) => throw new NotSupportedException();
    }
}
