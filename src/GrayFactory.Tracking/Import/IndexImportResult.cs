namespace GrayFactory.Tracking;

/// <summary>The outcome of <see cref="TicketIndexImporter.Import"/>: all records of the index were stored, or nothing was and the problems say why.</summary>
public sealed record IndexImportResult
{
    private IndexImportResult(int imported, int highestNumber, int tasksCreated, IReadOnlyList<IndexProblem> problems)
    {
        Imported = imported;
        HighestNumber = highestNumber;
        TasksCreated = tasksCreated;
        Problems = problems;
    }

    /// <summary>How many tickets were stored; 0 after a rejection.</summary>
    public int Imported { get; }

    /// <summary>The highest number of the stored tickets; 0 after a rejection. The next ticket gets the number after it.</summary>
    public int HighestNumber { get; }

    /// <summary>How many tasks were created for the stored tickets, one for each different task named in the index; 0 after a rejection.</summary>
    public int TasksCreated { get; }

    /// <summary>Everything that stopped the import, ordered by line; empty if the index was imported.</summary>
    public IReadOnlyList<IndexProblem> Problems { get; }

    public bool IsImported => Problems.Count == 0;

    public static IndexImportResult Succeeded(int imported, int highestNumber, int tasksCreated) =>
        new(imported, highestNumber, tasksCreated, []);

    public static IndexImportResult Rejected(IReadOnlyList<IndexProblem> problems) => new(0, 0, 0, problems);
}
