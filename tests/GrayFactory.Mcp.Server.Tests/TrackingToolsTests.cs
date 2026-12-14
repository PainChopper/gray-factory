using System.Security.Cryptography;
using System.Text;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class TrackingToolsTests : IDisposable
{
    private const string SessionId = "claude-session-1";

    private readonly TemporaryDatabase _database = new();
    private readonly TemporaryRuntimeRoot _runtime = new();
    private readonly ManualTimeProvider _time = new(new DateTimeOffset(2026, 12, 14, 6, 0, 0, TimeSpan.Zero));

    public void Dispose()
    {
        _database.Dispose();
        _runtime.Dispose();
    }

    [Fact]
    public async Task Scenario_BindClaimIssueCommitCloseAndFinish_EveryReadReturnsWhatWasWritten()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");

        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Core in server"), ("externalId", "GF-7")));
        Assert.Equal(("Core in server", "GF-7", "NEW", null, 1), (task.Title, task.ExternalId, task.State, task.LeadName, task.Version));

        task = Record(await harness.CallAsync<ToolResponse<TaskView>>("claim_task", ("taskId", task.Id), ("expectedVersion", task.Version)));
        Assert.Equal(("IN_PROGRESS", "lead-a", 2), (task.State, task.LeadName, task.Version));

        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("title", "Server core"), ("taskId", task.Id));
        TicketView ticket = issued.Record!;
        Assert.Null(issued.RejectionCode);
        Assert.Equal(("CODER", "NEW", null, Sha256Hex(SessionId)), (ticket.Role, ticket.State, ticket.TicketPath, ticket.CreatedInSessionId));
        Assert.Matches("^T[0-9]{4}$", ticket.TicketId);
        Assert.StartsWith($"MAIL/CODER/IN/{ticket.TicketId}_", issued.FileNamePrefix, StringComparison.Ordinal);

        string path = issued.FileNamePrefix + "server-core.md";
        _runtime.WriteFile(path, "# ticket");
        ticket = Record(await harness.CallAsync<ToolResponse<TicketView>>(
            "commit_ticket", ("ticket", ticket.TicketId), ("role", "CODER"), ("expectedVersion", ticket.Version), ("ticketPath", path)));
        Assert.Equal(("IN_PROGRESS", path, 2), (ticket.State, ticket.TicketPath, ticket.Version));

        ticket = Record(await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state",
            ("ticket", ticket.TicketId), ("role", "CODER"), ("expectedVersion", ticket.Version), ("newState", "DONE"), ("outcome", "all green")));
        Assert.Equal(("DONE", "all green", 3), (ticket.State, ticket.Outcome, ticket.Version));

        task = Record(await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("expectedVersion", task.Version), ("newState", "IN_REVIEW")));
        task = Record(await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("expectedVersion", task.Version), ("newState", "DONE")));
        Assert.Equal(("DONE", 4), (task.State, task.Version));

        Assert.Equal(ticket, Record(await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", ticket.TicketId))));
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("role", "CODER"), ("state", "DONE"))).Items);
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("search_tickets", ("fragment", "SERVER"))).Items);
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", task.Id))).Items);
        Assert.Equal(task, Record(await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", task.Id))));
        Assert.Equal([task], (await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "DONE"))).Items);
        Assert.Empty((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);

        Assert.DoesNotContain(harness.ReplyTexts, text => text.Contains(SessionId, StringComparison.Ordinal));
    }

    [Fact]
    public async Task ReadTools_Rejections_AreOrdinaryAnswersWithCodeAndExplanation()
    {
        await using var harness = await StartAsync();

        var missingTicket = await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", "T0099"));
        var badNumber = await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", "49"));
        var missingTask = await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", 99));
        var badRole = await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("role", "coder"), ("state", "DONE"));
        var badState = await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "FINISHED"));
        var blankFragment = await harness.CallAsync<ListResponse<TicketView>>("search_tickets", ("fragment", " "));

        Assert.Equal((RejectionCodes.NotFound, null), (missingTicket.RejectionCode, missingTicket.Record));
        Assert.NotNull(missingTicket.Rejection);
        Assert.Equal(RejectionCodes.InvalidArgument, badNumber.RejectionCode);
        Assert.Equal((RejectionCodes.NotFound, null), (missingTask.RejectionCode, missingTask.Record));
        Assert.Equal(RejectionCodes.InvalidArgument, badRole.RejectionCode);
        Assert.Contains("ANALYST, CODER, TESTER, REVIEWER", badRole.Rejection, StringComparison.Ordinal);
        Assert.Equal(RejectionCodes.InvalidArgument, badState.RejectionCode);
        Assert.Contains("IN_PROGRESS", badState.Rejection, StringComparison.Ordinal);
        Assert.Equal(RejectionCodes.InvalidArgument, blankFragment.RejectionCode);
        Assert.All([badRole.Items.Count, badState.Items.Count, blankFragment.Items.Count], count => Assert.Equal(0, count));
    }

    [Fact]
    public async Task TaskTools_Rejections_CarryCodeExplanationAndCurrentRecord()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task"), ("externalId", "GF-1")));

        var mismatch = await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task"), ("externalId", "GF-2"));
        var stale = await harness.CallAsync<ToolResponse<TaskView>>("claim_task", ("taskId", task.Id), ("expectedVersion", 5));
        var badState = await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("expectedVersion", task.Version), ("newState", "FINISHED"));

        Assert.Equal(RejectionCodes.ExternalIdMismatch, mismatch.RejectionCode);
        Assert.Equal(task, mismatch.Record);
        Assert.Equal(RejectionCodes.VersionConflict, stale.RejectionCode);
        Assert.NotNull(stale.Rejection);
        Assert.Equal(task, stale.Record);
        Assert.Equal(RejectionCodes.InvalidArgument, badState.RejectionCode);
        Assert.Contains("CANCELLED", badState.Rejection, StringComparison.Ordinal);
    }

    [Fact]
    public async Task TicketTools_Rejections_CarryCodeExplanationAndCurrentRecord()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");
        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "CODER"), ("title", "Ticket"));
        TicketView ticket = issued.Record!;

        var otherRole = await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "TESTER"), ("title", "Ticket"));
        var withoutFile = await harness.CallAsync<ToolResponse<TicketView>>(
            "commit_ticket",
            ("ticket", ticket.TicketId), ("role", "CODER"), ("expectedVersion", 1), ("ticketPath", issued.FileNamePrefix + "missing.md"));
        var stale = await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state",
            ("ticket", ticket.TicketId), ("role", "CODER"), ("expectedVersion", 7), ("newState", "CANCELLED"));
        var badNumber = await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", "T49"), ("role", "CODER"), ("expectedVersion", 1), ("newState", "CANCELLED"));

        Assert.Equal(RejectionCodes.RoleMismatch, otherRole.RejectionCode);
        Assert.Equal(ticket, otherRole.Record);
        Assert.Equal(issued.FileNamePrefix, otherRole.FileNamePrefix);
        Assert.Equal(RejectionCodes.InvalidArgument, withoutFile.RejectionCode);
        Assert.Contains("does not exist", withoutFile.Rejection, StringComparison.Ordinal);
        Assert.Equal(ticket, withoutFile.Record);
        Assert.Equal(RejectionCodes.VersionConflict, stale.RejectionCode);
        Assert.Equal(ticket, stale.Record);
        Assert.Equal(RejectionCodes.InvalidArgument, badNumber.RejectionCode);
        Assert.Null(badNumber.Record);
    }

    [Theory]
    [InlineData(null, "bind_lead")]
    [InlineData(SessionId, "bind_lead")]
    public async Task LeadTools_ChatWithoutBinding_FailWithCallErrorAndStoreNothing(string? sessionId, string expectedHint)
    {
        await using var harness = await StartAsync(sessionId);
        (string Tool, (string, object?)[] Arguments)[] calls =
        [
            ("get_or_create_task", [("title", "Task")]),
            ("claim_task", [("taskId", 1), ("expectedVersion", 1)]),
            ("change_task_state", [("taskId", 1), ("expectedVersion", 1), ("newState", "CANCELLED")]),
            ("get_or_create_ticket", [("role", "CODER"), ("title", "Ticket")]),
            ("commit_ticket", [("ticket", "T0001"), ("role", "CODER"), ("expectedVersion", 1), ("ticketPath", "MAIL/CODER/IN/x.md")]),
            ("change_ticket_state", [("ticket", "T0001"), ("role", "CODER"), ("expectedVersion", 1), ("newState", "CANCELLED")]),
        ];

        foreach ((string tool, (string, object?)[] arguments) in calls)
        {
            string error = await harness.CallErrorAsync(tool, arguments);
            Assert.Contains(expectedHint, error, StringComparison.Ordinal);
        }

        Assert.Empty((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);
        Assert.Empty((await harness.CallAsync<ListResponse<TicketView>>("search_tickets", ("fragment", "Ticket"))).Items);
        Assert.DoesNotContain(harness.ReplyTexts, text => text.Contains(SessionId, StringComparison.Ordinal));
    }

    [Fact]
    public async Task LeadTool_DatabaseFailure_IsToolErrorAndNothingIsStored()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");
        _database.DropJournal();

        string error = await harness.CallErrorAsync("get_or_create_task", ("title", "Task"));

        Assert.Contains("tracking database", error, StringComparison.Ordinal);
        Assert.Empty((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);
    }

    public static TheoryData<string, string, string> NullArguments => new()
    {
        { "show_ticket", "ticket", "T0049" },
        { "list_tickets", "role", "ANALYST, CODER, TESTER, REVIEWER" },
        { "list_tickets", "state", "NEW, IN_PROGRESS, DONE, REJECTED, CANCELLED" },
        { "list_tasks", "state", "NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE, CANCELLED" },
        { "get_or_create_ticket", "role", "ANALYST, CODER, TESTER, REVIEWER" },
        { "change_task_state", "newState", "NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE, CANCELLED" },
        { "commit_ticket", "ticket", "T0049" },
        { "commit_ticket", "role", "ANALYST, CODER, TESTER, REVIEWER" },
        { "change_ticket_state", "ticket", "T0049" },
        { "change_ticket_state", "role", "ANALYST, CODER, TESTER, REVIEWER" },
        { "change_ticket_state", "newState", "NEW, IN_PROGRESS, DONE, REJECTED, CANCELLED" },
    };

    [Theory]
    [MemberData(nameof(NullArguments))]
    public async Task Tools_NullInAStringArgument_RejectedWithInvalidArgumentAndAllowedValues(string tool, string argument, string allowed)
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");
        Dictionary<string, object?> valid = new()
        {
            ["ticket"] = "T0001",
            ["role"] = "CODER",
            ["state"] = "DONE",
            ["newState"] = "CANCELLED",
            ["taskId"] = 1,
            ["expectedVersion"] = 1,
            ["ticketPath"] = "MAIL/CODER/IN/x.md",
            ["title"] = "Ticket",
        };
        string[] used = tool switch
        {
            "show_ticket" => ["ticket"],
            "list_tickets" => ["role", "state"],
            "list_tasks" => ["state"],
            "get_or_create_ticket" => ["role", "title"],
            "change_task_state" => ["taskId", "expectedVersion", "newState"],
            "commit_ticket" => ["ticket", "role", "expectedVersion", "ticketPath"],
            _ => ["ticket", "role", "expectedVersion", "newState"],
        };
        (string, object?)[] arguments = [.. used.Select(name => (name, name == argument ? null : valid[name]))];

        RejectionOnly answer = await harness.CallAsync<RejectionOnly>(tool, arguments);

        Assert.Equal(RejectionCodes.InvalidArgument, answer.RejectionCode);
        Assert.Contains(allowed, answer.Rejection, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ListTaskTickets_UnknownTask_RejectedWithNotFoundNamingTheTask()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");

        var missing = await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", 5));

        Assert.Empty(missing.Items);
        Assert.Equal(RejectionCodes.NotFound, missing.RejectionCode);
        Assert.Equal("Task 5 does not exist.", missing.Rejection);
    }

    [Fact]
    public async Task ListTaskTickets_TaskWithoutTickets_EmptyListWithoutCode()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task")));

        var answer = await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", task.Id));

        Assert.Empty(answer.Items);
        Assert.Null(answer.RejectionCode);
        Assert.Null(answer.Rejection);
    }

    [Fact]
    public async Task LeadTool_RejectedWithoutBindingThenBound_SameCallSucceeds()
    {
        await using var harness = await StartAsync();

        string error = await harness.CallErrorAsync("get_or_create_task", ("title", "Task"));
        await harness.BindLeadAsync("lead-a");
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task")));

        Assert.Contains("bind_lead", error, StringComparison.Ordinal);
        Assert.Equal("Task", task.Title);
    }

    [Fact]
    public async Task ReadTool_DatabaseFailure_IsToolErrorWithTheDatabaseText()
    {
        await using var harness = await StartAsync();
        _database.DropTickets();

        string error = await harness.CallErrorAsync("show_ticket", ("ticket", "T0001"));

        Assert.Contains("The tracking database failed the call", error, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("bind_lead")]
    [InlineData("probe")]
    public async Task BindingTools_DatabaseFailure_IsToolErrorWithTheDatabaseText(string tool)
    {
        await using var harness = await StartAsync();
        _database.DropLeadBindings();

        string error = tool == "bind_lead"
            ? await harness.CallErrorAsync(tool, ("name", "lead-a"))
            : await harness.CallErrorAsync(tool);

        Assert.Contains("The tracking database failed the call", error, StringComparison.Ordinal);
    }

    private sealed record RejectionOnly(string? RejectionCode, string? Rejection);

    private Task<ServerHarness> StartAsync(string? sessionId = SessionId) =>
        ServerHarness.StartAsync(_database.FilePath, sessionId, _time, _runtime.DirectoryPath);

    private static TRecord Record<TRecord>(ToolResponse<TRecord> response)
        where TRecord : class
    {
        Assert.Null(response.RejectionCode);
        Assert.Null(response.Rejection);
        return Assert.IsType<TRecord>(response.Record);
    }

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
