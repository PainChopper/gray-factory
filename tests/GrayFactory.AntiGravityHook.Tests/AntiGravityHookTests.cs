using System.Text.Json;
using GrayFactory.AntiGravityHook;

namespace GrayFactory.AntiGravityHook.Tests;

public sealed class AntiGravityHookTests
{
    public const string SharedVectorInput = "gray-factory-session-тест-é-01";
    public const string SharedVectorSha256 = "96a1c9ab5c1647ce6d0fc64d3fda88c13c473358665fbfdc9c41240d924b358f";

    [Theory]
    [InlineData("gray-factory", "probe")]
    [InlineData("gray-factory-lab_gray-factory", "show_ticket")]
    [InlineData("gray-factory-lab_gray-factory", "get_or_create_ticket")]
    [InlineData("workspace-gray-factory", "change_task_state")]
    public void BuildReply_CallMcpToolForGrayFactory_InjectsMainClientAndSha256IntoOverwriteArguments(
        string serverName,
        string toolName)
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{SharedVectorInput}}",
              "toolCall": {
                "name": "call_mcp_tool",
                "args": {
                  "ServerName": "{{serverName}}",
                  "ToolName": "{{toolName}}",
                  "Arguments": {
                    "taskId": 7,
                    "note": "é"
                  }
                }
              }
            }
            """;

        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        JsonElement root = JsonDocument.Parse(reply).RootElement;
        Assert.Equal("allow", root.GetProperty("decision").GetString());
        JsonElement args = root.GetProperty("overwrite").GetProperty("Arguments");
        Assert.Equal(7, args.GetProperty("taskId").GetInt32());
        Assert.Equal("é", args.GetProperty("note").GetString());
        Assert.Equal("main", args.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", args.GetProperty("client").GetString());
        Assert.Equal(SharedVectorSha256, args.GetProperty("sessionHash").GetString());
    }

    [Fact]
    public void BuildReply_CallMcpToolWithoutArgumentsObject_CreatesArgumentsWithHookFields()
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{SharedVectorInput}}",
              "toolCall": {
                "name": "call_mcp_tool",
                "args": {
                  "ServerName": "gray-factory",
                  "ToolName": "probe"
                }
              }
            }
            """;

        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        JsonElement args = JsonDocument.Parse(reply).RootElement.GetProperty("overwrite").GetProperty("Arguments");
        Assert.Equal("main", args.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", args.GetProperty("client").GetString());
        Assert.Equal(SharedVectorSha256, args.GetProperty("sessionHash").GetString());
    }

    [Theory]
    [InlineData("mcp_gray-factory-lab_gray-factory_probe")]
    [InlineData("mcp_gray-factory_show_ticket")]
    [InlineData("gray-factory_list_tasks")]
    [InlineData("gray-factory_get_or_create_task")]
    [InlineData("gray-factory_change_ticket_state")]
    public void BuildReply_DirectToolCallWithGrayFactoryMarker_InjectsOverwriteFields(string directToolName)
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{SharedVectorInput}}",
              "toolCall": {
                "name": "{{directToolName}}",
                "args": {
                  "ticket": "T0049"
                }
              }
            }
            """;

        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        JsonElement root = JsonDocument.Parse(reply).RootElement;
        Assert.Equal("allow", root.GetProperty("decision").GetString());
        JsonElement overwrite = root.GetProperty("overwrite");
        Assert.Equal("main", overwrite.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", overwrite.GetProperty("client").GetString());
        Assert.Equal(SharedVectorSha256, overwrite.GetProperty("sessionHash").GetString());
        Assert.Equal(["agentId", "client", "sessionHash"], overwrite.EnumerateObject().Select(property => property.Name));
    }

    [Theory]
    [InlineData("other-server", "probe")]
    [InlineData("not-gray-factory-other", "probe")]
    [InlineData("gray-factory-other", "probe")]
    [InlineData("gray-factory", "unknown_tool")]
    [InlineData("", "probe")]
    public void BuildReply_CallMcpToolForForeignServerOrUnknownTool_ReturnsAllowWithoutOverwrite(
        string serverName,
        string toolName)
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{SharedVectorInput}}",
              "toolCall": {
                "name": "call_mcp_tool",
                "args": {
                  "ServerName": "{{serverName}}",
                  "ToolName": "{{toolName}}",
                  "Arguments": { "x": 1 }
                }
              }
            }
            """;

        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        Assert.Equal(PreToolUseHook.AllowDecisionJson, reply);
    }

    [Theory]
    [InlineData("probe")]
    [InlineData("list_tasks")]
    [InlineData("show_ticket")]
    [InlineData("run_command")]
    [InlineData("mcp_other-server_probe")]
    [InlineData("mcp_not-gray-factory-other_probe")]
    [InlineData("mcp_gray-factory_unknown_tool")]
    [InlineData("mcp_gray-factory_probe_extra")]
    public void BuildReply_ForeignOrBareDirectToolName_ReturnsAllowWithoutOverwrite(string toolName)
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{SharedVectorInput}}",
              "toolCall": {
                "name": "{{toolName}}",
                "args": {}
              }
            }
            """;

        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        Assert.Equal(PreToolUseHook.AllowDecisionJson, reply);
    }

    [Theory]
    [InlineData("""{"hookEventName":"PreToolUse","toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":null,"toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":"","toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":42,"toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":true,"toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":{},"toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":[],"toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}""")]
    public void BuildReply_MissingEmptyOrNonStringConversationId_SetsSessionHashToNullAndKeepsClient(string input)
    {
        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        JsonElement args = JsonDocument.Parse(reply).RootElement.GetProperty("overwrite").GetProperty("Arguments");
        Assert.Equal("main", args.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", args.GetProperty("client").GetString());
        Assert.True(args.TryGetProperty("sessionHash", out JsonElement sessionHash));
        Assert.Equal(JsonValueKind.Null, sessionHash.ValueKind);
    }

    [Fact]
    public void BuildReply_SpoofedHiddenFieldsInCallMcpToolArguments_AllThreeAreOverwritten()
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{SharedVectorInput}}",
              "toolCall": {
                "name": "call_mcp_tool",
                "args": {
                  "ServerName": "gray-factory",
                  "ToolName": "get_or_create_task",
                  "Arguments": {
                    "title": "Task",
                    "agentId": "subagent",
                    "client": "claude-code",
                    "sessionHash": "0000000000000000000000000000000000000000000000000000000000000000"
                  }
                }
              }
            }
            """;

        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        JsonElement args = JsonDocument.Parse(reply).RootElement.GetProperty("overwrite").GetProperty("Arguments");
        Assert.Equal("Task", args.GetProperty("title").GetString());
        Assert.Equal("main", args.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", args.GetProperty("client").GetString());
        Assert.Equal(SharedVectorSha256, args.GetProperty("sessionHash").GetString());
    }

    [Theory]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("[]")]
    [InlineData("null")]
    [InlineData("42")]
    public void BuildReply_InvalidOrNonObjectJson_ReturnsAllowAndReportsError(string input)
    {
        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Equal(PreToolUseHook.AllowDecisionJson, reply);
        Assert.False(string.IsNullOrWhiteSpace(error));
    }

    [Fact]
    public void BuildReply_MalformedJsonWithConversationId_DoesNotLeakRawConversationIdInError()
    {
        const string secret = "raw-secret-conversation-id-xyz";
        string malformed = $$"""{"conversationId":"{{secret}}","toolCall":broken}""";

        string reply = PreToolUseHook.BuildReply(malformed, out string? error);

        Assert.Equal(PreToolUseHook.AllowDecisionJson, reply);
        Assert.False(string.IsNullOrWhiteSpace(error));
        Assert.DoesNotContain(secret, error, StringComparison.Ordinal);
    }

    [Fact]
    public void BuildReply_NonPreToolUseEvent_ReturnsAllowWithoutOverwrite()
    {
        const string input = """
            {"hookEventName":"PostToolUse","conversationId":"abc","toolCall":{"name":"call_mcp_tool","args":{"ServerName":"gray-factory","ToolName":"probe"}}}
            """;

        string reply = PreToolUseHook.BuildReply(input, out string? error);

        Assert.Null(error);
        Assert.Equal(PreToolUseHook.AllowDecisionJson, reply);
    }
}
