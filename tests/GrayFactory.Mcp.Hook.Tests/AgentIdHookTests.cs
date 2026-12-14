using System.Text.Json;
using System.Text.Json.Nodes;
using GrayFactory.Mcp.Hook;

namespace GrayFactory.Mcp.Hook.Tests;

public sealed class AgentIdHookTests
{
    private const string MainChatInput = """
        {"session_id":"s","hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__show_task","tool_input":{"taskId":7,"note":"é \"q\"","nested":{"a":[1,2.50,null]}},"tool_use_id":"t"}
        """;

    [Fact]
    public void BuildReply_MainChatInput_SetsAgentIdToMainAndAllows()
    {
        Assert.True(AgentIdHook.TryBuildReply(MainChatInput, out string? reply, out string? error));
        Assert.Null(error);

        JsonElement output = JsonDocument.Parse(reply).RootElement;
        Assert.Equal(["hookSpecificOutput"], output.EnumerateObject().Select(property => property.Name));
        JsonElement specific = output.GetProperty("hookSpecificOutput");
        Assert.Equal("PreToolUse", specific.GetProperty("hookEventName").GetString());
        Assert.Equal("allow", specific.GetProperty("permissionDecision").GetString());
        Assert.Equal("main", specific.GetProperty("updatedInput").GetProperty("agentId").GetString());
    }

    [Theory]
    [InlineData("""{"hook_event_name":"PreToolUse","agent_id":"a5efec01921e00626","agent_type":"general-purpose","tool_input":{"text":"x"}}""", "a5efec01921e00626")]
    [InlineData("""{"hook_event_name":"PreToolUse","agent_id":"","tool_input":{"text":"x"}}""", "main")]
    [InlineData("""{"hook_event_name":"PreToolUse","agent_id":null,"tool_input":{"text":"x"}}""", "main")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_input":{"text":"x"}}""", "main")]
    public void BuildReply_AgentIdOfTheInput_BecomesTheValueOrMain(string input, string expected)
    {
        Assert.True(AgentIdHook.TryBuildReply(input, out string? reply, out _));

        Assert.Equal(expected, UpdatedInput(reply).GetProperty("agentId").GetString());
    }

    [Fact]
    public void BuildReply_ModelPassedItsOwnAgentId_ItIsOverwritten()
    {
        const string input = """{"hook_event_name":"PreToolUse","tool_input":{"text":"x","agentId":"model-claims-this"}}""";

        Assert.True(AgentIdHook.TryBuildReply(input, out string? reply, out _));

        JsonElement updated = UpdatedInput(reply);
        Assert.Equal("main", updated.GetProperty("agentId").GetString());
        Assert.Equal(["text", "agentId"], updated.EnumerateObject().Select(property => property.Name));
    }

    [Fact]
    public void BuildReply_OtherArguments_AreReturnedUnchanged()
    {
        Assert.True(AgentIdHook.TryBuildReply(MainChatInput, out string? reply, out _));

        JsonObject updated = JsonNode.Parse(UpdatedInput(reply).GetRawText())!.AsObject();
        JsonObject original = JsonNode.Parse(MainChatInput)!["tool_input"]!.AsObject();
        updated.Remove("agentId");
        Assert.True(JsonNode.DeepEquals(original, updated), updated.ToJsonString());
    }

    [Fact]
    public void BuildReply_NoArguments_ReturnsOnlyAgentId()
    {
        Assert.True(AgentIdHook.TryBuildReply("""{"hook_event_name":"PreToolUse","tool_input":{}}""", out string? reply, out _));

        Assert.Equal("""{"agentId":"main"}""", UpdatedInput(reply).GetRawText());
    }

    [Theory]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("[]")]
    [InlineData("null")]
    [InlineData("""{"hook_event_name":"PostToolUse","tool_input":{}}""")]
    [InlineData("""{"tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse"}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_input":"text"}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_input":{},"agent_id":42}""")]
    public void BuildReply_InputIsNotAPreToolUseEventWithArguments_IsRefused(string input)
    {
        Assert.False(AgentIdHook.TryBuildReply(input, out string? reply, out string? error));

        Assert.Null(reply);
        Assert.False(string.IsNullOrWhiteSpace(error));
    }

    private static JsonElement UpdatedInput(string? reply) =>
        JsonDocument.Parse(reply!).RootElement.GetProperty("hookSpecificOutput").GetProperty("updatedInput");
}
