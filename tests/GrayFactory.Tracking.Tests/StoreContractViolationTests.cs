using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// A store that breaks its contract: the conditional write misses although the version was checked in the same write
/// transaction. The command fails with an exception. The stub fails any journal line, so these tests also show that
/// none is written.
/// </summary>
public sealed class StoreContractViolationTests
{
    [Fact]
    public void Execute_TaskUpdateMissesAfterVersionCheck_ThrowsInvalidOperation()
    {
        DateTimeOffset start = TrackingHarness.Start;
        TaskRecord original = new(1, null, "Task", SessionA, TaskState.InProgress, 1, start, start);
        StoreStub store = new()
        {
            OnFindTask = id => id == original.Id ? original : null,
            OnUpdateTask = (_, expectedVersion) =>
            {
                Assert.Equal(original.Version, expectedVersion);
                return false;
            },
        };

        InvalidOperationException exception = Assert.Throws<InvalidOperationException>(() => CreateRunner(store).Execute(
            new ChangeTaskState(SessionA, original.Id, original.Version, TaskState.Paused)));

        Assert.Contains("Task 1 changed between the version check and the update", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Execute_TicketUpdateMissesAfterVersionCheck_ThrowsInvalidOperation()
    {
        DateTimeOffset start = TrackingHarness.Start;
        TicketRecord original = new(1, null, TicketRole.Coder, "Ticket", TicketState.InProgress, null,
            "MAIL/CODER/IN/T0001_20261213-2052_CODER_ticket.md", null, 1, start, start);
        StoreStub store = new()
        {
            OnFindTicket = number => number == original.Number ? original : null,
            OnUpdateTicket = (_, expectedVersion) =>
            {
                Assert.Equal(original.Version, expectedVersion);
                return false;
            },
        };

        InvalidOperationException exception = Assert.Throws<InvalidOperationException>(() => CreateRunner(store).Execute(
            new ChangeTicketState(SessionA, original.Number, original.Role, original.Version, TicketState.Done, "Done.")));

        Assert.Contains("Ticket T0001 changed between the version check and the update", exception.Message, StringComparison.Ordinal);
    }

    private static CommandRunner CreateRunner(ITrackingStore store) =>
        new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), Path.GetTempPath());

    /// <summary>A store whose every write runs against the stub itself as the transaction.</summary>
    private sealed class StoreStub : ITrackingStore, ITrackingTransaction
    {
        public Func<int, TaskRecord?>? OnFindTask { get; init; }
        public Func<TaskRecord, int, bool>? OnUpdateTask { get; init; }
        public Func<int, TicketRecord?>? OnFindTicket { get; init; }
        public Func<TicketRecord, int, bool>? OnUpdateTicket { get; init; }

        public TResult Write<TResult>(Func<ITrackingTransaction, TResult> change) => change(this);

        public TaskRecord? FindTask(int id) =>
            (OnFindTask ?? throw new NotSupportedException())(id);

        public bool UpdateTask(TaskRecord task, int expectedVersion) =>
            (OnUpdateTask ?? throw new NotSupportedException())(task, expectedVersion);

        public TicketRecord? FindTicket(int number) =>
            (OnFindTicket ?? throw new NotSupportedException())(number);

        public bool UpdateTicket(TicketRecord ticket, int expectedVersion) =>
            (OnUpdateTicket ?? throw new NotSupportedException())(ticket, expectedVersion);

        public TaskRecord? FindTaskByTitle(string title) => throw new NotSupportedException();

        public TaskRecord? FindTaskByExternalId(string externalId) => throw new NotSupportedException();

        public TicketRecord? FindTicketByTitle(int? taskId, string title) => throw new NotSupportedException();

        public IReadOnlyList<TaskRecord> ListTasks(TaskState state) => throw new NotSupportedException();

        public IReadOnlyList<TicketRecord> ListTickets(TicketRole role, TicketState state) => throw new NotSupportedException();

        public IReadOnlyList<TicketRecord> ListTicketsByTask(int taskId) => throw new NotSupportedException();

        public IReadOnlyList<TicketRecord> SearchTickets(string fragment) => throw new NotSupportedException();

        public int ReadLastTicketNumber() => throw new NotSupportedException();

        public TaskRecord InsertTask(TaskRecord task) => throw new NotSupportedException();

        public void InsertTicket(TicketRecord ticket) => throw new NotSupportedException();

        public void AppendJournalLine(string? sessionId, JournalEvent journalEvent, TaskRecord? before, TaskRecord after) =>
            throw new NotSupportedException();

        public void AppendJournalLine(string? sessionId, JournalEvent journalEvent, TicketRecord? before, TicketRecord after) =>
            throw new NotSupportedException();
    }
}
