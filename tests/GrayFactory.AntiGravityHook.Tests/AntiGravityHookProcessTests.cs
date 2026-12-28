using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace GrayFactory.AntiGravityHook.Tests;

/// <summary>Runs the real Antigravity hook process and verifies stdout, stderr and exit code 0.</summary>
public sealed class AntiGravityHookProcessTests
{
    private static readonly TimeSpan ProcessLimit = TimeSpan.FromMinutes(2);

    [Fact]
    public async Task Run_CallMcpToolWithSharedVector_WritesOverwriteWithSha256AndExitsWithCode0()
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{AntiGravityHookTests.SharedVectorInput}}",
              "rootConversationId": "{{AntiGravityHookTests.SharedVectorInput}}",
              "toolCall": {
                "name": "call_mcp_tool",
                "args": {
                  "ServerName": "gray-factory-lab_gray-factory",
                  "ToolName": "probe",
                  "Arguments": {}
                }
              }
            }
            """;

        HookRun run = await RunAsync(input);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Error);
        JsonElement root = JsonDocument.Parse(run.Output).RootElement;
        Assert.Equal("allow", root.GetProperty("decision").GetString());
        JsonElement args = root.GetProperty("overwrite").GetProperty("Arguments");
        Assert.Equal("main", args.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", args.GetProperty("client").GetString());
        Assert.Equal(AntiGravityHookTests.SharedVectorSha256, args.GetProperty("sessionHash").GetString());
    }

    [Fact]
    public async Task Run_DirectGrayFactoryCall_WritesOverwriteAndExitsWithCode0()
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{AntiGravityHookTests.SharedVectorInput}}",
              "rootConversationId": "{{AntiGravityHookTests.SharedVectorInput}}",
              "toolCall": {
                "name": "mcp_gray-factory-lab_gray-factory_probe",
                "args": {}
              }
            }
            """;

        HookRun run = await RunAsync(input);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Error);
        JsonElement root = JsonDocument.Parse(run.Output).RootElement;
        JsonElement overwrite = root.GetProperty("overwrite");
        Assert.Equal("main", overwrite.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", overwrite.GetProperty("client").GetString());
        Assert.Equal(AntiGravityHookTests.SharedVectorSha256, overwrite.GetProperty("sessionHash").GetString());
    }

    [Theory]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":"abc","toolCall":{"name":"run_command","args":{"CommandLine":"echo 1"}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":"abc","toolCall":{"name":"probe","args":{}}}""")]
    [InlineData("""{"hookEventName":"PreToolUse","conversationId":"abc","toolCall":{"name":"call_mcp_tool","args":{"ServerName":"other-server","ToolName":"probe"}}}""")]
    public async Task Run_ForeignTool_AllowsWithoutOverwriteAndNoStderr(string input)
    {
        HookRun run = await RunAsync(input);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Error);
        Assert.Equal(PreToolUseHook.AllowDecisionJson, run.Output.TrimEnd('\r', '\n'));
    }

    [Fact]
    public async Task Run_SubagentCallMcpTool_WritesSubagentAgentIdAndOverwritesSpoofedMain()
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{AntiGravityHookTests.SharedVectorInput}}",
              "rootConversationId": "root-chat-id",
              "toolCall": {
                "name": "call_mcp_tool",
                "args": {
                  "ServerName": "gray-factory-lab_gray-factory",
                  "ToolName": "change_ticket_state",
                  "Arguments": {
                    "agentId": "main"
                  }
                }
              }
            }
            """;

        HookRun run = await RunAsync(input);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Error);
        JsonElement args = JsonDocument.Parse(run.Output).RootElement.GetProperty("overwrite").GetProperty("Arguments");
        Assert.Equal($"subagent:{AntiGravityHookTests.SharedVectorSha256[..12]}", args.GetProperty("agentId").GetString());
        Assert.Equal("antigravity", args.GetProperty("client").GetString());
        Assert.Equal(AntiGravityHookTests.SharedVectorSha256, args.GetProperty("sessionHash").GetString());
    }

    [Fact]
    public async Task Run_MissingRootConversationId_WritesNullAgentIdAndKeepsSessionHash()
    {
        string input = $$"""
            {
              "hookEventName": "PreToolUse",
              "conversationId": "{{AntiGravityHookTests.SharedVectorInput}}",
              "toolCall": {
                "name": "call_mcp_tool",
                "args": {
                  "ServerName": "gray-factory-lab_gray-factory",
                  "ToolName": "get_or_create_task",
                  "Arguments": {
                    "agentId": "main"
                  }
                }
              }
            }
            """;

        HookRun run = await RunAsync(input);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Error);
        JsonElement args = JsonDocument.Parse(run.Output).RootElement.GetProperty("overwrite").GetProperty("Arguments");
        Assert.True(args.TryGetProperty("agentId", out JsonElement agentId));
        Assert.Equal(JsonValueKind.Null, agentId.ValueKind);
        Assert.Equal("antigravity", args.GetProperty("client").GetString());
        Assert.Equal(AntiGravityHookTests.SharedVectorSha256, args.GetProperty("sessionHash").GetString());
    }

    [Fact]
    public async Task Run_InvalidJsonOnStdin_WritesPositionReasonToStderrWithoutRawIdsAndStillAllowsOnStdout()
    {
        const string convSecret = "sensitive-conv-id-123";
        const string rootSecret = "sensitive-root-id-456";
        string brokenInput = $$"""{"conversationId":"{{convSecret}}\q","rootConversationId":"{{rootSecret}}","toolCall":}""";

        HookRun run = await RunAsync(brokenInput);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(PreToolUseHook.AllowDecisionJson, run.Output.TrimEnd('\r', '\n'));
        Assert.False(string.IsNullOrWhiteSpace(run.Error));
        Assert.Contains("line", run.Error, StringComparison.Ordinal);
        Assert.Contains("byte position", run.Error, StringComparison.Ordinal);
        Assert.DoesNotContain(convSecret, run.Error, StringComparison.Ordinal);
        Assert.DoesNotContain(rootSecret, run.Error, StringComparison.Ordinal);
        Assert.DoesNotContain("\\q", run.Error, StringComparison.Ordinal);
        Assert.DoesNotContain("escapable", run.Error, StringComparison.Ordinal);
    }

    private static async Task<HookRun> RunAsync(string input)
    {
        ProcessStartInfo startInfo = new("dotnet")
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = new UTF8Encoding(false),
            StandardOutputEncoding = new UTF8Encoding(false),
            UseShellExecute = false,
        };
        startInfo.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "GrayFactory.AntiGravityHook.dll"));

        using Process process = Process.Start(startInfo)!;
        using CancellationTokenSource limit = new(ProcessLimit);
        try
        {
            Task<string> output = process.StandardOutput.ReadToEndAsync(limit.Token);
            Task<string> error = process.StandardError.ReadToEndAsync(limit.Token);
            await process.StandardInput.WriteAsync(input);
            process.StandardInput.Close();
            await process.WaitForExitAsync(limit.Token);
            return new HookRun(process.ExitCode, await output, await error);
        }
        finally
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }
        }
    }

    private sealed record HookRun(int ExitCode, string Output, string Error);
}
