using System.Security.Cryptography;
using System.Text;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class SharedDatabaseTests : IDisposable
{
    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public async Task ClaimTask_TwoServersOnOneDatabaseWithDifferentSessions_SecondWithTheSameVersionGetsVersionConflictAndFirstSession()
    {
        await using var first = await ServerHarness.StartAsync(_database.FilePath, "session-a");
        await using var second = await ServerHarness.StartAsync(_database.FilePath, "session-b");
        TaskView task = (await first.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Shared task"))).Record!;

        ToolResponse<TaskView> won = await first.CallAsync<ToolResponse<TaskView>>(
            "claim_task", ("taskId", task.Id), ("expectedVersion", task.Version));
        ToolResponse<TaskView> lost = await second.CallAsync<ToolResponse<TaskView>>(
            "claim_task", ("taskId", task.Id), ("expectedVersion", task.Version));

        Assert.Null(won.RejectionCode);
        Assert.Equal(Sha256Hex("session-a"), won.Record!.ClaimedInSessionId);
        Assert.Equal(RejectionCodes.VersionConflict, lost.RejectionCode);
        Assert.Equal(won.Record, lost.Record);
        Assert.Equal(won.Record, (await second.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", task.Id))).Record);
        Assert.Equal([Sha256Hex("session-a"), Sha256Hex("session-a")], _database.ReadJournalSessionIds());
    }

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
