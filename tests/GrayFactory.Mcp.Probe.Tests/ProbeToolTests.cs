using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using GrayFactory.Mcp.Probe;

namespace GrayFactory.Mcp.Probe.Tests;

public sealed class ProbeToolTests : IDisposable
{
    private const string OldRevision = "2025-11-25";

    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public async Task Catalog_ListsProbeAndBindLead_ProbeIsReadOnlyClosedWorldWithoutInputProperties()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath);

        var tools = await harness.ListToolsAsync();

        Assert.Equal(["bind_lead", "probe"], tools.Select(tool => tool.Name).Order(StringComparer.Ordinal));
        var tool = tools.Single(tool => tool.Name == "probe");
        Assert.True(tool.ProtocolTool.Annotations?.ReadOnlyHint);
        Assert.False(tool.ProtocolTool.Annotations?.OpenWorldHint);
        Assert.False(tool.ProtocolTool.InputSchema.TryGetProperty("properties", out JsonElement properties)
            && properties.EnumerateObject().Any());
    }

    [Fact]
    public async Task Probe_BeforeAndAfterBindLead_ReportsBoundLeadOfThisProcessHash()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");

        ProbeResult before = await harness.ProbeAsync();
        await harness.BindLeadAsync("lead-a");
        ProbeResult after = await harness.ProbeAsync();

        Assert.Null(before.BoundLead);
        Assert.Equal("lead-a", after.BoundLead);
    }

    [Fact]
    public async Task Probe_CallWithIdsThenCallWithoutMeta_SecondCallIsMissingWithoutHash()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath);
        JsonObject meta = new() { ["threadId"] = "thread-1", ["sessionId"] = "session-1" };

        ProbeResult first = await harness.ProbeAsync(meta);
        ProbeResult second = await harness.ProbeAsync();

        Assert.Equal(MetaFieldStatus.Present, first.ThreadId.Status);
        Assert.Equal(MetaFieldStatus.Present, first.SessionId.Status);
        Assert.NotNull(first.ThreadId.Sha256);
        Assert.Equal(MetaFieldStatus.Missing, second.ThreadId.Status);
        Assert.Null(second.ThreadId.Sha256);
        Assert.Equal(MetaFieldStatus.Missing, second.SessionId.Status);
        Assert.Null(second.SessionId.Sha256);
    }

    [Fact]
    public async Task Probe_DifferentThreadIdAndSessionId_EachHashMatchesItsOwnValue()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath);
        JsonObject meta = new() { ["threadId"] = "thread-1", ["sessionId"] = "session-1" };

        ProbeResult result = await harness.ProbeAsync(meta);

        Assert.Equal(Sha256Hex("thread-1"), result.ThreadId.Sha256);
        Assert.Equal(Sha256Hex("session-1"), result.SessionId.Sha256);
    }

    [Fact]
    public async Task Probe_ConcurrentCallsWithDifferentThreadIds_EachResponseHasItsOwnHash()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath);
        string[] values = Enumerable.Range(0, 20).Select(i => $"thread-{i}").ToArray();

        ProbeResult[] results = await Task.WhenAll(values.Select(value =>
            harness.ProbeAsync(new JsonObject { ["threadId"] = value })));

        for (int i = 0; i < values.Length; i++)
        {
            Assert.Equal(Sha256Hex(values[i]), results[i].ThreadId.Sha256);
        }

        Assert.Equal(values.Length, results.Select(result => result.CallId).Distinct().Count());
    }

    [Fact]
    public async Task Probe_ThreadIdInModelArguments_DoesNotInfluenceResult()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath);
        var arguments = new Dictionary<string, JsonElement>
        {
            ["threadId"] = JsonSerializer.SerializeToElement("forged-thread"),
            ["sessionId"] = JsonSerializer.SerializeToElement("forged-session"),
        };

        ProbeResult result = await harness.ProbeAsync(arguments: arguments);

        Assert.Equal(MetaFieldStatus.Missing, result.ThreadId.Status);
        Assert.Null(result.ThreadId.Sha256);
        Assert.Equal(MetaFieldStatus.Missing, result.SessionId.Status);
        Assert.Null(result.SessionId.Sha256);
    }

    [Fact]
    public async Task Probe_TwoCalls_HaveNewCallIdButSameInstanceIdAndProcessData()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath);

        ProbeResult first = await harness.ProbeAsync();
        ProbeResult second = await harness.ProbeAsync();

        Assert.NotEqual(first.CallId, second.CallId);
        Assert.Equal(first.InstanceId, second.InstanceId);
        Assert.Equal("lab-a", first.Lab);
        Assert.Equal(Environment.ProcessId, first.ProcessId);
        Assert.False(string.IsNullOrEmpty(first.ProtocolVersion));
    }

    [Theory]
    [InlineData(null, MetaFieldStatus.Missing)]
    [InlineData("", MetaFieldStatus.Invalid)]
    [InlineData("claude-session-1", MetaFieldStatus.Present)]
    public async Task Probe_ClaudeCodeSessionIdFromStartup_ReportsStatusAndHash(string? value, MetaFieldStatus expected)
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: value);

        ProbeResult result = await harness.ProbeAsync();

        Assert.Equal(expected, result.ClaudeCodeSessionId.Status);
        Assert.Equal(expected == MetaFieldStatus.Present ? Sha256Hex(value!) : null, result.ClaudeCodeSessionId.Sha256);
    }

    [Fact]
    public async Task Probe_MetaKeys_AreSortedOrdinallyWithoutValues()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath, protocolVersion: OldRevision);
        JsonObject meta = new() { ["zeta"] = "secret-z", ["alpha"] = 1, ["Zed"] = "secret-Z", ["claudecode/toolUseId"] = "tool-1" };

        ProbeResult result = await harness.ProbeAsync(meta);

        Assert.Equal(["Zed", "alpha", "claudecode/toolUseId", "zeta"], result.MetaKeys);
    }

    [Fact]
    public async Task Probe_WithoutMeta_ReturnsEmptyMetaKeys()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath, protocolVersion: OldRevision);

        ProbeResult result = await harness.ProbeAsync();

        Assert.Empty(result.MetaKeys);
    }

    [Fact]
    public async Task Probe_ToolUseIdInMeta_ReportsStatusAndHash()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath);

        ProbeResult present = await harness.ProbeAsync(new JsonObject { ["claudecode/toolUseId"] = "toolu_1" });
        ProbeResult missing = await harness.ProbeAsync();

        Assert.Equal(MetaFieldStatus.Present, present.ToolUseId.Status);
        Assert.Equal(Sha256Hex("toolu_1"), present.ToolUseId.Sha256);
        Assert.Equal(MetaFieldStatus.Missing, missing.ToolUseId.Status);
        Assert.Null(missing.ToolUseId.Sha256);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("2025-11-25")]
    public async Task Probe_ClientInfo_ReportsClientNameAndVersion(string? protocolVersion)
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath, protocolVersion: protocolVersion);

        ProbeResult result = await harness.ProbeAsync();

        Assert.Equal("test-client", result.ClientName);
        Assert.Equal("1.2.3", result.ClientVersion);
    }

    [Fact]
    public async Task Probe_StructuredJson_HasNestedIdentityObjectsAndNoFlatKeys()
    {
        await using var harness = await ProbeServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");
        JsonObject meta = new() { ["threadId"] = "thread-1", ["claudecode/toolUseId"] = "toolu_1" };

        JsonElement json = await harness.ProbeJsonAsync(meta);

        foreach (string name in new[] { "threadId", "sessionId", "claudeCodeSessionId", "toolUseId" })
        {
            JsonElement field = json.GetProperty(name);
            Assert.Equal(JsonValueKind.Object, field.ValueKind);
            Assert.True(field.TryGetProperty("status", out _));
            Assert.True(field.TryGetProperty("sha256", out _));
        }

        Assert.Equal("present", json.GetProperty("threadId").GetProperty("status").GetString());
        Assert.Equal("missing", json.GetProperty("sessionId").GetProperty("status").GetString());
        Assert.DoesNotContain(
            json.EnumerateObject().Select(property => property.Name),
            name => name.EndsWith("Status", StringComparison.Ordinal) || name.EndsWith("Sha256", StringComparison.Ordinal));
    }

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
