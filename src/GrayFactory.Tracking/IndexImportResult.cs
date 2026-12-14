namespace GrayFactory.Tracking;

/// <summary>The outcome of <see cref="TicketIndexImporter.Import"/>: all records of the index were stored, or nothing was and the problems say why.</summary>
public sealed record IndexImportResult
{
    private IndexImportResult(int imported, int highestNumber, IReadOnlyList<string> ticketsWithTask, IReadOnlyList<IndexProblem> problems)
    {
        Imported = imported;
        HighestNumber = highestNumber;
        TicketsWithTask = ticketsWithTask;
        Problems = problems;
    }

    /// <summary>How many tickets were stored; 0 after a rejection.</summary>
    public int Imported { get; }

    /// <summary>The highest number of the stored tickets; 0 after a rejection. The next ticket gets the number after it.</summary>
    public int HighestNumber { get; }

    /// <summary>The numbers, as <c>T0024</c>, of the stored tickets whose record named a task. The task is not stored.</summary>
    public IReadOnlyList<string> TicketsWithTask { get; }

    /// <summary>Everything that stopped the import, ordered by line; empty if the index was imported.</summary>
    public IReadOnlyList<IndexProblem> Problems { get; }

    public bool IsImported => Problems.Count == 0;

    public static IndexImportResult Succeeded(int imported, int highestNumber, IReadOnlyList<string> ticketsWithTask) =>
        new(imported, highestNumber, ticketsWithTask, []);

    public static IndexImportResult Rejected(IReadOnlyList<IndexProblem> problems) => new(0, 0, [], problems);
}
