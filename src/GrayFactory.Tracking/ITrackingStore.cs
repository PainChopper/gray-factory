namespace GrayFactory.Tracking;

/// <summary>
/// Persistent storage of tasks and tickets. Reads may run at any time from any thread;
/// writes come only from the single writer of <see cref="CommandQueue"/>.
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

    /// <summary>Returns the highest ticket number ever issued, even if that ticket is gone, or 0 if none was issued.</summary>
    int ReadLastTicketNumber();

    /// <summary>Stores a new task and returns it with the number the store issued; <see cref="TaskRecord.Id"/> of the argument is ignored.</summary>
    TaskRecord InsertTask(TaskRecord task);

    /// <summary>Stores a new ticket under its own <see cref="TicketRecord.Number"/>.</summary>
    void InsertTicket(TicketRecord ticket);

    /// <summary>
    /// Writes the lead, state, version and update time of <paramref name="task"/> if the stored version is still
    /// <paramref name="expectedVersion"/>; returns <c>false</c> otherwise.
    /// </summary>
    bool UpdateTask(TaskRecord task, int expectedVersion);

    /// <summary>
    /// Writes the state, outcome, version and update time of <paramref name="ticket"/> if the stored version is still
    /// <paramref name="expectedVersion"/>; returns <c>false</c> otherwise.
    /// </summary>
    bool UpdateTicket(TicketRecord ticket, int expectedVersion);
}
