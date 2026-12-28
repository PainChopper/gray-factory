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
        string? expectedClient = sessionId is null ? null : "claude-code";

        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Core in server"), ("externalId", "GF-7")));
        Assert.Equal(("Core in server", "GF-7", "NEW", expectedClient, expectedSession, (string?)null, (string?)null),
            (task.Title, task.ExternalId, task.State, task.CreatedByClient, task.CreatedInSessionId, task.ClaimedByClient, task.ClaimedInSessionId));

        task = Record(await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS")));
        Assert.Equal(("IN_PROGRESS", expectedClient, expectedSession, expectedClient, expectedSession),
            (task.State, task.CreatedByClient, task.CreatedInSessionId, task.ClaimedByClient, task.ClaimedInSessionId));

        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "server-core"), ("taskId", task.Id));
        TicketView ticket = issued.Record!;
        Assert.Null(issued.RejectionCode);
        Assert.Equal(("CODER", "NEW", null, expectedClient, expectedSession), (ticket.Role, ticket.State, ticket.TicketPath, ticket.CreatedByClient, ticket.CreatedInSessionId));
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
        Assert.Equal(("DONE", expectedClient, expectedSession, expectedClient, expectedSession),
            (task.State, task.CreatedByClient, task.CreatedInSessionId, task.ClaimedByClient, task.ClaimedInSessionId));

        Assert.Equal(ticket, Record(await harness.CallAsync<ToolResponse<TicketView>>("show_ticket", ("ticket", ticket.TicketId))));
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("list_tickets", ("role", "CODER"), ("state", "DONE"))).Items);
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("search_tickets", ("fragment", "SERVER"))).Items);
        Assert.Equal([ticket], (await harness.CallAsync<ListResponse<TicketView>>("list_task_tickets", ("taskId", task.Id))).Items);
        Assert.Equal(task, Record(await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", task.Id))));
        Assert.Equal([task], (await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "DONE"))).Items);
        Assert.Empty((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "NEW"))).Items);

        Assert.Equal(Enumerable.Repeat(expectedSession, 7), _database.ReadJournalSessionIds());
        Assert.Equal(Enumerable.Repeat(expectedClient, 7), _database.ReadJournalEntries().Select(entry => entry.Client));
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

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ListTasks_WithoutStateOrWithNull_ReturnsUnclosedTasksInNumberOrderAndFiltersAsBefore(bool explicitNull)
    {
        await using var harness = await StartAsync();
        TaskView blocked = await TaskInStateAsync(harness, "blocked", "IN_PROGRESS", "BLOCKED");
        TaskView fresh = await TaskInStateAsync(harness, "fresh");
        TaskView done = await TaskInStateAsync(harness, "done", "IN_PROGRESS", "IN_REVIEW", "DONE");
        TaskView inReview = await TaskInStateAsync(harness, "in-review", "IN_PROGRESS", "IN_REVIEW");
        TaskView paused = await TaskInStateAsync(harness, "paused", "IN_PROGRESS", "PAUSED");
        TaskView cancelled = await TaskInStateAsync(harness, "cancelled", "CANCELLED");
        TaskView inProgress = await TaskInStateAsync(harness, "in-progress", "IN_PROGRESS");

        (string, object?)[] arguments = explicitNull ? [("state", null)] : [];

        var unclosed = await harness.CallAsync<ListResponse<TaskView>>("list_tasks", arguments);
        var byState = await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "DONE"));

        Assert.Equal([blocked, fresh, inReview, paused, inProgress], unclosed.Items);
        Assert.Equal([done], byState.Items);
        Assert.Equal([cancelled], (await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "CANCELLED"))).Items);
        Assert.All([unclosed, byState], answer => Assert.Null(answer.RejectionCode));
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
    public async Task RenameTask_OpenTask_ChangesOnlyTheTitleAndGetOrCreateTaskFindsItByTheNewOne()
    {
        await using var harness = await StartAsync();
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Study")));
        Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Other")));
        _time.Advance(TimeSpan.FromHours(2));

        TaskView renamed = Record(await harness.CallAsync<ToolResponse<TaskView>>("rename_task", ("taskId", task.Id), ("title", " Fix ")));
        TaskView found = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Fix")));
        var taken = await harness.CallAsync<ToolResponse<TaskView>>("rename_task", ("taskId", task.Id), ("title", "Other"));
        var blank = await harness.CallAsync<ToolResponse<TaskView>>("rename_task", ("taskId", task.Id), ("title", "  "));
        var missing = await harness.CallAsync<ToolResponse<TaskView>>("rename_task", ("taskId", 99), ("title", "Anything"));

        Assert.Equal(task with { Title = "Fix" }, renamed);
        Assert.Equal(renamed, found);
        Assert.Equal(RejectionCodes.InvalidArgument, taken.RejectionCode);
        Assert.Equal(renamed, taken.Record);
        Assert.Equal(RejectionCodes.InvalidArgument, blank.RejectionCode);
        Assert.Equal(RejectionCodes.NotFound, missing.RejectionCode);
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

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task GetOrCreateTicket_TaskIdMissingOrNull_IsRefusedWithInvalidArgumentThatNamesTheArgument(bool explicitNull)
    {
        await using var harness = await StartAsync();
        await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Existing"));

        IssuedTicketResponse answer = explicitNull
            ? await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "CODER"), ("name", "t"), ("taskId", null))
            : await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", "CODER"), ("name", "t"));

        Assert.Equal(RejectionCodes.InvalidArgument, answer.RejectionCode);
        Assert.Equal(
            "The argument 'taskId' is required and was not given. Number of the task the ticket belongs to. Get the task first with get_or_create_task.",
            answer.Rejection);
        Assert.Null(answer.Record);
        Assert.Empty((await harness.CallAsync<ListResponse<TicketView>>("list_tickets")).Items);
        Assert.Single(_database.ReadJournalEntries());
    }

    [Fact]
    public async Task OtherTools_RequiredArgumentMissing_AreRefusedWithInvalidArgumentThatNamesTheArgument()
    {
        await using var harness = await StartAsync();

        var show = await harness.CallAsync<ToolResponse<TaskView>>("show_task");
        var change = await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", 1));

        Assert.Equal(RejectionCodes.InvalidArgument, show.RejectionCode);
        Assert.Contains("'taskId'", show.Rejection, StringComparison.Ordinal);
        Assert.Equal(RejectionCodes.InvalidArgument, change.RejectionCode);
        Assert.Contains("'newState'", change.Rejection, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GetOrCreateTicket_UnknownTask_IsRejectedAsNotFoundAndIssuesNoTicket()
    {
        await using var harness = await StartAsync();
        await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Existing"));

        var unknown = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "unknown"), ("taskId", 99));

        Assert.Equal(RejectionCodes.NotFound, unknown.RejectionCode);
        Assert.Empty((await harness.CallAsync<ListResponse<TicketView>>("list_tickets")).Items);
        Assert.Single(_database.ReadJournalEntries());
    }

    [Fact]
    public async Task TicketTools_Rejections_CarryCodeExplanationAndCurrentRecord()
    {
        await using var harness = await StartAsync();
        IssuedTicketResponse issued = await IssueAsync(harness, "CODER", "ticket");
        TicketView ticket = issued.Record!;

        var otherRole = await IssueAsync(harness, "TESTER", "ticket");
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

        IssuedTicketResponse answer = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", name), ("taskId", 1));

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
        { "get_or_create_ticket", "role", "ANALYST, CODER, TESTER, REVIEWER" },
        { "get_or_create_ticket", "name", "The ticket name is required." },
        { "change_task_state", "newState", "NEW, IN_PROGRESS, PAUSED, BLOCKED, IN_REVIEW, DONE, CANCELLED" },
        { "set_task_description", "description", "The task description is empty." },
        { "link_tasks", "kind", "BLOCKS, RELATED" },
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
            ["kind"] = "BLOCKS",
            ["otherTaskId"] = 2,
        };
        string[] used = tool switch
        {
            "show_ticket" => ["ticket"],
            "get_or_create_ticket" => ["role", "name", "taskId"],
            "change_task_state" => ["taskId", "newState"],
            "set_task_description" => ["taskId", "description"],
            "link_tasks" => ["taskId", "kind", "otherTaskId"],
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

    [Fact]
    public async Task HookClientAndSessionHash_WrittenAcrossTasksTicketsAndJournal_AndCreatorAndClaimerStayImmutable()
    {
        string hashA = Sha256Hex("antigravity-chat-1");
        string hashB = Sha256Hex("claude-chat-2");
        string hashC = Sha256Hex("codex-chat-3");
        await using var harness = await StartAsync(sessionId: null);
        harness.Client = "antigravity";
        harness.SessionHash = hashA;

        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Antigravity task")));
        Assert.Equal(("antigravity", hashA, (string?)null, (string?)null),
            (task.CreatedByClient, task.CreatedInSessionId, task.ClaimedByClient, task.ClaimedInSessionId));

        harness.Client = "claude-code";
        harness.SessionHash = hashB;
        task = Record(await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS")));
        Assert.Equal(("antigravity", hashA, "claude-code", hashB),
            (task.CreatedByClient, task.CreatedInSessionId, task.ClaimedByClient, task.ClaimedInSessionId));

        harness.Client = "codex";
        harness.SessionHash = hashC;
        task = Record(await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "IN_REVIEW")));
        Assert.Equal(("antigravity", hashA, "claude-code", hashB),
            (task.CreatedByClient, task.CreatedInSessionId, task.ClaimedByClient, task.ClaimedInSessionId));

        TaskView shownTask = Record(await harness.CallAsync<ToolResponse<TaskView>>("show_task", ("taskId", task.Id)));
        TaskView listedTask = Assert.Single((await harness.CallAsync<ListResponse<TaskView>>("list_tasks", ("state", "IN_REVIEW"))).Items);
        Assert.Equal(task, shownTask);
        Assert.Equal(task, listedTask);

        harness.Client = "antigravity";
        harness.SessionHash = hashA;
        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "from-agy"), ("taskId", task.Id));
        Assert.Equal(("antigravity", hashA), (issued.Record!.CreatedByClient, issued.Record.CreatedInSessionId));

        harness.Client = "claude-code";
        harness.SessionHash = hashB;
        IssuedTicketResponse repeated = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "from-agy"), ("taskId", task.Id));
        Assert.Equal(("antigravity", hashA), (repeated.Record!.CreatedByClient, repeated.Record.CreatedInSessionId));

        _runtime.WriteFile(issued.TicketPath!, "# ticket");
        TicketView committed = Record(await harness.CallAsync<ToolResponse<TicketView>>("commit_ticket", ("ticket", issued.Record.TicketId)));
        Assert.Equal(("antigravity", hashA), (committed.CreatedByClient, committed.CreatedInSessionId));

        harness.Client = "codex";
        harness.SessionHash = hashC;
        TicketView done = Record(await harness.CallAsync<ToolResponse<TicketView>>(
            "change_ticket_state", ("ticket", issued.Record.TicketId), ("newState", "DONE"), ("outcome", "ok")));
        Assert.Equal(("antigravity", hashA), (done.CreatedByClient, done.CreatedInSessionId));

        Assert.Equal(
            [
                ("antigravity", hashA, "CREATED", "TASK", (long)task.Id),
                ("claude-code", hashB, "STATE_CHANGED", "TASK", (long)task.Id),
                ("codex", hashC, "STATE_CHANGED", "TASK", (long)task.Id),
                ("antigravity", hashA, "CREATED", "TICKET", 1L),
                ("claude-code", hashB, "PUBLISHED", "TICKET", 1L),
                ("codex", hashC, "STATE_CHANGED", "TICKET", 1L),
            ],
            _database.ReadJournalEntries());
    }

    [Fact]
    public async Task HookProvidesClientWithoutSessionHash_EnvFallbackIsNotUsedAndInvalidValuesBecomeNull()
    {
        await using var harness = await StartAsync(sessionId: SessionId);
        harness.Client = "antigravity";
        harness.SessionHash = "not-a-valid-sha256";

        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "No env fallback")));
        task = Record(await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", "IN_PROGRESS")));
        IssuedTicketResponse issued = await harness.CallAsync<IssuedTicketResponse>(
            "get_or_create_ticket", ("role", "CODER"), ("name", "no-hash"), ("taskId", task.Id));

        Assert.Equal(("antigravity", (string?)null, "antigravity", (string?)null),
            (task.CreatedByClient, task.CreatedInSessionId, task.ClaimedByClient, task.ClaimedInSessionId));
        Assert.Equal(("antigravity", (string?)null), (issued.Record!.CreatedByClient, issued.Record.CreatedInSessionId));
        Assert.Equal(
            [
                ("antigravity", (string?)null, "CREATED", "TASK", (long)task.Id),
                ("antigravity", (string?)null, "STATE_CHANGED", "TASK", (long)task.Id),
                ("antigravity", (string?)null, "CREATED", "TICKET", 1L),
            ],
            _database.ReadJournalEntries());
    }

    [Fact]
    public async Task HookProvidesInvalidClient_FallsBackToEnvPairOrNullWhenEnvMissing()
    {
        await using var withEnv = await StartAsync(sessionId: SessionId);
        withEnv.Client = "BAD_CLIENT";
        withEnv.SessionHash = Sha256Hex("rogue");

        IssuedTicketResponse fromEnv = await IssueAsync(withEnv, "CODER", "env-fallback");
        Assert.Equal(("claude-code", Sha256Hex(SessionId)), (fromEnv.Record!.CreatedByClient, fromEnv.Record.CreatedInSessionId));

        using TemporaryDatabase secondDb = new();
        await using var withoutEnv = await ServerHarness.StartAsync(secondDb.FilePath, null, _time, _runtime.DirectoryPath);
        withoutEnv.Client = "";
        withoutEnv.SessionHash = Sha256Hex("rogue");

        IssuedTicketResponse noEnv = await IssueAsync(withoutEnv, "CODER", "no-env");
        Assert.Equal(((string?)null, (string?)null), (noEnv.Record!.CreatedByClient, noEnv.Record.CreatedInSessionId));
    }

    private sealed record RejectionOnly(string? RejectionCode, string? Rejection);

    private Task<ServerHarness> StartAsync(string? sessionId = SessionId) =>
        ServerHarness.StartAsync(_database.FilePath, sessionId, _time, _runtime.DirectoryPath);

    private static async Task<TaskView> TaskInStateAsync(ServerHarness harness, string title, params string[] path)
    {
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", title)));
        foreach (string state in path)
        {
            task = Record(await harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", task.Id), ("newState", state)));
        }

        return task;
    }

    private static async Task<IssuedTicketResponse> IssueAsync(ServerHarness harness, string role, string name)
    {
        TaskView task = Record(await harness.CallAsync<ToolResponse<TaskView>>("get_or_create_task", ("title", "Test task")));
        return await harness.CallAsync<IssuedTicketResponse>("get_or_create_ticket", ("role", role), ("name", name), ("taskId", task.Id));
    }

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
