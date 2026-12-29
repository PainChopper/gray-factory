using System.Text.Json;
using System.Text.Json.Nodes;
using GrayFactory.ClaudeCodexHook;

namespace GrayFactory.ClaudeCodexHook.Tests;

public sealed class AgentIdHookTests
{
    public const string SharedVectorInput = "gray-factory-session-тест-é-01";
    public const string SharedVectorSha256 = "96a1c9ab5c1647ce6d0fc64d3fda88c13c473358665fbfdc9c41240d924b358f";

    private const string MainChatInput = """
        {"session_id":"gray-factory-session-тест-é-01","hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__show_task","tool_input":{"taskId":7,"note":"é \"q\"","nested":{"a":[1,2.50,null]}},"tool_use_id":"t"}
        """;

    [Fact]
    public void BuildReply_MainChatInput_SetsAgentIdClientAndSha256SessionHashAndAllows()
    {
        Assert.True(AgentIdHook.TryBuildReply(MainChatInput, AgentIdHook.Client, out string? reply, out string? error));
        Assert.Null(error);

        JsonElement output = JsonDocument.Parse(reply).RootElement;
        Assert.Equal(["hookSpecificOutput"], output.EnumerateObject().Select(property => property.Name));
        JsonElement specific = output.GetProperty("hookSpecificOutput");
        Assert.Equal("PreToolUse", specific.GetProperty("hookEventName").GetString());
        Assert.Equal("allow", specific.GetProperty("permissionDecision").GetString());
        JsonElement updated = specific.GetProperty("updatedInput");
        Assert.Equal("main", updated.GetProperty("agentId").GetString());
        Assert.Equal("claude-code", updated.GetProperty("client").GetString());
        Assert.Equal(SharedVectorSha256, updated.GetProperty("sessionHash").GetString());
    }

    [Theory]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","agent_id":"a5efec01921e00626","agent_type":"general-purpose","tool_input":{"text":"x"}}""", "a5efec01921e00626")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","agent_id":"","tool_input":{"text":"x"}}""", "main")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","agent_id":null,"tool_input":{"text":"x"}}""", "main")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{"text":"x"}}""", "main")]
    public void BuildReply_AgentIdOfTheInput_BecomesTheValueOrMain(string input, string expected)
    {
        Assert.True(AgentIdHook.TryBuildReply(input, AgentIdHook.Client, out string? reply, out _));

        JsonElement updated = UpdatedInput(reply);
        Assert.Equal(expected, updated.GetProperty("agentId").GetString());
        Assert.Equal("claude-code", updated.GetProperty("client").GetString());
    }

    [Theory]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{"text":"x"}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","session_id":null,"tool_input":{"text":"x"}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","session_id":"","tool_input":{"text":"x"}}""")]
    public void BuildReply_MissingNullOrEmptySessionId_SetsSessionHashToNull(string input)
    {
        Assert.True(AgentIdHook.TryBuildReply(input, AgentIdHook.Client, out string? reply, out _));

        JsonElement updated = UpdatedInput(reply);
        Assert.Equal("claude-code", updated.GetProperty("client").GetString());
        Assert.True(updated.TryGetProperty("sessionHash", out JsonElement sessionHash));
        Assert.Equal(JsonValueKind.Null, sessionHash.ValueKind);
    }

    [Fact]
    public void BuildReply_ModelPassedSpoofedHiddenFields_AllThreeAreOverwritten()
    {
        const string input = """
            {"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","session_id":"gray-factory-session-тест-é-01","tool_input":{"text":"x","agentId":"model-claims-this","client":"antigravity","sessionHash":"0000000000000000000000000000000000000000000000000000000000000000"}}
            """;

        Assert.True(AgentIdHook.TryBuildReply(input, AgentIdHook.Client, out string? reply, out _));

        JsonElement updated = UpdatedInput(reply);
        Assert.Equal("main", updated.GetProperty("agentId").GetString());
        Assert.Equal("claude-code", updated.GetProperty("client").GetString());
        Assert.Equal(SharedVectorSha256, updated.GetProperty("sessionHash").GetString());
        Assert.Equal(["text", "agentId", "client", "sessionHash"], updated.EnumerateObject().Select(property => property.Name));
    }

    [Theory]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"x"}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__other__show_task","tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory-other__show_task","tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":null,"tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":42,"tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{},"agent_id":42}""")]
    public void BuildReply_CallOfAnotherTool_SaysNothing(string input)
    {
        Assert.True(AgentIdHook.TryBuildReply(input, AgentIdHook.Client, out string? reply, out string? error));

        Assert.Equal(string.Empty, reply);
        Assert.Null(error);
    }

    [Fact]
    public void BuildReply_ToolNameWithUnderscore_AsCodexSpellsIt_Allows()
    {
        Assert.True(AgentIdHook.TryBuildReply(
            """{"hook_event_name":"PreToolUse","tool_name":"mcp__gray_factory__probe","tool_input":{}}""", "codex", out string? reply, out _));

        Assert.Equal("codex", UpdatedInput(reply).GetProperty("client").GetString());
    }

    [Fact]
    public void BuildReply_OtherArguments_AreReturnedUnchanged()
    {
        Assert.True(AgentIdHook.TryBuildReply(MainChatInput, AgentIdHook.Client, out string? reply, out _));

        JsonObject updated = JsonNode.Parse(UpdatedInput(reply).GetRawText())!.AsObject();
        JsonObject original = JsonNode.Parse(MainChatInput)!["tool_input"]!.AsObject();
        updated.Remove("agentId");
        updated.Remove("client");
        updated.Remove("sessionHash");
        Assert.True(JsonNode.DeepEquals(original, updated), updated.ToJsonString());
    }

    [Fact]
    public void BuildReply_NoArguments_ReturnsOnlyHiddenHookFields()
    {
        Assert.True(AgentIdHook.TryBuildReply("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{}}""", AgentIdHook.Client, out string? reply, out _));

        Assert.Equal("""{"agentId":"main","client":"claude-code","sessionHash":null}""", UpdatedInput(reply).GetRawText());
    }

    [Theory]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("[]")]
    [InlineData("null")]
    [InlineData("""{"hook_event_name":"PostToolUse","tool_input":{}}""")]
    [InlineData("""{"tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe"}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":"text"}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{},"agent_id":42}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{},"session_id":42}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{},"session_id":true}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{},"session_id":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{},"session_id":[]}""")]
    public void BuildReply_InputIsNotValidPreToolUseEventWithStrings_IsRefused(string input)
    {
        Assert.False(AgentIdHook.TryBuildReply(input, AgentIdHook.Client, out string? reply, out string? error));

        Assert.Null(reply);
        Assert.False(string.IsNullOrWhiteSpace(error));
    }

    private static JsonElement UpdatedInput(string? reply) =>
        JsonDocument.Parse(reply!).RootElement.GetProperty("hookSpecificOutput").GetProperty("updatedInput");
}
