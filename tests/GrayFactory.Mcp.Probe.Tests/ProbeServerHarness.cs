using System.IO.Pipelines;
using System.Text.Json;
using System.Text.Json.Nodes;
using GrayFactory.Mcp.Probe;
using ModelContextProtocol.Client;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Probe.Tests;

/// <summary>Runs the real probe server and a Core client connected through in-memory pipes.</summary>
public sealed class ProbeServerHarness : IAsyncDisposable
{
    private readonly McpServer _server;
    private readonly Task _serverRun;
    private readonly McpClient _client;

    private ProbeServerHarness(McpServer server, Task serverRun, McpClient client)
    {
        _server = server;
        _serverRun = serverRun;
        _client = client;
    }

    /// <summary>Starts a server the way <c>Program.cs</c> does: opens the store on <paramref name="databasePath"/>, then registers the tools.</summary>
    public static async Task<ProbeServerHarness> StartAsync(
        string databasePath,
        string lab = "lab-a",
        string? claudeCodeSessionId = null,
        string? protocolVersion = null,
        TimeProvider? timeProvider = null)
    {
        Pipe clientToServer = new();
        Pipe serverToClient = new();
        LeadBindingStore store = LeadBindingStore.Open(databasePath, timeProvider ?? TimeProvider.System);
        McpServerOptions options = ProbeServerOptions.Create(lab, MetaFieldReader.Classify(claudeCodeSessionId), store);

        McpServer server = McpServer.Create(
            new StreamServerTransport(clientToServer.Reader.AsStream(), serverToClient.Writer.AsStream()),
            options);
        Task serverRun = server.RunAsync();
        McpClient client = await McpClient.CreateAsync(
            new StreamClientTransport(clientToServer.Writer.AsStream(), serverToClient.Reader.AsStream()),
            new McpClientOptions { ProtocolVersion = protocolVersion, ClientInfo = new() { Name = "test-client", Version = "1.2.3" } });

        return new ProbeServerHarness(server, serverRun, client);
    }

    public async Task<IList<McpClientTool>> ListToolsAsync() => await _client.ListToolsAsync();

    public async Task<ProbeResult> ProbeAsync(
        JsonObject? meta = null,
        IDictionary<string, JsonElement>? arguments = null)
    {
        JsonElement structured = await ProbeJsonAsync(meta, arguments);
        return structured.Deserialize<ProbeResult>(JsonSerializerOptions.Web)!;
    }

    public async Task<JsonElement> ProbeJsonAsync(
        JsonObject? meta = null,
        IDictionary<string, JsonElement>? arguments = null)
    {
        CallToolResult result = await _client.CallToolAsync(new CallToolRequestParams
        {
            Name = "probe",
            Meta = meta,
            Arguments = arguments,
        });

        Assert.NotNull(result.StructuredContent);
        return result.StructuredContent.Value;
    }

    public async Task<BindLeadResult> BindLeadAsync(string name)
    {
        CallToolResult result = await CallBindLeadAsync(name);

        Assert.NotEqual(true, result.IsError);
        Assert.NotNull(result.StructuredContent);
        return result.StructuredContent.Value.Deserialize<BindLeadResult>(JsonSerializerOptions.Web)!;
    }

    /// <summary>Calls <c>bind_lead</c> and returns the tool error text; fails if the call succeeded.</summary>
    public async Task<string> BindLeadErrorAsync(string name)
    {
        CallToolResult result = await CallBindLeadAsync(name);

        Assert.True(result.IsError);
        return Assert.IsType<TextContentBlock>(Assert.Single(result.Content)).Text;
    }

    public async ValueTask DisposeAsync()
    {
        await _client.DisposeAsync();
        await _server.DisposeAsync();
        await _serverRun;
    }

    private async Task<CallToolResult> CallBindLeadAsync(string name) =>
        await _client.CallToolAsync(new CallToolRequestParams
        {
            Name = "bind_lead",
            Arguments = new Dictionary<string, JsonElement> { ["name"] = JsonSerializer.SerializeToElement(name) },
        });
}
