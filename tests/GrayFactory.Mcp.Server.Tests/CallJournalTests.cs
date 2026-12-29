using System.Globalization;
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
    public async Task Call_RequiredArgumentMissing_LeavesOneLineRejectedAsInvalidArgument()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath);

        await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "CODER"), ("name", "t"));

        JsonElement line = Assert.Single(await ReadLinesAsync(harness));
        Assert.Equal("get_or_create_ticket", line.GetProperty("tool").GetString());
        Assert.Equal($$"""{"result":"rejected","code":"{{RejectionCodes.InvalidArgument}}"}""", line.GetProperty("outcome").GetRawText());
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
        Assert.All(lines, line => Assert.Equal("claude-code", line.GetProperty("client").GetString()));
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

    /// <summary>One call for each way a call ends: the whole line, every field in its place. The clock stands still.</summary>
    [Fact]
    public async Task Calls_EveryWayACallEnds_WritesTheWholeLine()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, SessionId, _time, _runtime.DirectoryPath);
        await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Journal"));
        await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "CODER"), ("name", "t"));
        harness.AgentId = SubagentId;
        await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", 1), ("newState", "IN_PROGRESS"));
        harness.AgentId = "main";
        _database.DropTickets();
        await harness.CallErrorAsync("show_ticket", ("ticket", "T0001"));

        string Line(string agentId, string tool, string arguments, string outcome) =>
            $$"""{"time":"2026-12-14T07:51:09+00:00","client":"claude-code","sessionHash":"{{Sha256Hex(SessionId)}}","agentId":"{{agentId}}","tool":"{{tool}}","arguments":{{arguments}},"outcome":{{outcome}}}""";

        string[] expected =
            [
                Line("main", "get_or_create_task", """{"title":"Journal"}""", """{"result":"success"}"""),
                Line("main", "get_or_create_ticket", """{"role":"CODER","name":"t"}""", $$"""{"result":"rejected","code":"{{RejectionCodes.InvalidArgument}}"}"""),
                Line(SubagentId, "change_task_state", """{"taskId":1,"newState":"IN_PROGRESS"}""", $$"""{"result":"rejected","code":"{{ServerRejectionCodes.LeadRequired}}"}"""),
                Line("main", "show_ticket", """{"ticket":"T0001"}""", """{"result":"error","message":"The tracking database failed the call: SQLite Error 1: \u0027no such table: Tickets\u0027."}"""),
            ];
        Assert.Equal(
            string.Join('\n', expected),
            string.Join('\n', await File.ReadAllLinesAsync(Assert.Single(Directory.GetFiles(harness.CallsDirectory)))));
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

    /// <summary>The Thai calendar counts the years from another era than the one the name of the file promises.</summary>
    [Fact]
    public void Append_SystemCalendarIsNotGregorian_FileNameStillHasTheGregorianDate()
    {
        CultureInfo culture = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = new CultureInfo("th-TH");
        try
        {
            string directory = Path.Combine(_runtime.DirectoryPath, "calls");

            new CallJournal(directory, _time, 42).Append(null, null, null, "probe", null, CallOutcome.Success);

            Assert.Equal("20261214T075109Z_42.jsonl", Path.GetFileName(Assert.Single(Directory.GetFiles(directory))));
        }
        finally
        {
            CultureInfo.CurrentCulture = culture;
        }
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
    public async Task Calls_ProcessWithoutSessionId_WritesNullClientAndSessionHash()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, null, _time, _runtime.DirectoryPath);

        await harness.ProbeAsync();

        JsonElement line = (await ReadLinesAsync(harness)).Single();
        Assert.Equal(JsonValueKind.Null, line.GetProperty("client").ValueKind);
        Assert.Equal(JsonValueKind.Null, line.GetProperty("sessionHash").ValueKind);
    }

    [Fact]
    public async Task Calls_HiddenFieldsStrippedFromArgumentsAndInvalidClientOrSessionHashBecomeNull()
    {
        string validHash = Sha256Hex("agy-session-1");
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, null, _time, _runtime.DirectoryPath);
        harness.Client = "antigravity";
        harness.SessionHash = validHash;
        await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Agy task"));

        harness.AgentId = null;
        harness.Client = null;
        harness.SessionHash = null;
        await harness.CallRawAsync(
            "get_or_create_task",
            ("title", "Refused"),
            ("agentId", 123),
            ("client", "BAD_CLIENT"),
            ("sessionHash", "not-hex"));

        JsonElement[] lines = await ReadLinesAsync(harness);
        Assert.Equal(2, lines.Length);

        Assert.Equal("antigravity", lines[0].GetProperty("client").GetString());
        Assert.Equal(validHash, lines[0].GetProperty("sessionHash").GetString());
        Assert.Equal("""{"title":"Agy task"}""", lines[0].GetProperty("arguments").GetRawText());

        Assert.Equal(JsonValueKind.Null, lines[1].GetProperty("client").ValueKind);
        Assert.Equal(JsonValueKind.Null, lines[1].GetProperty("sessionHash").ValueKind);
        Assert.Equal(JsonValueKind.Null, lines[1].GetProperty("agentId").ValueKind);
        Assert.Equal("""{"title":"Refused"}""", lines[1].GetProperty("arguments").GetRawText());
        Assert.Equal(ServerRejectionCodes.LeadRequired, lines[1].GetProperty("outcome").GetProperty("code").GetString());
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
