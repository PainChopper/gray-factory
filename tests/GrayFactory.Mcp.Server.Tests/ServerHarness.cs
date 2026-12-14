using System.IO.Pipelines;
using System.Text.Json;
using GrayFactory.Mcp.Server;
using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;
using ModelContextProtocol.Client;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server.Tests;

/// <summary>Runs the real server and a Core client connected through in-memory pipes.</summary>
public sealed class ServerHarness : IAsyncDisposable
{
    private readonly McpServer _server;
    private readonly Task _serverRun;
    private readonly McpClient _client;
    private readonly List<string> _replyTexts = [];

    private ServerHarness(McpServer server, Task serverRun, McpClient client)
    {
        _server = server;
        _serverRun = serverRun;
        _client = client;
    }

    /// <summary>
    /// Starts a server the way <c>Program.cs</c> does: opens the stores on <paramref name="databasePath"/>, then registers the tools.
    /// The runtime root must exist; it is the system temp directory unless given.
    /// </summary>
    public static async Task<ServerHarness> StartAsync(
        string databasePath,
        string? claudeCodeSessionId = null,
        TimeProvider? timeProvider = null,
        string? runtimeRoot = null)
    {
        Pipe clientToServer = new();
        Pipe serverToClient = new();
        TimeProvider time = timeProvider ?? TimeProvider.System;
        SqliteTrackingStore trackingStore = SqliteTrackingStore.Open(databasePath);
        LeadBindingStore bindings = LeadBindingStore.Open(databasePath, time);
        CommandRunner runner = new(trackingStore, time, runtimeRoot ?? Path.GetTempPath());
        McpServerOptions options = ServerOptions.Create(SessionHashReader.Classify(claudeCodeSessionId), bindings, trackingStore, runner);

        McpServer server = McpServer.Create(
            new StreamServerTransport(clientToServer.Reader.AsStream(), serverToClient.Writer.AsStream()),
            options);
        Task serverRun = server.RunAsync();
        McpClient client = await McpClient.CreateAsync(
            new StreamClientTransport(clientToServer.Writer.AsStream(), serverToClient.Reader.AsStream()));

        return new ServerHarness(server, serverRun, client);
    }

    public string? ServerName => _client.ServerInfo?.Name;

    /// <summary>The text of every reply received so far: content blocks and structured content.</summary>
    public IReadOnlyList<string> ReplyTexts => _replyTexts;

    public async Task<IList<McpClientTool>> ListToolsAsync() => await _client.ListToolsAsync();

    /// <summary>Calls a tool that must answer without a tool error and returns its structured answer as <typeparamref name="TResponse"/>.</summary>
    public async Task<TResponse> CallAsync<TResponse>(string tool, params (string Name, object? Value)[] arguments)
    {
        CallToolResult result = await CallRawAsync(tool, arguments);

        Assert.NotEqual(true, result.IsError);
        Assert.NotNull(result.StructuredContent);
        return result.StructuredContent.Value.Deserialize<TResponse>(JsonSerializerOptions.Web)!;
    }

    /// <summary>Calls a tool that must fail with a tool error and returns the error text.</summary>
    public async Task<string> CallErrorAsync(string tool, params (string Name, object? Value)[] arguments)
    {
        CallToolResult result = await CallRawAsync(tool, arguments);

        Assert.True(result.IsError);
        return Assert.IsType<TextContentBlock>(Assert.Single(result.Content)).Text;
    }

    public async Task<ProbeResult> ProbeAsync()
    {
        JsonElement structured = await ProbeJsonAsync();
        return structured.Deserialize<ProbeResult>(JsonSerializerOptions.Web)!;
    }

    public async Task<JsonElement> ProbeJsonAsync()
    {
        CallToolResult result = await _client.CallToolAsync(new CallToolRequestParams { Name = "probe" });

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

    private Task<CallToolResult> CallBindLeadAsync(string name) => CallRawAsync("bind_lead", ("name", name));

    private async Task<CallToolResult> CallRawAsync(string tool, params (string Name, object? Value)[] arguments)
    {
        CallToolResult result = await _client.CallToolAsync(new CallToolRequestParams
        {
            Name = tool,
            Arguments = arguments.ToDictionary(argument => argument.Name, argument => JsonSerializer.SerializeToElement(argument.Value)),
        });

        _replyTexts.AddRange(result.Content.OfType<TextContentBlock>().Select(block => block.Text));
        if (result.StructuredContent is JsonElement structured)
        {
            _replyTexts.Add(structured.GetRawText());
        }

        return result;
    }
}
