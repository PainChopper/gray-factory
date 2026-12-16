using System.Text.Json;
using GrayFactory.Tracking;
using ModelContextProtocol.Protocol;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class RoleCheckTests : IDisposable
{
    private const string SubagentId = "a5efec01921e00626";

    private readonly TemporaryDatabase _database = new();
    private readonly TemporaryRuntimeRoot _runtime = new();

    public void Dispose()
    {
        _database.Dispose();
        _runtime.Dispose();
    }

    /// <summary>Every changing tool with arguments that would succeed for the main chat: the task and the ticket exist.</summary>
    public static TheoryData<string, string?> ChangingCallsByCaller => new()
    {
        { "get_or_create_task", SubagentId },
        { "get_or_create_task", null },
        { "change_task_state", SubagentId },
        { "change_task_state", null },
        { "rename_task", SubagentId },
        { "rename_task", null },
        { "get_or_create_ticket", SubagentId },
        { "get_or_create_ticket", null },
        { "commit_ticket", SubagentId },
        { "commit_ticket", null },
        { "change_ticket_state", SubagentId },
        { "change_ticket_state", null },
    };

    [Theory]
    [MemberData(nameof(ChangingCallsByCaller))]
    public async Task ChangingTool_SubagentOrCallWithoutAgentId_IsRefusedWithLeadRequiredAndNothingIsWritten(string tool, string? agentId)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, "session-a", runtimeRoot: _runtime.DirectoryPath);
        (int taskId, string ticketId) = await PrepareAsync(harness);
        int journalBefore = _database.ReadJournalSessionIds().Count;
        harness.AgentId = agentId;

        CallToolResult result = await harness.CallRawAsync(tool, ArgumentsOf(tool, taskId, ticketId));

        Assert.NotEqual(true, result.IsError);
        var answer = result.StructuredContent!.Value;
        Assert.Equal(ServerRejectionCodes.LeadRequired, answer.GetProperty("rejectionCode").GetString());
        Assert.Equal(JsonValueKind.Null, answer.GetProperty("record").ValueKind);
        string explanation = answer.GetProperty("rejection").GetString()!;
        Assert.Contains(agentId is null ? "not marked by the Gray Factory hook" : "Only the main chat", explanation, StringComparison.Ordinal);
        Assert.Equal(journalBefore, _database.ReadJournalSessionIds().Count);

        harness.AgentId = "main";
        Assert.Equal(("NEW", "Task"), ReadTask(await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", taskId))));
        Assert.Equal("NEW", (await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", ticketId))).Record!.State);
        Assert.Single((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);
        Assert.Single((await harness.CallAsync<ListResponse<TicketView>>("list_tickets")).Items);
    }

    [Theory]
    [InlineData(SubagentId)]
    [InlineData(null)]
    public async Task ReadingTools_SubagentOrCallWithoutAgentId_WorkAsForTheMainChat(string? agentId)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, "session-a", runtimeRoot: _runtime.DirectoryPath);
        (int taskId, string ticketId) = await PrepareAsync(harness);
        harness.AgentId = agentId;

        Assert.Equal(taskId, (await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", taskId))).Record!.Id);
        Assert.Single((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);
        Assert.Equal(ticketId, (await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", ticketId))).Record!.TicketId);
        Assert.Single((await harness.CallAsync<ListResponse<TicketView>>("list_tickets")).Items);
        Assert.Single((await harness.CallAsync<ListResponse<TicketView>>("search_tickets", ("fragment", "ticket"))).Items);
        Assert.Single((await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", taskId))).Items);
        Assert.Equal(agentId, (await harness.ProbeAsync()).AgentId);
    }

    /// <summary>The caller is checked before the arguments: a subagent that also forgot an argument is told it is not the main chat.</summary>
    [Fact]
    public async Task ChangingTool_SubagentWithoutRequiredArgument_GetsLeadRequiredNotTheMissingArgument()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath, "session-a", runtimeRoot: _runtime.DirectoryPath);
        harness.AgentId = SubagentId;

        CallToolResult result = await harness.CallRawAsync("get_or_create_ticket", ("role", "CODER"), ("name", "t"));

        Assert.Equal(ServerRejectionCodes.LeadRequired, result.StructuredContent!.Value.GetProperty("rejectionCode").GetString());
    }

    /// <summary>Anything but a non-empty string means the hook did not run.</summary>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(42)]
    [InlineData(true)]
    public async Task ChangingTool_AgentIdIsNotANonEmptyString_IsTreatedAsUnknown(object? value)
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        harness.AgentId = null;

        CallToolResult result = await harness.CallRawAsync("get_or_create_task", ("title", "Task"), ("agentId", value));

        Assert.Equal(ServerRejectionCodes.LeadRequired, result.StructuredContent!.Value.GetProperty("rejectionCode").GetString());
        Assert.Contains("not marked by the Gray Factory hook", result.StructuredContent!.Value.GetProperty("rejection").GetString(), StringComparison.Ordinal);
    }

    private static (string State, string Title) ReadTask(ToolResponse<TaskView> response) => (response.Record!.State, response.Record.Title);

    private async Task<(int TaskId, string TicketId)> PrepareAsync(ServerHarness harness)
    {
        harness.AgentId = "main";
        TaskView task = (await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task"))).Record!;
        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "ticket"), ("taskId", task.Id));
        _runtime.WriteFile(issued.TicketPath!, "# ticket");
        return (task.Id, issued.Record!.TicketId);
    }

    private static (string Name, object? Value)[] ArgumentsOf(string tool, int taskId, string ticketId) => tool switch
    {
        "get_or_create_task" => [("title", "Another task")],
        "change_task_state" => [("taskId", taskId), ("newState", "IN_PROGRESS")],
        "rename_task" => [("taskId", taskId), ("title", "Renamed task")],
        "get_or_create_ticket" => [("role", "TESTER"), ("name", "another-ticket"), ("taskId", taskId)],
        "commit_ticket" => [("ticket", ticketId)],
        "change_ticket_state" => [("ticket", ticketId), ("newState", "CANCELLED")],
        _ => throw new ArgumentOutOfRangeException(nameof(tool), tool, null),
    };
}
