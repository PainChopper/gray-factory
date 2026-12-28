using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using GrayFactory.Mcp.Server;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class ProbeToolTests : IDisposable
{
    private const string HookHash = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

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
    public async Task Probe_WithoutHookClient_UsesPairedFallbackFromStartupEnv(string? value, bool present)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: value);

        ProbeResult result = await harness.ProbeAsync();

        Assert.Equal(present ? "claude-code" : null, result.Client);
        Assert.Equal(present ? Sha256Hex(value!) : null, result.SessionHash);
    }

    [Fact]
    public async Task Probe_StructuredJson_HasExactlyFourFieldsAndNoClaudeCodeSessionId()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");

        JsonElement json = await harness.ProbeJsonAsync();

        Assert.Equal(
            ["agentId", "client", "processId", "sessionHash"],
            json.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.False(json.TryGetProperty("claudeCodeSessionId", out _));
        Assert.Equal("main", json.GetProperty("agentId").GetString());
        Assert.Equal("claude-code", json.GetProperty("client").GetString());
        Assert.Equal(Environment.ProcessId, json.GetProperty("processId").GetInt32());
        Assert.Equal(Sha256Hex("claude-session-1"), json.GetProperty("sessionHash").GetString());
    }

    [Fact]
    public async Task Probe_NoSessionIdAndNoHookClient_StructuredJsonHasClientAndSessionHashAsNull()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: null);

        JsonElement json = await harness.ProbeJsonAsync();

        Assert.Equal(
            ["agentId", "client", "processId", "sessionHash"],
            json.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal(JsonValueKind.Null, json.GetProperty("client").ValueKind);
        Assert.Equal(JsonValueKind.Null, json.GetProperty("sessionHash").ValueKind);
    }

    [Fact]
    public async Task Probe_HookProvidesValidClientWithoutSessionHash_DoesNotFallbackToStartupEnv()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");
        harness.Client = "antigravity";

        ProbeResult result = await harness.ProbeAsync();

        Assert.Equal("antigravity", result.Client);
        Assert.Null(result.SessionHash);
    }

    [Fact]
    public async Task Probe_HookProvidesClientAndSessionHash_OverridesStartupEnv()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: "claude-session-1");
        harness.Client = "claude-code";
        harness.SessionHash = HookHash;

        ProbeResult result = await harness.ProbeAsync();

        Assert.Equal("claude-code", result.Client);
        Assert.Equal(HookHash, result.SessionHash);
    }

    [Theory]
    [InlineData("INVALID", "not-a-hash", "claude-session-1", "claude-code", true)]
    [InlineData("", HookHash, null, null, false)]
    [InlineData("antigravity", "not-a-hash", "claude-session-1", "antigravity", false)]
    [InlineData("antigravity", "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF", "claude-session-1", "antigravity", false)]
    public async Task Probe_InvalidHookClientOrSessionHash_TurnsInvalidValueIntoNullAndRespectsPairedFallback(
        string hookClient,
        string hookSessionHash,
        string? envSessionId,
        string? expectedClient,
        bool expectEnvHash)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: envSessionId);

        var raw = await harness.CallRawAsync("probe", ("client", hookClient), ("sessionHash", hookSessionHash));
        ProbeResult result = raw.StructuredContent!.Value.Deserialize<ProbeResult>(JsonSerializerOptions.Web)!;

        Assert.Equal(expectedClient, result.Client);
        Assert.Equal(expectEnvHash ? Sha256Hex(envSessionId!) : null, result.SessionHash);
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
