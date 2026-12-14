namespace GrayFactory.Tracking.Tests;

public sealed class CommandQueueTests
{
    [Fact]
    public async Task SubmitAsync_ManyThreadsWithReaders_RunsOneAtATimeAndReadsKeepWorking()
    {
        const int Count = 40;
        await using TrackingHarness harness = new();
        using CancellationTokenSource writesDone = new();
        Task<int> reader = Task.Run(() => ReadUntilCancelled(harness.Store, writesDone.Token));

        Task<CommandResult<TicketRecord>>[] submissions = [.. Enumerable.Range(0, Count).Select(i => Task.Run(
            () => harness.Queue.SubmitAsync(new CreateTicket($"lead-{i}", TicketRole.Coder, $"Ticket {i}", "ticket"))))];
        CommandResult<TicketRecord>[] results = await Task.WhenAll(submissions);
        await writesDone.CancelAsync();
        int reads = await reader;

        // The core reads the last number and inserts the next one; only one-at-a-time execution keeps them gapless and unique.
        Assert.Equal(Enumerable.Range(1, Count), results.Select(result => result.Record!.Number).Order());
        Assert.True(reads > 0);
    }

    [Fact]
    public async Task SubmitAsync_ExecutedAndRejectedCommands_AllJournaledWithCaller()
    {
        await using TrackingHarness harness = new();

        await harness.Queue.SubmitAsync(new CreateTask("lead-a", "Task"));
        await harness.Queue.SubmitAsync(new ClaimTask("lead-b", 1, ExpectedVersion: 5));
        await harness.Queue.SubmitAsync(new ChangeTicketState("lead-c", 7, TicketRole.Coder, 1, TicketState.Done));

        Assert.Collection(
            harness.Journal.Entries,
            entry => AssertEntry(entry, "lead-a", nameof(CreateTask), rejected: false),
            entry => AssertEntry(entry, "lead-b", nameof(ClaimTask), rejected: true),
            entry => AssertEntry(entry, "lead-c", nameof(ChangeTicketState), rejected: true));
    }

    [Fact]
    public async Task SubmitAsync_JournalWriteFails_ChangeStaysAndResultCarriesFailure()
    {
        InvalidOperationException journalDown = new("The journal is unavailable.");
        await using TrackingHarness harness = new(new RecordingJournal(_ => throw journalDown));

        CommandResult<TaskRecord> result = await harness.Queue.SubmitAsync(new CreateTask("lead-a", "Task"));

        Assert.True(result.IsExecuted);
        Assert.Null(result.RejectionCode);
        Assert.Null(result.Rejection);
        Assert.Same(journalDown, result.JournalFailure);
        Assert.Equal(result.Record, harness.Store.FindTask(result.Record.Id));
    }

    [Fact]
    public async Task SubmitAsync_JournalWriteFails_RejectionCarriesCodeAndJournalFailure()
    {
        InvalidOperationException journalDown = new("The journal is unavailable.");
        await using TrackingHarness harness = new(new RecordingJournal(_ => throw journalDown));

        CommandResult<TaskRecord> result = await harness.Queue.SubmitAsync(new CreateTask("lead-a", ""));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_ARGUMENT", result.RejectionCode);
        Assert.Equal("The task title is required.", result.Rejection);
        Assert.Same(journalDown, result.JournalFailure);
    }

    [Fact]
    public async Task DisposeAsync_WhileCommandRuns_CompletesItRejectsWaitingAndRefusesNew()
    {
        TaskCompletionSource firstJournaling = new(TaskCreationOptions.RunContinuationsAsynchronously);
        TaskCompletionSource releaseFirst = new(TaskCreationOptions.RunContinuationsAsynchronously);
        int writes = 0;
        await using TrackingHarness harness = new(new RecordingJournal(async _ =>
        {
            if (Interlocked.Increment(ref writes) == 1)
            {
                firstJournaling.SetResult();
                await releaseFirst.Task;
            }
        }));

        Task<CommandResult<TaskRecord>> running = harness.Queue.SubmitAsync(new CreateTask("lead-a", "Running"));
        await firstJournaling.Task;
        Task<CommandResult<TaskRecord>> waiting = harness.Queue.SubmitAsync(new CreateTask("lead-b", "Waiting"));
        ValueTask stopping = harness.Queue.DisposeAsync();
        releaseFirst.SetResult();
        await stopping;

        Assert.True((await running).IsExecuted);
        CommandResult<TaskRecord> rejected = await waiting;
        Assert.False(rejected.IsExecuted);
        Assert.Equal("QUEUE_STOPPING", rejected.RejectionCode);
        Assert.Equal("The command queue is stopping; the command was not executed.", rejected.Rejection);
        Assert.Equal(["Running"], harness.Store.ListTasks(TaskState.New).Select(task => task.Title));
        Assert.Equal(["lead-a", "lead-b"], harness.Journal.Entries.Select(entry => entry.Caller));
        Assert.Equal(rejected.Rejection, harness.Journal.Entries[1].Rejection);
        await Assert.ThrowsAsync<ObjectDisposedException>(() => harness.Queue.SubmitAsync(new CreateTask("lead-c", "Late")));
    }

    private static void AssertEntry(JournalEntry entry, string caller, string commandName, bool rejected)
    {
        Assert.Equal(caller, entry.Caller);
        Assert.StartsWith(commandName + " {", entry.Command, StringComparison.Ordinal);
        Assert.Equal(rejected, entry.Rejection is not null);
        Assert.Equal(TrackingHarness.Start, entry.At);
    }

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
