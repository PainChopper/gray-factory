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
    public async Task Catalog_ProbeIsReadOnlyClosedWorldWithoutInputProperties()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = await harness.ListToolsAsync();

        var tool = tools.Single(tool => tool.Name == "probe");
        Assert.True(tool.ProtocolTool.Annotations?.ReadOnlyHint);
        Assert.False(tool.ProtocolTool.Annotations?.OpenWorldHint);
        Assert.False(tool.ProtocolTool.InputSchema.TryGetProperty("properties", out JsonElement properties)
            && properties.EnumerateObject().Any());
    }

    [Fact]
    public async Task Probe_TwoCalls_HaveSameProcessId()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        ProbeResult first = await harness.ProbeAsync();
        ProbeResult second = await harness.ProbeAsync();

        Assert.Equal(Environment.ProcessId, first.ProcessId);
        Assert.Equal(Environment.ProcessId, second.ProcessId);
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData("", false)]
    [InlineData("claude-session-1", true)]
    public async Task Probe_ClaudeCodeSessionIdFromStartup_ReportsHashOrNull(string? value, bool present)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: value);

        ProbeResult result = await harness.ProbeAsync();

        Assert.Equal(present ? Sha256Hex(value!) : null, result.ClaudeCodeSessionId);
    }

    [Fact]
    public async Task Probe_StructuredJson_HasExactlyThreeFieldsAndTheHashAsText()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");

        JsonElement json = await harness.ProbeJsonAsync();

        Assert.Equal(
            ["agentId", "claudeCodeSessionId", "processId"],
            json.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal("main", json.GetProperty("agentId").GetString());
        Assert.Equal(Environment.ProcessId, json.GetProperty("processId").GetInt32());
        Assert.Equal(Sha256Hex("claude-session-1"), json.GetProperty("claudeCodeSessionId").GetString());
    }

    [Fact]
    public async Task Probe_NoSessionId_StructuredJsonHasTheFieldAsNull()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: null);

        JsonElement json = await harness.ProbeJsonAsync();

        Assert.Equal(
            ["agentId", "claudeCodeSessionId", "processId"],
            json.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal(JsonValueKind.Null, json.GetProperty("claudeCodeSessionId").ValueKind);
    }

    [Theory]
    [InlineData("main")]
    [InlineData("a5efec01921e00626")]
    [InlineData(null)]
    public async Task Probe_AgentIdOfTheCall_IsReturnedAsReceivedOrNull(string? agentId)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        harness.AgentId = agentId;

        JsonElement json = await harness.ProbeJsonAsync();

        Assert.Equal(agentId, json.GetProperty("agentId").GetString());
        Assert.Equal(agentId is null ? JsonValueKind.Null : JsonValueKind.String, json.GetProperty("agentId").ValueKind);
    }

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
