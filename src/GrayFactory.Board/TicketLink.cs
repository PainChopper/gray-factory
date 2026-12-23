namespace GrayFactory.Board;

/// <summary>A directed mention from a referenced ticket to the ticket whose statement mentions it.</summary>
/// <param name="From">The referenced ticket number (<c>Txxxx</c>).</param>
/// <param name="To">The ticket number whose statement mentions <paramref name="From"/>.</param>
/// <param name="Strength"><c>"strong"</c> if mentioned in a primary section; otherwise <c>"weak"</c>.</param>
/// <param name="Direction"><c>"back"</c> when <paramref name="From"/> precedes <paramref name="To"/>; <c>"forward"</c> when it follows.</param>
/// <param name="Sections">Deduplicated section names of <paramref name="To"/> where <paramref name="From"/> appeared.</param>
/// <param name="Mutual">
/// Each of the two tickets names the other in its <c>RequiredReads</c>: a real dependency cycle. A line that also names the
/// ticket's own number is a shared list of a batch and does not count.
/// </param>
public sealed record TicketLink(
    string From,
    string To,
    string Strength,
    string Direction,
    IReadOnlyList<string> Sections,
    bool Mutual = false);
