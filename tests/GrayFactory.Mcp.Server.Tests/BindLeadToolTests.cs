using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using GrayFactory.Mcp.Server;

namespace GrayFactory.Mcp.Server.Tests;

public sealed class BindLeadToolTests : IDisposable
{
    private const string SessionId = "claude-session-1";

    private static readonly DateTimeOffset Start = new(2026, 12, 12, 22, 0, 0, TimeSpan.Zero);

    private readonly TemporaryDatabase _database = new();
    private readonly ManualTimeProvider _time = new(Start);

    public void Dispose() => _database.Dispose();

    [Fact]
    public async Task Catalog_BindLeadTakesOnlyRequiredName()
    {
        await using var harness = await StartAsync();

        var tool = (await harness.ListToolsAsync()).Single(tool => tool.Name == "bind_lead");

        JsonElement schema = tool.ProtocolTool.InputSchema;
        Assert.Equal(["name"], schema.GetProperty("properties").EnumerateObject().Select(property => property.Name));
        Assert.Equal(["name"], schema.GetProperty("required").EnumerateArray().Select(item => item.GetString()));
        Assert.False(tool.ProtocolTool.Annotations?.ReadOnlyHint);
        Assert.False(tool.ProtocolTool.Annotations?.OpenWorldHint);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task BindLead_SessionHashNotPresent_FailsAndStoresNothing(string? startupSessionValue)
    {
        await using var harness = await StartAsync(startupSessionValue);

        string error = await harness.BindLeadErrorAsync("lead-a");

        Assert.Contains("CLAUDE_CODE_SESSION_ID", error, StringComparison.Ordinal);
        Assert.Empty(_database.ReadBindings());
    }

    [Fact]
    public async Task BindLead_UnboundHash_StoresHashTrimmedNameAndUtcTime()
    {
        await using var harness = await StartAsync();

        BindLeadResult result = await harness.BindLeadAsync("  lead-a ");

        Assert.Equal(new BindLeadResult(LeadBindingStatus.Bound, "lead-a", Start), result);
        var row = Assert.Single(_database.ReadBindings());
        Assert.Equal((Sha256Hex(SessionId), "lead-a", "2026-12-12T22:00:00.0000000Z"), row);
    }

    [Fact]
    public async Task BindLead_SameNameAgainLater_IsUnchangedAndKeepsOriginalRecord()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");
        var stored = _database.ReadBindings();
        _time.Advance(TimeSpan.FromHours(1));

        BindLeadResult result = await harness.BindLeadAsync("lead-a");

        Assert.Equal(new BindLeadResult(LeadBindingStatus.Unchanged, "lead-a", Start), result);
        Assert.Equal(stored, _database.ReadBindings());
    }

    [Fact]
    public async Task BindLead_OtherName_IsConflictAndDoesNotOverwrite()
    {
        await using var harness = await StartAsync();
        await harness.BindLeadAsync("lead-a");
        var stored = _database.ReadBindings();
        _time.Advance(TimeSpan.FromHours(1));

        BindLeadResult result = await harness.BindLeadAsync("lead-b");
        ProbeResult probe = await harness.ProbeAsync();

        Assert.Equal(new BindLeadResult(LeadBindingStatus.Conflict, "lead-a", Start), result);
        Assert.Equal("lead-a", probe.BoundLead);
        Assert.Equal(stored, _database.ReadBindings());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    public async Task BindLead_EmptyBlankOrTooLongName_FailsWithoutIdsAndStoresNothing(string name)
    {
        await using var harness = await StartAsync();

        string error = await harness.BindLeadErrorAsync(name);

        Assert.Contains("64", error, StringComparison.Ordinal);
        Assert.DoesNotContain(SessionId, error, StringComparison.Ordinal);
        Assert.DoesNotContain(Sha256Hex(SessionId), error, StringComparison.Ordinal);
        Assert.Empty(_database.ReadBindings());
    }

    [Fact]
    public async Task BindLead_NameOf64CharactersWithSurroundingSpaces_IsAccepted()
    {
        string name = new('a', 64);
        await using var harness = await StartAsync();

        BindLeadResult result = await harness.BindLeadAsync($" {name}  ");

        Assert.Equal(LeadBindingStatus.Bound, result.Status);
        Assert.Equal(name, result.LeadName);
    }

    [Fact]
    public async Task BindLead_NewServerOnSameFile_SeesEarlierBinding()
    {
        await using (var first = await StartAsync())
        {
            await first.BindLeadAsync("lead-a");
        }

        await using var second = await StartAsync();

        ProbeResult probe = await second.ProbeAsync();
        BindLeadResult result = await second.BindLeadAsync("lead-b");

        Assert.Equal("lead-a", probe.BoundLead);
        Assert.Equal(new BindLeadResult(LeadBindingStatus.Conflict, "lead-a", Start), result);
    }

    private Task<ServerHarness> StartAsync(string? startupSessionValue = SessionId) =>
        ServerHarness.StartAsync(_database.FilePath, claudeCodeSessionId: startupSessionValue, timeProvider: _time);

    private static string Sha256Hex(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
