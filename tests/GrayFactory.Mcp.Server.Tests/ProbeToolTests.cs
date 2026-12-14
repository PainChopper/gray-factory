using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using GrayFactory.Mcp.Server;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class ProbeToolTests : IDisposable
{
    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public async Task Catalog_ListsProbeAndBindLead_ProbeIsReadOnlyClosedWorldWithoutInputProperties()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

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
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");

        ProbeResult before = await harness.ProbeAsync();
        await harness.BindLeadAsync("lead-a");
        ProbeResult after = await harness.ProbeAsync();

        Assert.Null(before.BoundLead);
        Assert.Equal("lead-a", after.BoundLead);
    }

    [Fact]
    public async Task Probe_TwoCalls_HaveSameInstanceIdAndProcessId()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        ProbeResult first = await harness.ProbeAsync();
        ProbeResult second = await harness.ProbeAsync();

        Assert.Equal(first.InstanceId, second.InstanceId);
        Assert.False(string.IsNullOrEmpty(first.InstanceId));
        Assert.Equal(Environment.ProcessId, first.ProcessId);
        Assert.Equal(Environment.ProcessId, second.ProcessId);
    }

    [Theory]
    [InlineData(null, MetaFieldStatus.Missing)]
    [InlineData("", MetaFieldStatus.Invalid)]
    [InlineData("claude-session-1", MetaFieldStatus.Present)]
    public async Task Probe_ClaudeCodeSessionIdFromStartup_ReportsStatusAndHash(string? value, MetaFieldStatus expected)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: value);

        ProbeResult result = await harness.ProbeAsync();

        Assert.Equal(expected, result.ClaudeCodeSessionId.Status);
        Assert.Equal(expected == MetaFieldStatus.Present ? Sha256Hex(value!) : null, result.ClaudeCodeSessionId.Sha256);
    }

    [Fact]
    public async Task Probe_StructuredJson_HasExactlyFourFieldsAndNestedSessionIdObject()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");
        await harness.BindLeadAsync("lead-a");

        JsonElement json = await harness.ProbeJsonAsync();

        Assert.Equal(
            ["boundLead", "claudeCodeSessionId", "instanceId", "processId"],
            json.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal(Environment.ProcessId, json.GetProperty("processId").GetInt32());
        Assert.Equal("lead-a", json.GetProperty("boundLead").GetString());
        JsonElement session = json.GetProperty("claudeCodeSessionId");
        Assert.Equal(JsonValueKind.Object, session.ValueKind);
        Assert.Equal("present", session.GetProperty("status").GetString());
        Assert.Equal(Sha256Hex("claude-session-1"), session.GetProperty("sha256").GetString());
    }

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
