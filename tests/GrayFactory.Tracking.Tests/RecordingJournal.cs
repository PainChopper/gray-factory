using System.Collections.Concurrent;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// A journal that keeps its entries in memory. <paramref name="beforeWrite"/> runs before each entry is kept:
/// a test uses it to hold the writer or to make the write fail.
/// </summary>
public sealed class RecordingJournal(Func<JournalEntry, Task>? beforeWrite = null) : ICommandJournal
{
    private readonly ConcurrentQueue<JournalEntry> _entries = new();

    public IReadOnlyList<JournalEntry> Entries => [.. _entries];

    public async ValueTask WriteAsync(JournalEntry entry)
    {
        if (beforeWrite is not null)
        {
            await beforeWrite(entry);
        }

        _entries.Enqueue(entry);
    }
}
