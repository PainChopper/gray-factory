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

    /// <summary>The same scenario with and without a session hash in the environment of the server.</summary>
    [Theory]
    [InlineData(SessionId)]
    [InlineData(null)]
    public async Task Scenario_TakeIssueCommitCloseAndFinish_EveryReadReturnsWhatWasWritten(string? sessionId)
    {
        await using var harness = await StartAsync(sessionId);
        string? expectedSession = sessionId is null ? null : Sha256Hex(sessionId);

        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Core in server"), ("externalId", "GF-7")));
        Assert.Equal(("Core in server", "GF-7", "NEW", null), (task.Title, task.ExternalId, task.State, task.ClaimedInSessionId));

        task = Record(await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS")));
        Assert.Equal(("IN_PROGRESS", expectedSession), (task.State, task.ClaimedInSessionId));

        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "server-core"), ("taskId", task.Id));
        TicketView ticket = issued.Record!;
        Assert.Null(issued.RejectionCode);
        Assert.Equal(("CODER", "NEW", null), (ticket.Role, ticket.State, ticket.TicketPath));
        Assert.Matches("^T[0-9]{4}$", ticket.TicketId);
        Assert.StartsWith($"MAIL/CODER/IN/{ticket.TicketId}_", issued.TicketPath, StringComparison.Ordinal);
        Assert.EndsWith("_CODER_server-core.md", issued.TicketPath, StringComparison.Ordinal);

        IssuedTicketResponse repeated = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "server-core"), ("taskId", task.Id));
        Assert.Equal(issued, repeated);

        string path = issued.TicketPath!;
        _runtime.WriteFile(path, "# ticket");
        ticket = Record(await harness.CallAsync<ToolResponse<TicketView>>(
            "commit_ticket", ("ticket", ticket.TicketId)));
        Assert.Equal(("IN_PROGRESS", path), (ticket.State, ticket.TicketPath));

        ticket = Record(await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", ticket.TicketId), ("newState", "DONE"), ("outcome", "all green")));
        Assert.Equal(("DONE", "all green"), (ticket.State, ticket.Outcome));

        ToolResponse<TicketView> closedAgain = await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", ticket.TicketId), ("newState", "DONE"));
        Assert.Equal(RejectionCodes.InvalidTransition, closedAgain.RejectionCode);
        Assert.Equal(ticket, closedAgain.Record);

        task = Record(await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("newState", "IN_REVIEW")));
        task = Record(await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("newState", "DONE")));
        Assert.Equal(("DONE", expectedSession), (task.State, task.ClaimedInSessionId));

        Assert.Equal(ticket, Record(await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", ticket.TicketId))));
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("role", "CODER"), ("state", "DONE"))).Items);
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("search_tickets", ("fragment", "SERVER"))).Items);
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", task.Id))).Items);
        Assert.Equal(task, Record(await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", task.Id))));
        Assert.Equal([task], (await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "DONE"))).Items);
        Assert.Empty((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);

        Assert.Equal(Enumerable.Repeat(expectedSession, 7), _database.ReadJournalSessionIds());
        if (sessionId is not null)
        {
            Assert.DoesNotContain(harness.ReplyTexts, text => text.Contains(sessionId, StringComparison.Ordinal));
        }
    }

    [Fact]
    public async Task ListTickets_WithoutArguments_ReturnsUnclosedTicketsOfAllRolesAndFiltersAsBefore()
    {
        await using var harness = await StartAsync();
        TicketView coderNew = (await IssueAsync(harness, "CODER", "coder-new")).Record!;
        TicketView testerStarted = await PublishAsync(harness, await IssueAsync(harness, "TESTER", "tester-started"));
        TicketView coderDone = await DoneAsync(harness, await PublishAsync(harness, await IssueAsync(harness, "CODER", "coder-done")));

        var unclosed = await harness.CallAsync<ListResponse<TicketView>>("list_tickets");
        var byRole = await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("role", "CODER"));
        var byState = await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("state", "DONE"));
        var byBoth = await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("role", "TESTER"), ("state", "IN_PROGRESS"));

        Assert.Equal([coderNew, testerStarted], unclosed.Items);
        Assert.Equal([coderNew], byRole.Items);
        Assert.Equal([coderDone], byState.Items);
        Assert.Equal([testerStarted], byBoth.Items);
        Assert.All([unclosed, byRole, byState, byBoth], answer => Assert.Null(answer.RejectionCode));
    }

    [Fact]
    public async Task ReadTools_Rejections_AreOrdinaryAnswersWithCodeAndExplanation()
    {
        await using var harness = await StartAsync();

        var missingTicket = await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", "T0099"));
        var badNumber = await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", "49"));
        var missingTask = await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", 99));
        var badRole = await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("role", "coder"), ("state", "DONE"));
        var badTicketState = await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("state", "FINISHED"));
        var badState = await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "FINISHED"));
        var blankFragment = await harness.CallAsync<ListResponse<TicketView>>("search_tickets", ("fragment", " "));

        Assert.Equal((RejectionCodes.NotFound, null), (missingTicket.RejectionCode, missingTicket.Record));
        Assert.NotNull(missingTicket.Rejection);
        Assert.Equal(RejectionCodes.InvalidArgument, badNumber.RejectionCode);
        Assert.Equal((RejectionCodes.NotFound, null), (missingTask.RejectionCode, missingTask.Record));
        Assert.Equal(RejectionCodes.InvalidArgument, badRole.RejectionCode);
        Assert.Contains("ANALYST, CODER, TESTER, REVIEWER", badRole.Rejection, StringComparison.Ordinal);
        Assert.Equal(RejectionCodes.InvalidArgument, badTicketState.RejectionCode);
        Assert.Contains("NEW, IN_PROGRESS, DONE, REJECTED, CANCELLED", badTicketState.Rejection, StringComparison.Ordinal);
        Assert.Equal(RejectionCodes.InvalidArgument, badState.RejectionCode);
        Assert.Contains("IN_PROGRESS", badState.Rejection, StringComparison.Ordinal);
        Assert.Equal(RejectionCodes.InvalidArgument, blankFragment.RejectionCode);
        Assert.All([badRole.Items.Count, badTicketState.Items.Count, badState.Items.Count, blankFragment.Items.Count], count => Assert.Equal(0, count));
    }

    [Fact]
    public async Task TaskTools_ExistingTitleWithOtherExternalId_ReturnsTheTaskAsItIsAndRejectionsCarryCodeAndCurrentRecord()
    {
        await using var harness = await StartAsync();
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task"), ("externalId", "GF-1")));

        TaskView again = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task"), ("externalId", "GF-2")));
        TaskView sameNumber = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Other task"), ("externalId", "GF-1")));
        var invalidTransition = await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("newState", "DONE"));
        var badState = await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", task.Id), ("newState", "FINISHED"));

        Assert.Equal(task, again);
        Assert.Equal(("GF-1", "GF-1"), (task.ExternalId, sameNumber.ExternalId));
        Assert.NotEqual(task.Id, sameNumber.Id);
        Assert.Equal(RejectionCodes.InvalidTransition, invalidTransition.RejectionCode);
        Assert.Contains("From NEW the task can move to IN_PROGRESS, CANCELLED.", invalidTransition.Rejection, StringComparison.Ordinal);
        Assert.Equal(task, invalidTransition.Record);
        Assert.Equal(RejectionCodes.InvalidArgument, badState.RejectionCode);
        Assert.Contains("CANCELLED", badState.Rejection, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GetOrCreateTask_SameTitleAfterTheTaskWasClosed_CreatesNewTaskThatCanBeTaken()
    {
        await using var harness = await StartAsync();
        TaskView first = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task")));
        Record(await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", first.Id), ("newState", "CANCELLED")));

        TaskView second = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task")));
        TaskView taken = Record(await harness.CallAsync<ToolResponse<TaskView>>(
            "change_task_state", ("taskId", second.Id), ("newState", "IN_PROGRESS")));
        TaskView again = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task")));

        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal(("NEW", "Task"), (second.State, second.Title));
        Assert.Equal("IN_PROGRESS", taken.State);
        Assert.Equal(taken, again);
        Assert.Equal("CANCELLED", Record(await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", first.Id))).State);
    }

    [Fact]
    public async Task TicketTools_Rejections_CarryCodeExplanationAndCurrentRecord()
    {
        await using var harness = await StartAsync();
        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "CODER"), ("name", "ticket"));
        TicketView ticket = issued.Record!;

        var otherRole = await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "TESTER"), ("name", "ticket"));
        var withoutFile = await harness.CallAsync<ToolResponse<TicketView>>(
            "commit_ticket", ("ticket", ticket.TicketId));
        var notPublished = await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", ticket.TicketId), ("newState", "DONE"));
        var unknown = await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", "T0099"), ("newState", "CANCELLED"));
        var badNumber = await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", "T49"), ("newState", "CANCELLED"));

        Assert.Equal(RejectionCodes.RoleMismatch, otherRole.RejectionCode);
        Assert.Equal(ticket, otherRole.Record);
        Assert.Equal(issued.TicketPath, otherRole.TicketPath);
        Assert.Equal(RejectionCodes.InvalidArgument, withoutFile.RejectionCode);
        Assert.Contains($"The file '{issued.TicketPath}' does not exist", withoutFile.Rejection, StringComparison.Ordinal);
        Assert.Equal(ticket, withoutFile.Record);
        Assert.Equal(RejectionCodes.InvalidTransition, notPublished.RejectionCode);
        Assert.Equal(ticket, notPublished.Record);
        Assert.Equal((RejectionCodes.NotFound, null), (unknown.RejectionCode, unknown.Record));
        Assert.Equal(RejectionCodes.InvalidArgument, badNumber.RejectionCode);
        Assert.Null(badNumber.Record);
    }

    [Theory]
    [InlineData("")]
    [InlineData("two words")]
    [InlineData("sub/name")]
    [InlineData("sub\\name")]
    public async Task GetOrCreateTicket_NameEmptyOrNotAllowedInFileName_RejectedWithInvalidArgumentAndNothingStored(string name)
    {
        await using var harness = await StartAsync();

        IssuedTicketResponse answer = await IssueAsync(harness, "CODER", name);

        Assert.Equal(RejectionCodes.InvalidArgument, answer.RejectionCode);
        Assert.NotNull(answer.Rejection);
        Assert.Null(answer.Record);
        Assert.Null(answer.TicketPath);
        Assert.Empty((await harness.CallAsync<ListResponse<TicketView>>("list_tickets")).Items);
        Assert.Empty(_database.ReadJournalSessionIds());
    }

    [Fact]
    public async Task GetOrCreateTicket_SameNameAfterTheTicketWasClosed_CreatesNewTicketWithItsOwnPath()
    {
        await using var harness = await StartAsync();
        IssuedTicketResponse first = await IssueAsync(harness, "CODER", "server-rename");
        TicketView done = await DoneAsync(harness, await PublishAsync(harness, first));

        IssuedTicketResponse second = await IssueAsync(harness, "CODER", "server-rename");

        Assert.Null(second.RejectionCode);
        Assert.Equal(("NEW", "server-rename"), (second.Record!.State, second.Record.Name));
        Assert.NotEqual(done.TicketId, second.Record.TicketId);
        Assert.NotEqual(first.TicketPath, second.TicketPath);
        Assert.EndsWith("_CODER_server-rename.md", second.TicketPath, StringComparison.Ordinal);
        Assert.Equal("DONE", Record(await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", done.TicketId))).State);
    }

    [Fact]
    public async Task LeadTool_DatabaseFailure_IsToolErrorAndNothingIsStored()
    {
        await using var harness = await StartAsync();
        _database.DropJournal();

        string error = await harness.CallErrorAsync("get_or_create_task", ("title", "Task"));

        Assert.Contains("tracking database", error, StringComparison.Ordinal);
        Assert.Empty((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);
    }

    public static TheoryData<string, string, string> NullArguments => new()
    {
        { "show_ticket", "ticket", "T0049" },
        { "list_tasks", "state", "NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE, CANCELLED" },
        { "get_or_create_ticket", "role", "ANALYST, CODER, TESTER, REVIEWER" },
        { "get_or_create_ticket", "name", "The ticket name is required." },
        { "change_task_state", "newState", "NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE, CANCELLED" },
        { "commit_ticket", "ticket", "T0049" },
        { "change_ticket_state", "ticket", "T0049" },
        { "change_ticket_state", "newState", "NEW, IN_PROGRESS, DONE, REJECTED, CANCELLED" },
    };

    [Theory]
    [MemberData(nameof(NullArguments))]
    public async Task Tools_NullInAStringArgument_RejectedWithInvalidArgumentAndAllowedValues(string tool, string argument, string allowed)
    {
        await using var harness = await StartAsync();
        Dictionary<string, object?> valid = new()
        {
            ["ticket"] = "T0001",
            ["role"] = "CODER",
            ["state"] = "DONE",
            ["newState"] = "CANCELLED",
            ["taskId"] = 1,
            ["name"] = "ticket",
        };
        string[] used = tool switch
        {
            "show_ticket" => ["ticket"],
            "list_tasks" => ["state"],
            "get_or_create_ticket" => ["role", "name"],
            "change_task_state" => ["taskId", "newState"],
            "commit_ticket" => ["ticket"],
            _ => ["ticket", "newState"],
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

        var missing = await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", 5));

        Assert.Empty(missing.Items);
        Assert.Equal(RejectionCodes.NotFound, missing.RejectionCode);
        Assert.Equal("Task 5 does not exist.", missing.Rejection);
    }

    [Fact]
    public async Task ListTaskTickets_TaskWithoutTickets_EmptyListWithoutCode()
    {
        await using var harness = await StartAsync();
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Task")));

        var answer = await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", task.Id));

        Assert.Empty(answer.Items);
        Assert.Null(answer.RejectionCode);
        Assert.Null(answer.Rejection);
    }

    [Fact]
    public async Task ReadTool_DatabaseFailure_IsToolErrorWithTheDatabaseText()
    {
        await using var harness = await StartAsync();
        _database.DropTickets();

        string error = await harness.CallErrorAsync("show_ticket", ("ticket", "T0001"));

        Assert.Contains("The tracking database failed the call", error, StringComparison.Ordinal);
    }

    private sealed record RejectionOnly(string? RejectionCode, string? Rejection);

    private Task<ServerHarness> StartAsync(string? sessionId = SessionId) =>
        ServerHarness.StartAsync(_database.FilePath, sessionId, _time, _runtime.DirectoryPath);

    private static Task<IssuedTicketResponse> IssueAsync(ServerHarness harness, string role, string name) =>
        harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", role), ("name", name));

    /// <summary>Writes the statement of an issued ticket at its path and publishes it.</summary>
    private async Task<TicketView> PublishAsync(ServerHarness harness, IssuedTicketResponse issued)
    {
        _runtime.WriteFile(issued.TicketPath!, "# ticket");
        return Record(await harness.CallAsync<ToolResponse<TicketView>>(
            "commit_ticket", ("ticket", issued.Record!.TicketId)));
    }

    private static async Task<TicketView> DoneAsync(ServerHarness harness, TicketView ticket) =>
        Record(await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", ticket.TicketId), ("newState", "DONE")));

    private static TRecord Record<TRecord>(ToolResponse<TRecord> response)
        where TRecord : class
    {
        Assert.Null(response.RejectionCode);
        Assert.Null(response.Rejection);
        return Assert.IsType<TRecord>(response.Record);
    }

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
