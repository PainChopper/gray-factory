using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>
/// Loads the history of the old ticket index <c>00_STATE.md</c>, with the tasks it names, into an empty store, once, when a project moves to
/// the server: every ticket keeps its number, so the numbering goes on after the highest one. Everything is stored in
/// one transaction or nothing is, and all the problems of the index are reported together.
/// </summary>
/// <remarks>
/// The role, the state and the number come from the record. The ticket file is found in <c>MAIL/&lt;ROLE&gt;/IN/</c>
/// by the start of its name <c>&lt;TicketId&gt;_</c>; the name of the ticket and its creation time (local time, as
/// the server writes it) come from the file name, and its path from the position of the file. A new ticket stays
/// without a path, as the schema requires; the path the server computes for it is the path of its file. The text of a
/// record in <c>History</c> becomes the outcome. Each different non-empty task field, compared exactly, becomes one
/// task titled with it, and its tickets belong to it; missing, empty and <c>-</c> fields share a separate migration task. A task is
/// <see cref="TaskState.InProgress"/> while any of its tickets is not closed and <see cref="TaskState.Done"/>
/// otherwise; it is created when its earliest ticket was, the tasks are numbered by that time and then by the lowest
/// ticket number. Each stored task and ticket gets one journal line of creation in the state it was stored in,
/// without a session.
/// </remarks>
public sealed class TicketIndexImporter
{
    private const int HighestNumber = 9999;
    private const string NoTask = "-";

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

            Dictionary<string, int> taskIds = StoreTasks(transaction, records, now);
            foreach ((IndexEntry entry, TicketRecord ticket) in records.OrderBy(record => record.Ticket.Number))
            {
                TicketRecord stored = ticket with { TaskId = taskIds[TaskKey(entry)] };
                transaction.InsertNumberedTicket(stored);
                transaction.AppendJournalLine(null, null, JournalEvent.Created, null, stored);
            }

            return IndexImportResult.Succeeded(records.Count, records.Max(record => record.Ticket.Number), taskIds.Count);
        });
    }

    /// <summary>Stores a task for each different task field, in the order of its numbers, and gives the number of each by its field.</summary>
    private static Dictionary<string, int> StoreTasks(
        ITrackingTransaction transaction, List<(IndexEntry Entry, TicketRecord Ticket)> records, DateTimeOffset now)
    {
        Dictionary<string, int> taskIds = [];
        IEnumerable<IGrouping<string, (IndexEntry Entry, TicketRecord Ticket)>> groups = records
            .GroupBy(record => TaskKey(record.Entry), StringComparer.Ordinal)
            .OrderBy(group => group.Min(record => record.Ticket.CreatedAt))
            .ThenBy(group => group.Min(record => record.Ticket.Number));
        foreach (IGrouping<string, (IndexEntry Entry, TicketRecord Ticket)> group in groups)
        {
            TaskState state = group.Any(record => record.Ticket.State is TicketState.New or TicketState.InProgress) ? TaskState.InProgress : TaskState.Done;
            string title = group.Key.Length == 0 ? MigrationTitle(records) : group.Key;
            TaskRecord task = transaction.InsertTask(
                new TaskRecord(0, null, title, null, state, group.Min(record => record.Ticket.CreatedAt), now, null, null, null));
            transaction.AppendJournalLine(null, null, JournalEvent.Created, null, task);
            taskIds.Add(group.Key, task.Id);
        }

        return taskIds;
    }

    private static string TaskKey(IndexEntry entry) => entry.Task == NoTask ? string.Empty : entry.Task;

    private static string MigrationTitle(List<(IndexEntry Entry, TicketRecord Ticket)> records)
    {
        const string title = "Тикеты до миграции";
        HashSet<string> titles = records.Select(record => record.Entry.Task).ToHashSet(StringComparer.Ordinal);
        string candidate = title;
        for (int suffix = 2; titles.Contains(candidate); suffix++)
        {
            candidate = $"{title} ({suffix})";
        }

        return candidate;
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
        return new TicketRecord(number, 0, role, name, state, outcome, path, createdAt, now, null, null);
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
    /// Finds a number that repeats and two tickets that are not closed with one name in one task, which the unique
    /// index of the schema would refuse; records without a task count as one task, the migration one. The later line
    /// of the two is the problem.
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

        Dictionary<(string Task, string Name), TicketRecord> openByName = [];
        foreach ((IndexEntry entry, TicketRecord ticket) in records.Where(record => record.Ticket.State is TicketState.New or TicketState.InProgress))
        {
            string task = TaskKey(entry);
            if (!openByName.TryAdd((task, ticket.Name), ticket))
            {
                string inTask = task.Length > 0 ? $" in the task '{task}'" : string.Empty;
                problems.Add(new IndexProblem(
                    entry.Line, ticket.TicketId, $"the ticket is not closed and has the name '{ticket.Name}', like the ticket {openByName[(task, ticket.Name)].TicketId}, which is not closed either{inTask}."));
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
