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

    /// <summary>Creates a task and takes it into work from <paramref name="sessionId"/>.</summary>
    public TaskRecord CreateTaskInProgress(string? sessionId, string title = "Task in progress")
    {
        TaskRecord created = Execute(new GetOrCreateTask(sessionId, title));
        return Execute(new ChangeTaskState(sessionId, created.Id, TaskState.InProgress));
    }

    public int DefaultTaskId => field == 0 ? field = Database.InsertTask(TaskState.New, null) : field;

    public IssuedTicket IssueTicket(TicketRole role = TicketRole.Coder, string name = "ticket", int? taskId = null) =>
        Execute(new GetOrCreateTicket(SessionA, role, name, taskId ?? DefaultTaskId));

    /// <summary>Writes the statement file of a new ticket at the path the ticket was issued with.</summary>
    public void WriteStatement(IssuedTicket issued)
    {
        string fullPath = Path.Combine(Database.DirectoryPath, issued.TicketPath);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        File.WriteAllText(fullPath, $"# {issued.Ticket.TicketId}");
    }

    /// <summary>Writes the statement of a new ticket and publishes it; the ticket is then in work.</summary>
    public TicketRecord PublishTicket(IssuedTicket issued)
    {
        WriteStatement(issued);
        return Execute(new CommitTicket(SessionA, issued.Ticket.Number));
    }

    public void Dispose() => Database.Dispose();
}
