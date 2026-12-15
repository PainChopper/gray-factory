namespace GrayFactory.Board;

/// <summary>Everything the page shows, read from the database at one moment.</summary>
/// <param name="DatabasePath">Full path of the database file the snapshot came from.</param>
/// <param name="GeneratedAt">When the snapshot was read, UTC; the page counts ages from it.</param>
/// <param name="Tasks">Tasks in all seven states, ordered by number.</param>
/// <param name="Tickets">Tickets in all five states, ordered by number.</param>
/// <param name="TicketsByTask">The ticket numbers of every task (<c>T0049</c>), under the task number as text; empty for a task without tickets.</param>
public sealed record BoardSnapshot(
    string DatabasePath,
    DateTimeOffset GeneratedAt,
    IReadOnlyList<BoardTask> Tasks,
    IReadOnlyList<BoardTicket> Tickets,
    IReadOnlyDictionary<string, IReadOnlyList<string>> TicketsByTask);
