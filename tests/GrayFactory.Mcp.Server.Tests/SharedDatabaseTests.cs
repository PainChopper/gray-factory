using System.Security.Cryptography;
using System.Text;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class SharedDatabaseTests : IDisposable
{
    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public async Task ChangeTaskState_TwoServersOnOneDatabaseTakeTheSameTask_SecondGetsInvalidTransitionWithTheFirstSession()
    {
        await using var first = await ServerHarness.StartAsync(_database.FilePath, "session-a");
        await using var second = await ServerHarness.StartAsync(_database.FilePath, "session-b");
        TaskView task = (await first.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Shared task"))).Record!;

        ToolResponse<TaskView> won = await first.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS"));
        ToolResponse<TaskView> lost = await second.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS"));

        Assert.Null(won.RejectionCode);
        Assert.Equal(Sha256Hex("session-a"), won.Record!.ClaimedInSessionId);
        Assert.Equal(RejectionCodes.InvalidTransition, lost.RejectionCode);
        Assert.Contains("already IN_PROGRESS", lost.Rejection, StringComparison.Ordinal);
        Assert.Contains("PAUSED, BLOCKED, IN_REVIEW, CANCELLED", lost.Rejection, StringComparison.Ordinal);
        Assert.Equal(won.Record, lost.Record);
        Assert.Equal(won.Record, (await second.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", task.Id))).Record);
        Assert.Equal([Sha256Hex("session-a"), Sha256Hex("session-a")], _database.ReadJournalSessionIds());
    }

    [Fact]
    public async Task ChangeTaskState_AnotherServerMovesTheTaskOn_TheSessionThatTookItStaysInTheTask()
    {
        await using var first = await ServerHarness.StartAsync(_database.FilePath, "session-a");
        await using var second = await ServerHarness.StartAsync(_database.FilePath, "session-b");
        TaskView task = (await first.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Shared task"))).Record!;
        await first.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS"));

        ToolResponse<TaskView> moved = await second.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("newState", "IN_REVIEW"));

        Assert.Null(moved.RejectionCode);
        Assert.Equal("IN_REVIEW", moved.Record!.State);
        Assert.Equal("claude-code", moved.Record.CreatedByClient);
        Assert.Equal("claude-code", moved.Record.ClaimedByClient);
        Assert.Equal(Sha256Hex("session-a"), moved.Record.ClaimedInSessionId);
        Assert.Equal([Sha256Hex("session-a"), Sha256Hex("session-a"), Sha256Hex("session-b")], _database.ReadJournalSessionIds());
    }

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
