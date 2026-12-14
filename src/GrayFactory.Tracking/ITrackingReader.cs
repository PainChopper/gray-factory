namespace GrayFactory.Tracking;

/// <summary>
/// The read side of the tracking storage: it can look at tasks and tickets but cannot change them. Reads may run at
/// any time from any thread, while writers in this process or in others work on the same data.
/// </summary>
public interface ITrackingReader
{
    TaskRecord? FindTask(int id);

    IReadOnlyList<TaskRecord> ListTasks(TaskState state);

    TicketRecord? FindTicket(int number);

    IReadOnlyList<TicketRecord> ListTickets(TicketRole role, TicketState state);

    /// <summary>Lists all tickets linked to <paramref name="taskId"/>, ordered by ascending ticket number.</summary>
    IReadOnlyList<TicketRecord> ListTicketsByTask(int taskId);

    /// <summary>Finds tickets whose title contains <paramref name="fragment"/>, ignoring case in any alphabet.</summary>
    IReadOnlyList<TicketRecord> SearchTickets(string fragment);
}
