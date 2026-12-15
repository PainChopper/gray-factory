using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace GrayFactory.Mcp.Hook.Tests;

/// <summary>Runs the real hook process: what it writes to standard output and its exit code are the contract with the client.</summary>
public sealed class HookProcessTests
{
    /// <summary>A safety limit, not a pause: a hook that does not end fails the test instead of hanging the run.</summary>
    private static readonly TimeSpan ProcessLimit = TimeSpan.FromMinutes(2);

    [Fact]
    public async Task Run_SubagentInputWithSharedVectorSession_WritesReplyAndExitsWithCode0()
    {
        string input = $$$"""{"hook_event_name":"PreToolUse","agent_id":"a5efec01921e00626","session_id":"{{{AgentIdHookTests.SharedVectorInput}}}","tool_input":{"text":"é"}}""";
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
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("""{"hook_event_name":"PostToolUse","tool_input":{}}""")]
    [InlineData("""{"hook_event_name":"PreToolUse","session_id":42,"tool_input":{}}""")]
    public async Task Run_UnusableInput_WritesAMessageToStderrAndNothingToStdoutAndExitsWithCode1(string input)
    {
        HookRun run = await RunAsync(input);

        Assert.Equal(1, run.ExitCode);
        Assert.Equal(string.Empty, run.Output);
        Assert.NotEqual(string.Empty, run.Error);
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
        startInfo.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "GrayFactory.Mcp.Hook.dll"));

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
