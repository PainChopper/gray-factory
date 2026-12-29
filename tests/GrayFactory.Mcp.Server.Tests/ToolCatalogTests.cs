using System.Text.Json;
using GrayFactory.AntiGravityHook;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class ToolCatalogTests : IDisposable
{
    private static readonly string[] ReadingTools =
        ["probe", "show_ticket", "list_tickets", "search_tickets", "list_task_tickets", "show_task", "list_tasks"];

    private static readonly string[] LeadTools =
        [
            "get_or_create_task", "change_task_state", "rename_task", "set_task_description", "link_tasks", "unlink_tasks",
            "get_or_create_ticket", "commit_ticket", "change_ticket_state",
        ];

    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public async Task Catalog_HasExactlySixteenTools_ReadingOnesAreReadOnlyAndLeadOnesSaySo()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = await harness.ListToolsAsync();

        Assert.Equal("gray-factory-mcp", harness.ServerName);
        Assert.Equal(16, tools.Count);
        Assert.Equal(
            ReadingTools.Concat(LeadTools).Order(StringComparer.Ordinal),
            tools.Select(tool => tool.Name).Order(StringComparer.Ordinal));
        foreach (var tool in tools)
        {
            Assert.Equal(ReadingTools.Contains(tool.Name), tool.ProtocolTool.Annotations?.ReadOnlyHint);
            Assert.False(tool.ProtocolTool.Annotations?.OpenWorldHint);
        }

        Assert.All(
            tools.Where(tool => LeadTools.Contains(tool.Name)),
            tool => Assert.Contains("Only the main chat of the lead can change tasks and tickets", tool.Description, StringComparison.Ordinal));
        Assert.All(
            tools.Where(tool => LeadTools.Contains(tool.Name)),
            tool => Assert.Contains("hook connected", tool.Description, StringComparison.Ordinal));
        Assert.All(tools, tool => Assert.Contains("ejection", tool.Description, StringComparison.Ordinal));
        Assert.All(
            tools.Where(tool => tool.Name.StartsWith("list_", StringComparison.Ordinal) || tool.Name == "search_tickets"),
            tool => Assert.Contains("a filled rejectionCode", tool.Description, StringComparison.Ordinal));
    }

    [Fact]
    public async Task Catalog_OptionalArgumentsAreNotRequired()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = (await harness.ListToolsAsync()).ToDictionary(tool => tool.Name);

        Assert.Equal(["title"], RequiredOf(tools["get_or_create_task"]));
        Assert.Equal(["taskId", "newState"], RequiredOf(tools["change_task_state"]));
        Assert.Equal(["taskId", "title"], RequiredOf(tools["rename_task"]));
        Assert.Equal(["taskId", "description"], RequiredOf(tools["set_task_description"]));
        Assert.Equal(["taskId", "kind", "otherTaskId"], RequiredOf(tools["link_tasks"]));
        Assert.Equal(["taskId", "otherTaskId"], RequiredOf(tools["unlink_tasks"]));
        Assert.Equal(["role", "name", "taskId"], RequiredOf(tools["get_or_create_ticket"]));
        Assert.Equal(["ticket"], RequiredOf(tools["commit_ticket"]));
        Assert.Equal(["ticket", "newState"], RequiredOf(tools["change_ticket_state"]));
        Assert.Empty(RequiredOf(tools["list_tickets"]));
        Assert.Empty(RequiredOf(tools["list_tasks"]));
        Assert.Equal(["state"], PropertiesOf(tools["list_tasks"]));
    }

    [Fact]
    public async Task Catalog_TaskToolsPointTheLeadToTheListOfOpenTasks()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = (await harness.ListToolsAsync()).ToDictionary(tool => tool.Name);

        Assert.Contains(
            "First call list_tasks without arguments; if an open task already covers this work, use it instead of creating a new one.",
            tools["get_or_create_task"].Description,
            StringComparison.Ordinal);
        Assert.Contains("without state, the tasks that are not closed", tools["list_tasks"].Description, StringComparison.Ordinal);
    }

    /// <summary>
    /// In MCP, <c>destructiveHint: false</c> means that a tool only adds. The tools after which the database no longer
    /// holds the earlier value say that they are destructive; a change of state keeps the earlier one in the journal.
    /// </summary>
    [Fact]
    public async Task Catalog_ToolsThatLoseAnEarlierValueAreDestructive()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = await harness.ListToolsAsync();

        Assert.Equal(
            ["rename_task", "set_task_description", "unlink_tasks"],
            tools.Where(tool => LeadTools.Contains(tool.Name) && tool.ProtocolTool.Annotations?.DestructiveHint != false)
                .Select(tool => tool.Name)
                .Order(StringComparer.Ordinal));
    }

    /// <summary>The new text replaces the old one, so the model is told to read the old one first.</summary>
    [Fact]
    public async Task Catalog_SetTaskDescriptionTellsTheLeadToReadTheTextItReplaces()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = (await harness.ListToolsAsync()).ToDictionary(tool => tool.Name);

        Assert.Contains(
            "Replaces the whole description of a task. First read the current text with show_task",
            tools["set_task_description"].Description,
            StringComparison.Ordinal);
    }

    /// <summary>The direction of a blocking link is told by an example only; swapped numbers would make the lead link backwards.</summary>
    [Fact]
    public async Task Catalog_LinkTasksTellsWhichTaskWaits()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = (await harness.ListToolsAsync()).ToDictionary(tool => tool.Name);

        Assert.Contains(
            "taskId 5, kind BLOCKS, otherTaskId 9 means that task 9 cannot be started until task 5",
            tools["link_tasks"].Description,
            StringComparison.Ordinal);
    }

    /// <summary>No tool takes a version, tickets are addressed by number alone, and the path of a ticket file is not an argument.</summary>
    [Fact]
    public async Task Catalog_NoToolTakesAVersionTicketChangesTakeNoRoleAndPublishingTakesNoPath()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = (await harness.ListToolsAsync()).ToDictionary(tool => tool.Name);

        Assert.All(tools.Values, tool => Assert.DoesNotContain(PropertiesOf(tool), name => name.Contains("version", StringComparison.OrdinalIgnoreCase)));
        Assert.DoesNotContain("role", PropertiesOf(tools["commit_ticket"]), StringComparer.Ordinal);
        Assert.DoesNotContain("role", PropertiesOf(tools["change_ticket_state"]), StringComparer.Ordinal);
        Assert.Equal(["role", "state"], PropertiesOf(tools["list_tickets"]).Order(StringComparer.Ordinal));
        Assert.Equal(["ticket"], PropertiesOf(tools["commit_ticket"]));
        Assert.Equal(["name", "role", "taskId"], PropertiesOf(tools["get_or_create_ticket"]).Order(StringComparer.Ordinal));
    }

    /// <summary>The hooks add <c>agentId</c>, <c>client</c> and <c>sessionHash</c> behind the model's back: no tool may declare them, or the model would see and fill them.</summary>
    [Fact]
    public async Task Catalog_NoToolDeclaresHiddenHookArguments()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = await harness.ListToolsAsync();

        Assert.All(tools, tool => Assert.DoesNotContain(PropertiesOf(tool), name => name.Contains("agent", StringComparison.OrdinalIgnoreCase)));
        Assert.All(tools, tool => Assert.DoesNotContain(PropertiesOf(tool), name => name is "client" or "sessionHash" or "context"));
        Assert.All(tools, tool => Assert.DoesNotContain("agentId", tool.ProtocolTool.InputSchema.GetRawText(), StringComparison.OrdinalIgnoreCase));
        Assert.All(tools, tool => Assert.DoesNotContain("\"client\"", tool.ProtocolTool.InputSchema.GetRawText(), StringComparison.OrdinalIgnoreCase));
        Assert.All(tools, tool => Assert.DoesNotContain("sessionHash", tool.ProtocolTool.InputSchema.GetRawText(), StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>The Antigravity hook maintains its own copy of the server tool list; keep it in exact sync with <see cref="ServerOptions"/>.</summary>
    [Fact]
    public async Task Catalog_MatchesAntiGravityHookGrayFactoryTools()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        string[] serverToolNames = (await harness.ListToolsAsync())
            .Select(tool => tool.Name)
            .Order(StringComparer.Ordinal)
            .ToArray();
        string[] hookToolNames = PreToolUseHook.GrayFactoryTools
            .Order(StringComparer.Ordinal)
            .ToArray();

        Assert.Equal(16, serverToolNames.Length);
        Assert.Equal(serverToolNames, hookToolNames);
    }

    private static IEnumerable<string?> RequiredOf(ModelContextProtocol.Client.McpClientTool tool) =>
        tool.ProtocolTool.InputSchema.TryGetProperty("required", out JsonElement required)
            ? required.EnumerateArray().Select(item => item.GetString())
            : [];

    private static IEnumerable<string> PropertiesOf(ModelContextProtocol.Client.McpClientTool tool) =>
        tool.ProtocolTool.InputSchema.TryGetProperty("properties", out JsonElement properties)
            ? properties.EnumerateObject().Select(property => property.Name)
            : [];
}
