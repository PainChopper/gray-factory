using System.Text.Json;
using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;

namespace GrayFactory.Mcp.Server.Tests;

/// <summary>Descriptions, links and returns of tasks as the tools take and return them.</summary>
public sealed class TaskContentToolsTests : IDisposable
{
    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    /// <summary>The tasks are linked, the second one waits until the first is closed, and every answer shows the link from its own side.</summary>
    [Fact]
    public async Task Scenario_LinkRefuseCloseAndStart_EveryAnswerShowsTheLinkFromTheSideOfItsTask()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        int first = await CreateAsync(harness, "First");
        int second = await CreateAsync(harness, "Second");

        TaskWithLinksResponse linked = await harness.CallAsync<TaskWithLinksResponse>(
            "link_tasks", ("taskId", first), ("kind", "BLOCKS"), ("otherTaskId", second));
        Assert.Null(linked.RejectionCode);
        Assert.Equal(first, linked.Record!.Id);
        Assert.Equal([new TaskLinkView("BLOCKS", second, "Second", "NEW")], linked.Links);
        Assert.Equal([new TaskLinkView("BLOCKED_BY", first, "First", "NEW")], (await ShowAsync(harness, second)).Links);

        ToolResponse<TaskView> refused = await MoveAsync(harness, second, "IN_PROGRESS");
        Assert.Equal(RejectionCodes.BlockedByTask, refused.RejectionCode);
        Assert.Contains($"task {first} 'First' (NEW)", refused.Rejection, StringComparison.Ordinal);
        Assert.Equal("NEW", refused.Record!.State);

        await MoveAsync(harness, first, "CANCELLED");
        Assert.Equal([new TaskLinkView("BLOCKED_BY", first, "First", "CANCELLED")], (await ShowAsync(harness, second)).Links);
        Assert.Equal("IN_PROGRESS", (await MoveAsync(harness, second, "IN_PROGRESS")).Record!.State);

        TaskWithLinksResponse unlinked = await harness.CallAsync<TaskWithLinksResponse>(
            "unlink_tasks", ("taskId", second), ("otherTaskId", first));
        Assert.Null(unlinked.RejectionCode);
        Assert.Equal(second, unlinked.Record!.Id);
        Assert.Empty(unlinked.Links!);
    }

    /// <summary>A refused link still shows the task and the links it has; an unknown kind says which ones there are.</summary>
    [Fact]
    public async Task LinkTasks_Rejections_CarryCodeExplanationAndTheLinksInPlace()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        int first = await CreateAsync(harness, "First");
        int second = await CreateAsync(harness, "Second");
        await harness.CallAsync<TaskWithLinksResponse>("link_tasks", ("taskId", second), ("kind", "RELATED"), ("otherTaskId", first));

        var taken = await harness.CallAsync<TaskWithLinksResponse>("link_tasks", ("taskId", first), ("kind", "BLOCKS"), ("otherTaskId", second));
        var unknownKind = await harness.CallAsync<TaskWithLinksResponse>("link_tasks", ("taskId", first), ("kind", "blocks"), ("otherTaskId", second));
        var missing = await harness.CallAsync<TaskWithLinksResponse>("unlink_tasks", ("taskId", first), ("otherTaskId", 99));

        Assert.Equal(RejectionCodes.InvalidArgument, taken.RejectionCode);
        Assert.Equal([new TaskLinkView("RELATED", second, "Second", "NEW")], taken.Links);
        Assert.Equal(RejectionCodes.InvalidArgument, unknownKind.RejectionCode);
        Assert.Contains("BLOCKS, RELATED", unknownKind.Rejection, StringComparison.Ordinal);
        Assert.Equal(RejectionCodes.NotFound, missing.RejectionCode);
    }

    /// <summary>
    /// A description sent for a task that already exists is not stored, and the answer says so. When the task already
    /// has that very text, for example after a repeated call, or when none was sent, there is nothing to tell.
    /// </summary>
    [Fact]
    public async Task GetOrCreateTask_DescriptionForAnExistingTask_AnswerSaysItWasNotStored()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        TaskCreationResponse created = await GetOrCreateAsync(harness, ("description", " Text "));
        TaskCreationResponse repeated = await GetOrCreateAsync(harness, ("description", " Text "));
        TaskCreationResponse without = await GetOrCreateAsync(harness);
        TaskCreationResponse other = await GetOrCreateAsync(harness, ("description", "Other text"));

        Assert.Equal("Text", created.Record!.Description);
        Assert.Equal([created, created, created], [created, repeated, without]);
        Assert.Null(created.Notice);
        Assert.Equal(created.Record, other.Record);
        Assert.Null(other.RejectionCode);
        Assert.Contains("description was not stored", other.Notice, StringComparison.Ordinal);
        Assert.Contains("set_task_description", other.Notice, StringComparison.Ordinal);
    }

    [Fact]
    public async Task SetTaskDescription_ReplacesTheTextThatShowTaskReturns()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        int task = await CreateAsync(harness, "Task");

        var changed = await harness.CallAsync<ToolResponse<TaskDetailView>>("set_task_description", ("taskId", task), ("description", "Зачем\nКогда готово"));
        var missing = await harness.CallAsync<ToolResponse<TaskDetailView>>("set_task_description", ("taskId", 99), ("description", "Text"));

        Assert.Equal("Зачем\nКогда готово", changed.Record!.Description);
        TaskWithLinksResponse shown = await ShowAsync(harness, task);
        Assert.Equal(changed.Record, shown.Record);
        Assert.Empty(shown.Links!);
        Assert.Equal(RejectionCodes.NotFound, missing.RejectionCode);
    }

    /// <summary>The board returns the task; the tools that answer with a whole task show the remark, and no change of the content removes it.</summary>
    [Fact]
    public async Task Returns_StayInTheAnswersOfShowLinkAndUnlinkWhateverTheLeadChanges()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        int task = await CreateAsync(harness, "Task");
        int other = await CreateAsync(harness, "Other");
        await MoveAsync(harness, task, "IN_PROGRESS");
        await MoveAsync(harness, task, "IN_REVIEW");
        CommandRunner board = new(SqliteTrackingStore.OpenExisting(_database.FilePath), TimeProvider.System, Path.GetTempPath());
        TaskRecord returned = board.Execute(new ReturnTask(null, task, "Remark", ["MAIL/LEAD/IN/a.png"], "owner")).Record!;
        TaskReturn[] expected = [new(returned.UpdatedAt, "Remark\nMAIL/LEAD/IN/a.png")];

        await harness.CallAsync<ToolResponse<TaskDetailView>>("set_task_description", ("taskId", task), ("description", "New text"));
        var linked = await harness.CallAsync<TaskWithLinksResponse>("link_tasks", ("taskId", task), ("kind", "BLOCKS"), ("otherTaskId", other));
        var unlinked = await harness.CallAsync<TaskWithLinksResponse>("unlink_tasks", ("taskId", task), ("otherTaskId", other));
        TaskWithLinksResponse shown = await ShowAsync(harness, task);

        Assert.Equal("New text", shown.Record!.Description);
        Assert.Equal(expected, shown.Returns);
        Assert.Equal(expected, linked.Returns);
        Assert.Equal(expected, unlinked.Returns);
        Assert.Empty((await ShowAsync(harness, other)).Returns!);
        Assert.Null((await ShowAsync(harness, 99)).Returns);
    }

    /// <summary>A newer server has upgraded the database under this one: the lead is told to restart the session and can still read.</summary>
    [Fact]
    public async Task ChangingTool_DatabaseUpgradedByANewerServer_IsToolErrorAskingToRestartTheSession()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        int task = await CreateAsync(harness, "Task");
        _database.RecordAppliedScript("GrayFactory.Tracking.Sqlite.Scripts.9999_FromNewerServer.sql");

        string error = await harness.CallErrorAsync("rename_task", ("taskId", task), ("title", "Other"));

        Assert.Contains("restart the session", error, StringComparison.Ordinal);
        Assert.Equal("Task", (await ShowAsync(harness, task)).Record!.Title);
    }

    /// <summary>The list may hold many tasks, so it carries neither descriptions nor links: its fields are the ones it always had.</summary>
    [Fact]
    public async Task ListTasks_TaskWithDescriptionAndLink_HasTheSameFieldsAsBefore()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);
        int first = await CreateAsync(harness, "First");
        await harness.CallAsync<ToolResponse<TaskDetailView>>("set_task_description", ("taskId", first), ("description", "Text"));
        await harness.CallAsync<TaskWithLinksResponse>("link_tasks", ("taskId", first), ("kind", "BLOCKS"), ("otherTaskId", await CreateAsync(harness, "Second")));

        JsonElement answer = (await harness.CallRawAsync("list_tasks")).StructuredContent!.Value;

        Assert.Equal(["items", "rejectionCode", "rejection"], answer.EnumerateObject().Select(property => property.Name));
        Assert.Equal(
            ["id", "externalId", "title", "createdByClient", "createdInSessionId", "claimedByClient", "claimedInSessionId", "state", "createdAt", "updatedAt"],
            answer.GetProperty("items")[0].EnumerateObject().Select(property => property.Name));
    }

    private static Task<TaskCreationResponse> GetOrCreateAsync(ServerHarness harness, params (string, object?)[] description) =>
        harness.CallAsync<TaskCreationResponse>("get_or_create_task", [("title", "Task"), .. description]);

    private static async Task<int> CreateAsync(ServerHarness harness, string title) =>
        (await harness.CallAsync<TaskCreationResponse>("get_or_create_task", ("title", title))).Record!.Id;

    private static Task<TaskWithLinksResponse> ShowAsync(ServerHarness harness, int taskId) =>
        harness.CallAsync<TaskWithLinksResponse>("show_task", ("taskId", taskId));

    private static Task<ToolResponse<TaskView>> MoveAsync(ServerHarness harness, int taskId, string state) =>
        harness.CallAsync<ToolResponse<TaskView>>("change_task_state", ("taskId", taskId), ("newState", state));
}
