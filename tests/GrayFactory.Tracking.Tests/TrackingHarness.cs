using System.Security.Cryptography;
using GrayFactory.Tracking.Sqlite;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// A store on a temporary database with a command runner and a manual clock. The directory of the database is also
/// the runtime root that ticket paths are relative to.
/// </summary>
public sealed class TrackingHarness : IDisposable
{
    /// <summary>13 December 2026, 17:52 UTC: 20:52 in the local time zone of the clock (UTC+3).</summary>
    public static readonly DateTimeOffset Start = new(2026, 12, 13, 17, 52, 0, TimeSpan.Zero);

    /// <summary>Session hashes that the tests send commands from.</summary>
    public const string SessionA = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    public const string SessionB = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

    public const string SessionC = "a1a1a1a1a1a1a1a1b2b2b2b2b2b2b2b2c3c3c3c3c3c3c3c3d4d4d4d4d4d4d4d4";

    public TrackingHarness()
    {
        Store = SqliteTrackingStore.Open(Database.FilePath);
        Runner = CreateRunner(Store);
    }

    public TemporaryDatabase Database { get; } = new();

    public ManualTimeProvider Clock { get; } = new(Start, TimeZoneInfo.CreateCustomTimeZone("UTC+3", TimeSpan.FromHours(3), "UTC+3", "UTC+3"));

    public SqliteTrackingStore Store { get; }

    public CommandRunner Runner { get; }

    /// <summary>A runner on <paramref name="store"/> with the clock and the runtime root of this harness.</summary>
    public CommandRunner CreateRunner(ITrackingStore store) => new(store, Clock, Database.DirectoryPath);

    /// <summary>Executes a command that must succeed and returns its record.</summary>
    public TRecord Execute<TRecord>(TrackingCommand<TRecord> command)
        where TRecord : class
    {
        CommandResult<TRecord> result = Runner.Execute(command);
        Assert.True(result.IsExecuted, result.Rejection);
        return result.Record;
    }

    /// <summary>Executes a command that must be rejected and returns its rejection code.</summary>
    public string RejectionCodeOf<TRecord>(TrackingCommand<TRecord> command)
        where TRecord : class
    {
        string? code = Runner.Execute(command).RejectionCode;
        Assert.NotNull(code);
        return code;
    }

    /// <summary>A valid session hash that differs for every <paramref name="index"/>.</summary>
    public static string SessionOf(int index) => Convert.ToHexStringLower(SHA256.HashData(BitConverter.GetBytes(index)));

    /// <summary>Creates a task and claims it from <paramref name="sessionId"/>; the task is then at version 2.</summary>
    public TaskRecord CreateClaimedTask(string? sessionId, string title = "Claimed task")
    {
        TaskRecord created = Execute(new GetOrCreateTask(sessionId, title));
        return Execute(new ClaimTask(sessionId, created.Id, created.Version));
    }

    public IssuedTicket IssueTicket(TicketRole role = TicketRole.Coder, string title = "Ticket", int? taskId = null) =>
        Execute(new GetOrCreateTicket(SessionA, role, title, taskId));

    /// <summary>Writes the statement file of a new ticket and returns its path relative to the runtime root.</summary>
    public string WriteStatement(IssuedTicket issued, string slug = "ticket")
    {
        string path = $"{issued.FileNamePrefix}{slug}.md";
        string fullPath = Path.Combine(Database.DirectoryPath, path);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        File.WriteAllText(fullPath, $"# {issued.Ticket.TicketId}");
        return path;
    }

    /// <summary>Writes the statement of a new ticket and publishes it; the ticket is then in work at version 2.</summary>
    public TicketRecord PublishTicket(IssuedTicket issued, string slug = "ticket") =>
        Execute(new CommitTicket(
            SessionA, issued.Ticket.Number, issued.Ticket.Role, issued.Ticket.Version, WriteStatement(issued, slug)));

    public void Dispose() => Database.Dispose();
}
