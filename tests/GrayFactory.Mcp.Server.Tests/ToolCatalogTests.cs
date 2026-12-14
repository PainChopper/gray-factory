using System.Text.Json;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class ToolCatalogTests : IDisposable
{
    private static readonly string[] ReadingTools =
        ["probe", "show_ticket", "list_tickets", "search_tickets", "list_task_tickets", "show_task", "list_tasks"];

    private static readonly string[] LeadTools =
        ["get_or_create_task", "claim_task", "change_task_state", "get_or_create_ticket", "commit_ticket", "change_ticket_state"];

    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public async Task Catalog_HasExactlyFourteenTools_ReadingOnesAreReadOnlyAndLeadOnesSaySo()
    {
        await using var harness = await ServerHarness.StartAsync(_database.FilePath);

        var tools = await harness.ListToolsAsync();

        Assert.Equal("gray-factory-mcp", harness.ServerName);
        Assert.Equal(
            ReadingTools.Append("bind_lead").Concat(LeadTools).Order(StringComparer.Ordinal),
            tools.Select(tool => tool.Name).Order(StringComparer.Ordinal));
        foreach (var tool in tools)
        {
            Assert.Equal(ReadingTools.Contains(tool.Name), tool.ProtocolTool.Annotations?.ReadOnlyHint);
            Assert.False(tool.ProtocolTool.Annotations?.OpenWorldHint);
        }

        Assert.All(
            tools.Where(tool => LeadTools.Contains(tool.Name)),
            tool => Assert.Contains("For leads only.", tool.Description, StringComparison.Ordinal));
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
        Assert.Equal(["role", "title"], RequiredOf(tools["get_or_create_ticket"]));
        Assert.Equal(["ticket", "role", "expectedVersion", "newState"], RequiredOf(tools["change_ticket_state"]));
    }

    private static IEnumerable<string?> RequiredOf(ModelContextProtocol.Client.McpClientTool tool) =>
        tool.ProtocolTool.InputSchema.GetProperty("required").EnumerateArray().Select(item => item.GetString());
}
