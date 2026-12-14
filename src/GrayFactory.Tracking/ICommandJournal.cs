namespace GrayFactory.Tracking;

/// <summary>The service journal. It receives an entry for every executed and every rejected command.</summary>
public interface ICommandJournal
{
    ValueTask WriteAsync(JournalEntry entry);
}
