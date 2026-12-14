using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class CallJournalTests : IDisposable
{
    private const string SessionId = "claude-session-1";
    private const string SubagentId = "a5efec01921e00626";

    private readonly TemporaryDatabase _database = new();
    private readonly TemporaryRuntimeRoot _runtime = new();
    private readonly ManualTimeProvider _time = new(new DateTimeOffset(2026, 12, 14, 7, 51, 9, TimeSpan.Zero));

    public void Dispose()
    {
        _database.Dispose();
        _runtime.Dispose();
    }

    [Fact]
    public async Task Calls_SuccessCoreRejectionLeadRequiredAndError_EachLeavesOneLineInTheFileOfTheProcess()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath);
        TaskView task = (await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Journal"))).Record!;
        _time.Advance(TimeSpan.FromSeconds(1));
        await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "DONE"));
        _time.Advance(TimeSpan.FromSeconds(1));
        harness.AgentId = SubagentId;
        await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS"));
        _time.Advance(TimeSpan.FromSeconds(1));
        harness.AgentId = null;
        await harness.ProbeAsync();
        _time.Advance(TimeSpan.FromSeconds(1));
        _database.DropTickets();
        await harness.CallErrorAsync("show_ticket", ("ticket", "T0001"));

        JsonElement[] lines = await ReadLinesAsync(harness);

        Assert.Equal(5, lines.Length);
        Assert.Equal(
            ["get_or_create_task", "change_task_state", "change_task_state", "probe", "show_ticket"],
            lines.Select(line => line.GetProperty("tool").GetString()));
        Assert.Equal(
            ["2026-12-14T07:51:09+00:00", "2026-12-14T07:51:10+00:00", "2026-12-14T07:51:11+00:00", "2026-12-14T07:51:12+00:00", "2026-12-14T07:51:13+00:00"],
            lines.Select(line => line.GetProperty("time").GetString()));
        Assert.Equal(["main", "main", SubagentId, null, null], lines.Select(line => line.GetProperty("agentId").GetString()));
        Assert.All(lines, line => Assert.Equal(Sha256Hex(SessionId), line.GetProperty("sessionHash").GetString()));
        Assert.Equal("""{"title":"Journal"}""", lines[0].GetProperty("arguments").GetRawText());
        Assert.Equal($$"""{"taskId":{{task.Id}},"newState":"DONE"}""", lines[1].GetProperty("arguments").GetRawText());
        Assert.Equal("""{"ticket":"T0001"}""", lines[4].GetProperty("arguments").GetRawText());

        Assert.Equal("""{"result":"success"}""", lines[0].GetProperty("outcome").GetRawText());
        Assert.Equal($$"""{"result":"rejected","code":"{{RejectionCodes.InvalidTransition}}"}""", lines[1].GetProperty("outcome").GetRawText());
        Assert.Equal($$"""{"result":"rejected","code":"{{ServerRejectionCodes.LeadRequired}}"}""", lines[2].GetProperty("outcome").GetRawText());
        Assert.Equal("""{"result":"success"}""", lines[3].GetProperty("outcome").GetRawText());
        JsonElement failure = lines[4].GetProperty("outcome");
        Assert.Equal("error", failure.GetProperty("result").GetString());
        Assert.Contains("tracking database failed", failure.GetProperty("message").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Calls_TwoCallsAnHourApart_OneFileNamedByStartTimeAndProcessNumber()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath);

        await harness.ProbeAsync();
        _time.Advance(TimeSpan.FromHours(1));
        await harness.ProbeAsync();

        string file = Assert.Single(Directory.GetFiles(harness.CallsDirectory));
        Assert.Equal($"20261214T075109Z_{Environment.ProcessId}.jsonl", Path.GetFileName(file));
        Assert.Equal(2, (await File.ReadAllLinesAsync(file)).Length);
    }

    [Fact]
    public async Task Calls_NoCallYet_NoDirectoryIsCreated()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath);

        Assert.False(Directory.Exists(harness.CallsDirectory));
    }

    [Fact]
    public async Task Calls_RawSessionIdAndSessionIdArgument_RawSessionIdNeverReachesTheFile()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath);

        await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Journal"));
        await harness.ProbeAsync();

        string text = await File.ReadAllTextAsync(Assert.Single(Directory.GetFiles(harness.CallsDirectory)));
        Assert.DoesNotContain(SessionId, text, StringComparison.Ordinal);
        Assert.Contains(Sha256Hex(SessionId), text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Calls_ProcessWithoutSessionId_WritesNullSessionHash()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, null, _time, _runtime.DirectoryPath);

        await harness.ProbeAsync();

        Assert.Equal(JsonValueKind.Null, (await ReadLinesAsync(harness)).Single().GetProperty("sessionHash").ValueKind);
    }

    [Fact]
    public async Task Calls_ManyAtOnce_EveryLineIsWholeJson()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath);

        await Task.WhenAll(Enumerable.Range(0, 40).Select(number =>
            harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", $"Task {number} {new string('x', 2000)}"))));

        JsonElement[] lines = await ReadLinesAsync(harness);
        Assert.Equal(40, lines.Length);
        Assert.Equal(40, lines.Select(line => line.GetProperty("arguments").GetProperty("title").GetString()).Distinct().Count());
    }

    [Fact]
    public async Task Call_JournalFileCannotBeWritten_AnswersAsUsual()
    {
        string blockedDirectory = Path.Combine(_runtime.DirectoryPath, "calls");
        await File.WriteAllTextAsync(blockedDirectory, "a file where the directory of the journal should be");
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath, blockedDirectory);

        TaskView task = (await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Journal"))).Record!;
        ProbeResult probe = await harness.ProbeAsync();

        Assert.Equal("Journal", task.Title);
        Assert.Equal("main", probe.AgentId);
        Assert.True(File.Exists(blockedDirectory));
    }

    private static async Task<JsonElement[]> ReadLinesAsync(ServerHarness harness) =>
        (await File.ReadAllLinesAsync(Assert.Single(Directory.GetFiles(harness.CallsDirectory))))
            .Select(line => JsonDocument.Parse(line).RootElement.Clone())
            .ToArray();

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
