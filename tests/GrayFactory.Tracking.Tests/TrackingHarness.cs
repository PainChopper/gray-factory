using GrayFactory.Tracking.Sqlite;

namespace GrayFactory.Tracking.Tests;

/// <summary>A store on a temporary database with a command queue, a recording journal and a manual clock.</summary>
public sealed class TrackingHarness : IAsyncDisposable
{
    /// <summary>13 December 2026, 17:52 UTC: 20:52 in the local time zone of the clock (UTC+3).</summary>
    public static readonly DateTimeOffset Start = new(2026, 12, 13, 17, 52, 0, TimeSpan.Zero);

    public TrackingHarness(RecordingJournal? journal = null)
    {
        Journal = journal ?? new RecordingJournal();
        Store = SqliteTrackingStore.Open(Database.FilePath);
        Queue = new CommandQueue(Store, Journal, Clock);
    }

    public TemporaryDatabase Database { get; } = new();

    public ManualTimeProvider Clock { get; } = new(Start, TimeZoneInfo.CreateCustomTimeZone("UTC+3", TimeSpan.FromHours(3), "UTC+3", "UTC+3"));

    public RecordingJournal Journal { get; }

    public SqliteTrackingStore Store { get; }

    public CommandQueue Queue { get; }

    /// <summary>Creates a task and claims it for <paramref name="leadName"/>; the task is then at version 2.</summary>
    public async Task<TaskRecord> CreateClaimedTaskAsync(string leadName)
    {
        CommandResult<TaskRecord> created = await Queue.SubmitAsync(new CreateTask(leadName, "Claimed task"));
        CommandResult<TaskRecord> claimed = await Queue.SubmitAsync(new ClaimTask(leadName, created.Record!.Id, created.Record.Version));
        return claimed.Record!;
    }

    public async ValueTask DisposeAsync()
    {
        await Queue.DisposeAsync();
        Database.Dispose();
    }
}
