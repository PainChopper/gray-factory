using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;
using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// Commands run without a queue: each in its own write transaction, from any thread, through any number of stores
/// opened on the same file, as several server processes would. The lock of the database orders the writers.
/// </summary>
public sealed class ConcurrencyTests : IDisposable
{
    private const int SqliteBusy = 5;

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public async Task Execute_ManyThreadsThroughSeveralStores_AllExecutedAndJournaledInExecutionOrderWhileReadsGoOn()
    {
        const int Count = 40;
        int taskId = _harness.DefaultTaskId;
        CommandRunner[] runners = [_harness.Runner, .. Enumerable.Range(0, 3).Select(_ => OpenAnotherRunner())];
        SqliteTrackingStore readerStore = SqliteTrackingStore.Open(_harness.Database.FilePath);
        using CancellationTokenSource writesDone = new();
        Task<int> reader = Task.Run(() => ReadUntilCancelled(readerStore, writesDone.Token));

        CommandResult<IssuedTicket>[] results = await Concurrently.RunAsync(Count, index =>
            runners[index % runners.Length].Execute(new GetOrCreateTicket(SessionOf(index), TicketRole.Coder, $"ticket-{index}", taskId)));
        await writesDone.CancelAsync();
        int reads = await reader;

        Assert.All(results, result => Assert.True(result.IsExecuted, result.Rejection));
        // The database issues each number inside the transaction of the command, and writers do not overlap, so the
        // numbers are gapless and unique and follow the order of execution.
        int[] numbers = [.. results.Select(result => result.Record!.Ticket.Number)];
        Assert.Equal(Enumerable.Range(1, Count), numbers.Order());
        IReadOnlyList<JournalRow> journal = _harness.Database.ReadJournal();
        Assert.Equal(Enumerable.Range(1, Count).Select(number => (long)number), journal.Select(line => line.EntityKey));
        Assert.Equal(
            numbers.Select((number, index) => (number, index)).OrderBy(pair => pair.number).Select(pair => SessionOf(pair.index)),
            journal.Select(line => line.SessionId));
        Assert.True(reads > 0);
    }

    [Fact]
    public async Task ChangeTaskState_TwoSessionsThroughTwoStoresTakeTheSameTaskAtOnce_OneTakesItOtherIsRejectedWithFreshState()
    {
        TaskRecord created = _harness.Execute(new GetOrCreateTask(SessionB, "Task"));
        CommandRunner[] runners = [_harness.Runner, OpenAnotherRunner()];

        CommandResult<TaskRecord>[] results = await Concurrently.RunAsync(2, index =>
            runners[index].Execute(new ChangeTaskState(SessionOf(index), created.Id, TaskState.InProgress)));

        CommandResult<TaskRecord> winner = Assert.Single(results, result => result.IsExecuted);
        CommandResult<TaskRecord> loser = Assert.Single(results, result => !result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", loser.RejectionCode);
        Assert.Equal(winner.Record, loser.Record);
        Assert.Equal(winner.Record, _harness.Store.FindTask(created.Id));
        Assert.Equal(winner.Record!.ClaimedInSessionId, _harness.Database.ReadJournal()[1].SessionId);
        Assert.Equal(["CREATED", "STATE_CHANGED"], _harness.Database.ReadJournal().Select(line => line.Event));
    }

    [Fact]
    public async Task GetOrCreateTicket_SameKeyThroughTwoStoresAtOnce_BothExecutedOneTicketAndOneCreatedLine()
    {
        int taskId = _harness.DefaultTaskId;
        CommandRunner[] runners = [_harness.Runner, OpenAnotherRunner()];

        CommandResult<IssuedTicket>[] results = await Concurrently.RunAsync(2, index =>
            runners[index].Execute(new GetOrCreateTicket(SessionOf(index), TicketRole.Coder, "ticket", taskId)));

        Assert.All(results, result => Assert.True(result.IsExecuted, result.Rejection));
        Assert.Equal(results[0].Record!.Ticket, results[1].Record!.Ticket);
        Assert.Equal([results[0].Record!.Ticket], _harness.Store.ListTickets(TicketRole.Coder, TicketState.New));
        Assert.Equal(["CREATED"], _harness.Database.ReadJournal().Select(line => line.Event));
    }

    [Fact]
    public async Task GetOrCreateTask_SameKeyThroughTwoStoresAtOnce_BothExecutedOneTaskAndOneCreatedLine()
    {
        CommandRunner[] runners = [_harness.Runner, OpenAnotherRunner()];

        CommandResult<TaskRecord>[] results = await Concurrently.RunAsync(2, index =>
            runners[index].Execute(new GetOrCreateTask(SessionOf(index), "Task")));

        Assert.All(results, result => Assert.True(result.IsExecuted, result.Rejection));
        Assert.Equal(results[0].Record, results[1].Record);
        Assert.Equal([results[0].Record!], _harness.Store.ListTasks(TaskState.New));
        Assert.Equal(["CREATED"], _harness.Database.ReadJournal().Select(line => line.Event));
    }

    /// <summary>
    /// The write transaction takes the write lock when it begins, before the change reads anything. A second writer
    /// that waits at most a second is refused while the change runs, and gets in after the commit.
    /// </summary>
    [Fact]
    public void Write_WhileChangeRuns_HoldsWriteLockFromTheStart()
    {
        int? busyCodeInsideChange = null;

        _harness.Store.Write(_ =>
        {
            busyCodeInsideChange = TryBeginWrite();
            return 0;
        });

        Assert.Equal(SqliteBusy, busyCodeInsideChange);
        Assert.Null(TryBeginWrite());
    }

    /// <summary>
    /// Begins a write transaction on a second connection; returns the error code if the database is busy. The provider
    /// treats a timeout of 0 as "wait forever", so the shortest wait it allows is one second, spent inside the provider.
    /// </summary>
    private int? TryBeginWrite()
    {
        using SqliteConnection connection = new(new SqliteConnectionStringBuilder
        {
            DataSource = _harness.Database.FilePath,
            Mode = SqliteOpenMode.ReadWrite,
            Pooling = false,
            DefaultTimeout = 1,
        }.ToString());
        connection.Open();
        try
        {
            using SqliteTransaction transaction = connection.BeginTransaction(deferred: false);
            return null;
        }
        catch (SqliteException exception)
        {
            return exception.SqliteErrorCode;
        }
    }

    private CommandRunner OpenAnotherRunner() => _harness.CreateRunner(SqliteTrackingStore.Open(_harness.Database.FilePath));

    /// <summary>Reads through the store in a loop while commands are written; returns how many rounds it made.</summary>
    private static int ReadUntilCancelled(ITrackingStore store, CancellationToken cancellationToken)
    {
        int rounds = 0;
        while (!cancellationToken.IsCancellationRequested)
        {
            store.ListTickets(TicketRole.Coder, TicketState.New);
            store.SearchTickets("ticket");
            store.FindTicket(1);
            rounds++;
        }

        return rounds;
    }
}
