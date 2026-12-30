namespace GrayFactory.Tracking;

/// <summary>
/// The read side of the tracking storage: it can look at tasks and tickets but cannot change them. Reads may run at
/// any time from any thread, while writers in this process or in others work on the same data.
/// </summary>
public interface ITrackingReader
{
    TaskRecord? FindTask(int id);

    /// <summary>Finds a task and all its links and returns in one consistent view.</summary>
    TaskWithLinks? FindTaskWithLinks(int id);

    IReadOnlyList<TaskRecord> ListTasks(TaskState state);

    /// <summary>
    /// Lists the tasks that are not closed, ordered by number: every state except <see cref="TaskState.Done"/> and
    /// <see cref="TaskState.Cancelled"/>.
    /// </summary>
    IReadOnlyList<TaskRecord> ListOpenTasks();

    TicketRecord? FindTicket(int number);

    /// <summary>
    /// Lists tickets ordered by number. Without <paramref name="role"/>, tickets of all roles; without
    /// <paramref name="state"/>, the tickets that are not closed: <see cref="TicketState.New"/> and <see cref="TicketState.InProgress"/>.
    /// </summary>
    IReadOnlyList<TicketRecord> ListTickets(TicketRole? role, TicketState? state);

    /// <summary>Lists all tickets linked to <paramref name="taskId"/>, ordered by ascending ticket number.</summary>
    IReadOnlyList<TicketRecord> ListTicketsByTask(int taskId);

    /// <summary>Finds tickets whose name contains <paramref name="fragment"/>, ignoring case in any alphabet.</summary>
    IReadOnlyList<TicketRecord> SearchTickets(string fragment);

    /// <summary>
    /// Reads all tasks, all tickets, all links between tasks, all returns and the client and session of the latest move of each task and
    /// ticket over one connection and in one transaction, so the parts agree with each other even while writers work.
    /// </summary>
    TrackingSnapshot ReadSnapshot();
}
