using GrayFactory.Mcp.Server;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class LeadBindingStoreTests : IDisposable
{
    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public void Open_NewFile_CreatesEmptyBindingTableInWalMode()
    {
        LeadBindingStore.Open(_database.FilePath, TimeProvider.System);

        Assert.Equal("wal", _database.ReadJournalMode());
        Assert.Empty(_database.ReadBindings());
    }

    [Fact]
    public async Task Bind_SameHashFromTwoStoresAtOnce_OneBoundOneConflictAndOneRecord()
    {
        LeadBindingStore first = LeadBindingStore.Open(_database.FilePath, TimeProvider.System);
        LeadBindingStore second = LeadBindingStore.Open(_database.FilePath, TimeProvider.System);

        for (int round = 0; round < 10; round++)
        {
            string hash = $"hash-{round}";

            BindLeadResult[] results = await RunTogetherAsync(
                () => first.Bind(hash, "lead-a"),
                () => second.Bind(hash, "lead-b"));

            Assert.Equal(
                [LeadBindingStatus.Bound, LeadBindingStatus.Conflict],
                results.Select(result => result.Status).Order());
            BindLeadResult winner = results.Single(result => result.Status == LeadBindingStatus.Bound);
            Assert.All(results, result => Assert.Equal(winner.LeadName, result.LeadName));
            Assert.Equal(winner.LeadName, first.FindLeadName(hash));
        }

        Assert.Equal(10, _database.ReadBindings().Count);
    }

    [Fact]
    public async Task Bind_DifferentHashesFromSeparateStoresAtOnce_AllStored()
    {
        const int count = 8;
        LeadBindingStore[] stores = [.. Enumerable.Range(0, count).Select(_ => LeadBindingStore.Open(_database.FilePath, TimeProvider.System))];

        BindLeadResult[] results = await RunTogetherAsync(
            [.. stores.Select<LeadBindingStore, Func<BindLeadResult>>((store, i) => () => store.Bind($"hash-{i}", $"lead-{i}"))]);

        Assert.All(results, result => Assert.Equal(LeadBindingStatus.Bound, result.Status));
        Assert.Equal(
            Enumerable.Range(0, count).Select(i => ($"hash-{i}", $"lead-{i}")),
            _database.ReadBindings().Select(row => (row.SessionHash, row.LeadName)));
    }

    /// <summary>Starts every action on its own thread and releases them together through a barrier.</summary>
    private static async Task<BindLeadResult[]> RunTogetherAsync(params Func<BindLeadResult>[] actions)
    {
        using Barrier barrier = new(actions.Length);
        Task<BindLeadResult>[] tasks = [.. actions.Select(action => Task.Factory.StartNew(
            () =>
            {
                barrier.SignalAndWait();
                return action();
            },
            CancellationToken.None,
            TaskCreationOptions.LongRunning,
            TaskScheduler.Default))];

        return await Task.WhenAll(tasks);
    }
}
