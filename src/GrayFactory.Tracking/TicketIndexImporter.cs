using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>
/// Loads the history of the old ticket index <c>00_STATE.md</c> into an empty store, once, when a project moves to
/// the server: every record keeps its number, so the numbering goes on after the highest one. Everything is stored in
/// one transaction or nothing is, and all the problems of the index are reported together.
/// </summary>
/// <remarks>
/// The role, the state and the number come from the record. The ticket file is found in <c>MAIL/&lt;ROLE&gt;/IN/</c>
/// by the start of its name <c>&lt;TicketId&gt;_</c>; the name of the ticket and its creation time (local time, as
/// the server writes it) come from the file name, and its path from the position of the file. A new ticket stays
/// without a path, as the schema requires; the path the server computes for it is the path of its file. The text of a
/// record in <c>History</c> becomes the outcome. Tickets are stored without a task: the task field of a record is
/// not kept. Each stored ticket gets one journal line of creation in the state it was stored in, without a session.
/// </remarks>
public sealed class TicketIndexImporter
{
    private const int HighestNumber = 9999;

    private readonly ITrackingStore _store;
    private readonly TimeProvider _timeProvider;
    private readonly string _runtimeRoot;

    /// <param name="store">The store to load the tickets into.</param>
    /// <param name="timeProvider">The clock for the time of the import and the local time zone of ticket file names.</param>
    /// <param name="runtimeRoot">The runtime directory with <c>MAIL/&lt;ROLE&gt;/IN/</c>; ticket paths are relative to it.</param>
    /// <exception cref="DirectoryNotFoundException">The runtime directory does not exist.</exception>
    public TicketIndexImporter(ITrackingStore store, TimeProvider timeProvider, string runtimeRoot)
    {
        ArgumentNullException.ThrowIfNull(store);
        ArgumentNullException.ThrowIfNull(timeProvider);
        ArgumentException.ThrowIfNullOrWhiteSpace(runtimeRoot);
        string fullRoot = Path.GetFullPath(runtimeRoot);
        if (!Directory.Exists(fullRoot))
        {
            throw new DirectoryNotFoundException($"The runtime root '{fullRoot}' does not exist.");
        }

        _store = store;
        _timeProvider = timeProvider;
        _runtimeRoot = fullRoot;
    }

    /// <summary>
    /// Loads the records of <paramref name="indexText"/>, the text of the index file, or rejects the whole index.
    /// If the store fails to write, its exception reaches the caller and nothing is stored.
    /// </summary>
    public IndexImportResult Import(string indexText)
    {
        ArgumentNullException.ThrowIfNull(indexText);
        List<IndexProblem> problems = [];
        List<IndexEntry> entries = TicketIndexParser.Parse(indexText, problems);
        if (entries.Count == 0 && problems.Count == 0)
        {
            problems.Add(new IndexProblem(null, null, "the index has no ticket records in its Active and History sections."));
        }

        DateTimeOffset now = _timeProvider.GetUtcNow();
        List<(IndexEntry Entry, TicketRecord Ticket)> records = [];
        foreach (IndexEntry entry in entries)
        {
            if (ToTicket(entry, now, problems) is TicketRecord ticket)
            {
                records.Add((entry, ticket));
            }
        }

        CheckUniqueness(entries, records, problems);

        return _store.Write(transaction =>
        {
            List<IndexProblem> found = [.. problems];
            if (!transaction.IsEmpty())
            {
                found.Add(new IndexProblem(null, null, "the database is not empty: tickets are loaded only into a database with no tasks and no tickets."));
            }

            if (found.Count > 0)
            {
                return IndexImportResult.Rejected([.. found.OrderBy(problem => problem.Line ?? 0)]);
            }

            foreach (TicketRecord ticket in records.Select(record => record.Ticket).OrderBy(ticket => ticket.Number))
            {
                transaction.InsertNumberedTicket(ticket);
                transaction.AppendJournalLine(null, JournalEvent.Created, null, ticket);
            }

            return IndexImportResult.Succeeded(
                records.Count,
                records.Max(record => record.Ticket.Number),
                [.. records.Where(record => record.Entry.Task.Length > 0).Select(record => record.Ticket.TicketId).Order(StringComparer.Ordinal)]);
        });
    }

    /// <summary>Builds the ticket of a record; adds a problem for everything wrong in it and then gives no ticket.</summary>
    private TicketRecord? ToTicket(IndexEntry entry, DateTimeOffset now, List<IndexProblem> problems)
    {
        bool validNumber = TryParseNumber(entry.TicketId, out int number);
        string? ticketId = validNumber ? entry.TicketId : null;
        if (!validNumber)
        {
            problems.Add(new IndexProblem(entry.Line, null, $"'{entry.TicketId}' is not a ticket number: expected T and four digits, from T0001 to T{HighestNumber}."));
        }

        bool validRole = ModelNames.TryParseTicketRole(entry.Role, out TicketRole role);
        if (!validRole)
        {
            problems.Add(new IndexProblem(entry.Line, ticketId, $"unknown role '{entry.Role}'."));
        }

        bool validState = ModelNames.TryParseTicketState(entry.State, out TicketState state);
        if (!validState)
        {
            problems.Add(new IndexProblem(entry.Line, ticketId, $"unknown ticket state '{entry.State}'."));
        }

        if (!validNumber || !validRole || FindFile(entry, role, problems) is not string fileName)
        {
            return null;
        }

        if (TicketFileName.TryRead(fileName, entry.TicketId, role, _timeProvider.LocalTimeZone, out DateTimeOffset createdAt, out string name) is string problem)
        {
            problems.Add(new IndexProblem(entry.Line, entry.TicketId, problem));
            return null;
        }

        if (!validState)
        {
            return null;
        }

        string? outcome = entry.Section == IndexSection.History && entry.Text.Length > 0 ? entry.Text : null;
        string? path = state == TicketState.New ? null : $"MAIL/{ModelNames.ToText(role)}/IN/{fileName}";
        return new TicketRecord(number, null, role, name, state, outcome, path, createdAt, now);
    }

    /// <summary>The name of the only file of the ticket in <c>MAIL/&lt;ROLE&gt;/IN/</c>; adds a problem and gives <c>null</c> if there is none or several.</summary>
    private string? FindFile(IndexEntry entry, TicketRole role, List<IndexProblem> problems)
    {
        string directory = $"MAIL/{ModelNames.ToText(role)}/IN";
        string start = $"{entry.TicketId}_";
        string fullDirectory = Path.Combine(_runtimeRoot, directory);
        string[] matches = Directory.Exists(fullDirectory)
            ? [.. Directory.EnumerateFiles(fullDirectory, $"{start}*")
                .Select(path => Path.GetFileName(path))
                .Where(fileName => fileName.StartsWith(start, StringComparison.Ordinal))
                .Order(StringComparer.Ordinal)]
            : [];
        switch (matches.Length)
        {
            case 1:
                return matches[0];
            case 0:
                problems.Add(new IndexProblem(entry.Line, entry.TicketId, $"there is no file starting with '{start}' in {directory}/."));
                return null;
            default:
                problems.Add(new IndexProblem(
                    entry.Line, entry.TicketId, $"{matches.Length} files start with '{start}' in {directory}/: {string.Join(", ", matches)}."));
                return null;
        }
    }

    /// <summary>
    /// Finds a number that repeats and two tickets that are not closed with one name, which the unique indexes of
    /// the schema would refuse. The later line of the two is the problem.
    /// </summary>
    private static void CheckUniqueness(
        List<IndexEntry> entries, List<(IndexEntry Entry, TicketRecord Ticket)> records, List<IndexProblem> problems)
    {
        Dictionary<string, int> lineOfNumber = [];
        foreach (IndexEntry entry in entries.Where(entry => TryParseNumber(entry.TicketId, out _)))
        {
            if (!lineOfNumber.TryAdd(entry.TicketId, entry.Line))
            {
                problems.Add(new IndexProblem(entry.Line, entry.TicketId, $"the number is already used on line {lineOfNumber[entry.TicketId]}."));
            }
        }

        Dictionary<string, TicketRecord> openByName = [];
        foreach ((IndexEntry entry, TicketRecord ticket) in records.Where(record => record.Ticket.State is TicketState.New or TicketState.InProgress))
        {
            if (!openByName.TryAdd(ticket.Name, ticket))
            {
                problems.Add(new IndexProblem(
                    entry.Line, ticket.TicketId, $"the ticket is not closed and has the name '{ticket.Name}', like the ticket {openByName[ticket.Name].TicketId}, which is not closed either."));
            }
        }
    }

    private static bool TryParseNumber(string text, out int number)
    {
        number = 0;
        return text.Length == "T0000".Length
            && text[0] == 'T'
            && int.TryParse(text.AsSpan(1), NumberStyles.None, CultureInfo.InvariantCulture, out number)
            && number is >= 1 and <= HighestNumber;
    }
}
