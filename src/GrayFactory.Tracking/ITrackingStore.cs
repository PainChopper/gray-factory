namespace GrayFactory.Tracking;

/// <summary>
/// Persistent storage of tasks, tickets and the journal of their changes. Reads and writes may run at any time from
/// any thread, and other stores, in this process or in others, may work on the same data: writers wait for each other.
/// </summary>
public interface ITrackingStore
{
    TaskRecord? FindTask(int id);

    IReadOnlyList<TaskRecord> ListTasks(TaskState state);

    TicketRecord? FindTicket(int number);

    IReadOnlyList<TicketRecord> ListTickets(TicketRole role, TicketState state);

    /// <summary>Lists all tickets linked to <paramref name="taskId"/>, ordered by ascending ticket number.</summary>
    IReadOnlyList<TicketRecord> ListTicketsByTask(int taskId);

    /// <summary>Finds tickets whose title contains <paramref name="fragment"/>, ignoring case in any alphabet.</summary>
    IReadOnlyList<TicketRecord> SearchTickets(string fragment);

    /// <summary>
    /// Runs <paramref name="change"/> in one write transaction and returns its result. No other writer comes in
    /// between, so what the change reads stays current until it ends. Everything it wrote is committed when it
    /// returns and rolled back when it throws; the exception then reaches the caller.
    /// </summary>
    TResult Write<TResult>(Func<ITrackingTransaction, TResult> change);
}
