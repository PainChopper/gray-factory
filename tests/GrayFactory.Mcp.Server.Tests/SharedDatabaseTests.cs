using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class SharedDatabaseTests : IDisposable
{
    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Open_BothStoresInEitherOrderOnNewAndExistingFile_BothWork(bool bindingsFirst)
    {
        OpenBoth(bindingsFirst);
        OpenBoth(!bindingsFirst);

        SqliteTrackingStore tracking = SqliteTrackingStore.Open(_database.FilePath);
        LeadBindingStore bindings = LeadBindingStore.Open(_database.FilePath, TimeProvider.System);
        Assert.Empty(tracking.ListTasks(TaskState.New));
        Assert.Equal(LeadBindingStatus.Bound, bindings.Bind("hash", "lead-a").Status);
        Assert.Equal("wal", _database.ReadJournalMode());
    }

    [Fact]
    public async Task Open_BothStoresFromSeveralThreadsAtOnceOnNewFile_AllOpen()
    {
        using Barrier barrier = new(8);
        Task[] opens = [.. Enumerable.Range(0, 8).Select(index => Task.Factory.StartNew(
            () =>
            {
                barrier.SignalAndWait();
                OpenBoth(bindingsFirst: index % 2 == 0);
            },
            CancellationToken.None,
            TaskCreationOptions.LongRunning,
            TaskScheduler.Default))];

        await Task.WhenAll(opens);

        Assert.Empty(SqliteTrackingStore.Open(_database.FilePath).ListTasks(TaskState.New));
    }

    [Fact]
    public async Task ClaimTask_TwoServersOnOneDatabaseWithDifferentLeads_SecondWithTheSameVersionGetsVersionConflictAndFirstLead()
    {
        await using var first = await ServerHarness.StartAsync(_database.FilePath, "session-a");
        await using var second = await ServerHarness.StartAsync(_database.FilePath, "session-b");
        await first.BindLeadAsync("lead-a");
        await second.BindLeadAsync("lead-b");
        TaskView task = (await first.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Shared task"))).Record!;

        ToolResponse<TaskView> won = await first.CallAsync<ToolResponse<TaskView>>(
            "claim_task", ("taskId", task.Id), ("expectedVersion", task.Version));
        ToolResponse<TaskView> lost = await second.CallAsync<ToolResponse<TaskView>>(
            "claim_task", ("taskId", task.Id), ("expectedVersion", task.Version));

        Assert.Null(won.RejectionCode);
        Assert.Equal("lead-a", won.Record!.LeadName);
        Assert.Equal(RejectionCodes.VersionConflict, lost.RejectionCode);
        Assert.Equal(won.Record, lost.Record);
        Assert.Equal(won.Record, (await second.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", task.Id))).Record);
    }

    private void OpenBoth(bool bindingsFirst)
    {
        if (bindingsFirst)
        {
            LeadBindingStore.Open(_database.FilePath, TimeProvider.System);
            SqliteTrackingStore.Open(_database.FilePath);
        }
        else
        {
            SqliteTrackingStore.Open(_database.FilePath);
            LeadBindingStore.Open(_database.FilePath, TimeProvider.System);
        }
    }
}
