using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace GrayFactory.ClaudeCodexHook.Tests;

/// <summary>Runs the real hook process: what it writes to standard output and its exit code are the contract with the client.</summary>
public sealed class HookProcessTests
{
    /// <summary>A safety limit, not a pause: a hook that does not end fails the test instead of hanging the run.</summary>
    private static readonly TimeSpan ProcessLimit = TimeSpan.FromMinutes(2);

    [Fact]
    public async Task Run_SubagentInputWithSharedVectorSession_WritesReplyAndExitsWithCode0()
    {
        string input = $$$"""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","agent_id":"a5efec01921e00626","session_id":"{{{AgentIdHookTests.SharedVectorInput}}}","tool_input":{"text":"é"}}""";
        HookRun run = await RunAsync(input);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Error);
        JsonElement specific = JsonDocument.Parse(run.Output).RootElement.GetProperty("hookSpecificOutput");
        Assert.Equal("allow", specific.GetProperty("permissionDecision").GetString());
        JsonElement updated = specific.GetProperty("updatedInput");
        Assert.Equal("é", updated.GetProperty("text").GetString());
        Assert.Equal("a5efec01921e00626", updated.GetProperty("agentId").GetString());
        Assert.Equal("claude-code", updated.GetProperty("client").GetString());
        Assert.Equal(AgentIdHookTests.SharedVectorSha256, updated.GetProperty("sessionHash").GetString());
    }

    [Theory]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","session_id":"gray-factory-session-тест-é-01","tool_input":{"a":1}}""", "main")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","agent_id":"sub1","session_id":"gray-factory-session-тест-é-01","tool_input":{"a":1}}""", "sub1")]
    public async Task Run_ClientArgument_SetsThatClientAndKeepsAgentIdAndSessionHash(string input, string expectedAgentId)
    {
        HookRun run = await RunAsync(input, "--client", "codex");

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Error);
        JsonElement updated = JsonDocument.Parse(run.Output).RootElement.GetProperty("hookSpecificOutput").GetProperty("updatedInput");
        Assert.Equal("codex", updated.GetProperty("client").GetString());
        Assert.Equal(expectedAgentId, updated.GetProperty("agentId").GetString());
        Assert.Equal(AgentIdHookTests.SharedVectorSha256, updated.GetProperty("sessionHash").GetString());
        Assert.Equal(1, updated.GetProperty("a").GetInt32());
    }

    [Fact]
    public async Task Run_NoArguments_SetsClaudeCodeClient()
    {
        HookRun run = await RunAsync("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{}}""");

        Assert.Equal(0, run.ExitCode);
        JsonElement updated = JsonDocument.Parse(run.Output).RootElement.GetProperty("hookSpecificOutput").GetProperty("updatedInput");
        Assert.Equal("claude-code", updated.GetProperty("client").GetString());
    }

    [Theory]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"x"}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__other__show_task","tool_input":{}}""")]
    public async Task Run_CallOfAnotherTool_WritesNothingAndExitsWithCode0(string input)
    {
        HookRun run = await RunAsync(input);

        Assert.Equal(0, run.ExitCode);
        Assert.Equal(string.Empty, run.Output);
        Assert.Equal(string.Empty, run.Error);
    }

    [Theory]
    [InlineData("--client")]
    [InlineData("--client", "")]
    [InlineData("--other")]
    [InlineData("--client", "codex", "extra")]
    [InlineData("codex")]
    public async Task Run_InvalidArguments_WritesAMessageToStderrAndNothingToStdoutAndExitsWithCode1(params string[] arguments)
    {
        // More than a pipe holds, so the hook always exits while the test is still writing.
        string input = new string(' ', 1 << 20) + """{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","tool_input":{}}""";

        HookRun run = await RunAsync(input, arguments);

        Assert.Equal(1, run.ExitCode);
        Assert.Equal(string.Empty, run.Output);
        Assert.NotEqual(string.Empty, run.Error);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("""{"hook_event_name":"PostToolUse","tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","tool_name":"mcp__gray-factory__probe","session_id":42,"tool_input":{}}""")]
    public async Task Run_UnusableInput_WritesAMessageToStderrAndNothingToStdoutAndExitsWithCode1(string input)
    {
        HookRun run = await RunAsync(input);

        Assert.Equal(1, run.ExitCode);
        Assert.Equal(string.Empty, run.Output);
        Assert.NotEqual(string.Empty, run.Error);
    }

    private static async Task<HookRun> RunAsync(string input, params string[] arguments)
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
        startInfo.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "GrayFactory.ClaudeCodexHook.dll"));
        foreach (string argument in arguments)
        {
            startInfo.ArgumentList.Add(argument);
        }

        using Process process = Process.Start(startInfo)!;
        using CancellationTokenSource limit = new(ProcessLimit);
        try
        {
            Task<string> output = process.StandardOutput.ReadToEndAsync(limit.Token);
            Task<string> error = process.StandardError.ReadToEndAsync(limit.Token);
            try
            {
                await process.StandardInput.WriteAsync(input);
                process.StandardInput.Close();
            }
            catch (IOException)
            {
                // The hook may exit without reading, as it does for wrong arguments, and close the pipe first.
                // Its exit code and output, asserted by the test, say whether that was right.
            }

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
