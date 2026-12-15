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
    private readonly bool _deleteCallsDirectory;

    private ServerHarness(McpServer server, Task serverRun, McpClient client, string callsDirectory, bool deleteCallsDirectory)
    {
        _server = server;
        _serverRun = serverRun;
        _client = client;
        CallsDirectory = callsDirectory;
        _deleteCallsDirectory = deleteCallsDirectory;
    }

    /// <summary>
    /// The agent ID that every call carries, as the hook of Claude Code would add it: <c>main</c> for the main chat.
    /// <c>null</c> means the hook did not run and the calls carry no <c>agentId</c>. A call can name its own value.
    /// </summary>
    public string? AgentId { get; set; } = "main";

    /// <summary>Optional <c>client</c> added to every call unless overridden by call arguments.</summary>
    public string? Client { get; set; }

    /// <summary>Optional <c>sessionHash</c> added to every call unless overridden by call arguments.</summary>
    public string? SessionHash { get; set; }

    /// <summary>The directory of the call journal; the harness deletes it on dispose unless the test named it.</summary>
    public string CallsDirectory { get; }

    /// <summary>
    /// Starts a server the way <c>Program.cs</c> does: opens the stores on <paramref name="databasePath"/>, then registers the tools.
    /// The runtime root must exist; it is the system temp directory unless given.
    /// </summary>
    public static async Task<ServerHarness> StartAsync(
        string databasePath,
        string? claudeCodeSessionId = null,
        TimeProvider? timeProvider = null,
        string? runtimeRoot = null,
        string? callsDirectory = null)
    {
        Pipe clientToServer = new();
        Pipe serverToClient = new();
        TimeProvider time = timeProvider ?? TimeProvider.System;
        SqliteTrackingStore trackingStore = SqliteTrackingStore.Open(databasePath);
        CommandRunner runner = new(trackingStore, time, runtimeRoot ?? Path.GetTempPath());
        string calls = callsDirectory ?? Path.Combine(Path.GetTempPath(), $"gf-calls-test-{Guid.NewGuid():N}");
        CallJournal journal = new(calls, time, Environment.ProcessId);
        McpServerOptions options = ServerOptions.Create(SessionHashReader.Hash(claudeCodeSessionId), trackingStore, runner, journal);

        McpServer server = McpServer.Create(
            new StreamServerTransport(clientToServer.Reader.AsStream(), serverToClient.Writer.AsStream()),
            options);
        Task serverRun = server.RunAsync();
        McpClient client = await McpClient.CreateAsync(
            new StreamClientTransport(clientToServer.Writer.AsStream(), serverToClient.Reader.AsStream()));

        return new ServerHarness(server, serverRun, client, calls, callsDirectory is null);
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
        CallToolResult result = await CallRawAsync("probe");

        Assert.NotNull(result.StructuredContent);
        return result.StructuredContent.Value;
    }

    public async ValueTask DisposeAsync()
    {
        await _client.DisposeAsync();
        await _server.DisposeAsync();
        await _serverRun;
        if (_deleteCallsDirectory && Directory.Exists(CallsDirectory))
        {
            Directory.Delete(CallsDirectory, recursive: true);
        }
    }

    /// <summary>Calls a tool as it is, with the agent ID of the harness added the way the hook does it unless the call names its own.</summary>
    public async Task<CallToolResult> CallRawAsync(string tool, params (string Name, object? Value)[] arguments)
    {
        Dictionary<string, JsonElement> raw = arguments.ToDictionary(argument => argument.Name, argument => JsonSerializer.SerializeToElement(argument.Value));
        if (AgentId is not null)
        {
            raw.TryAdd("agentId", JsonSerializer.SerializeToElement(AgentId));
        }

        if (Client is not null)
        {
            raw.TryAdd("client", JsonSerializer.SerializeToElement(Client));
        }

        if (SessionHash is not null)
        {
            raw.TryAdd("sessionHash", JsonSerializer.SerializeToElement(SessionHash));
        }

        CallToolResult result = await _client.CallToolAsync(new CallToolRequestParams { Name = tool, Arguments = raw });

        _replyTexts.AddRange(result.Content.OfType<TextContentBlock>().Select(block => block.Text));
        if (result.StructuredContent is JsonElement structured)
        {
            _replyTexts.Add(structured.GetRawText());
        }

        return result;
    }
}
