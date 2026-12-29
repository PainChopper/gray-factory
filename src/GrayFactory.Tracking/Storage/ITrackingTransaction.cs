namespace GrayFactory.Tracking;

/// <summary>
/// One write transaction of an <see cref="ITrackingStore"/>: its reads see the changes it has made, and its
/// changes, journal lines included, are stored all together or not at all. Valid only inside
/// <see cref="ITrackingStore.Write{TResult}"/>.
/// </summary>
public interface ITrackingTransaction
{
    TaskRecord? FindTask(int id);

    /// <summary>Finds a task and all its links.</summary>
    TaskWithLinks? FindTaskWithLinks(int id);

    /// <summary>Lists all links between tasks.</summary>
    IReadOnlyList<TaskLink> ListTaskLinks();

    /// <summary>
    /// Finds the task whose title is exactly <paramref name="title"/>, case included, among the tasks that are not
    /// closed: every state except <see cref="TaskState.Done"/> and <see cref="TaskState.Cancelled"/>.
    /// </summary>
    TaskRecord? FindOpenTaskByTitle(string title);

    TicketRecord? FindTicket(int number);

    /// <summary>
    /// Finds the ticket of <paramref name="taskId"/>, whose name is
    /// exactly <paramref name="name"/>, case included, among the tickets that are not closed:
    /// <see cref="TicketState.New"/> and <see cref="TicketState.InProgress"/>.
    /// </summary>
    TicketRecord? FindOpenTicketByName(int taskId, string name);

    /// <summary>Tells whether the store holds no task and no ticket.</summary>
    bool IsEmpty();

    /// <summary>
    /// Stores a ticket under the number it already has, <see cref="TicketRecord.Number"/> of the argument, instead of
    /// the next number of the store. The numbers the store issues afterwards continue after the highest number it holds.
    /// </summary>
    void InsertNumberedTicket(TicketRecord ticket);

    /// <summary>Stores a new task and returns it with the number the store issued; <see cref="TaskRecord.Id"/> of the argument is ignored.</summary>
    TaskRecord InsertTask(TaskRecord task);

    /// <summary>Stores a new ticket and returns it with the number the store issued; <see cref="TicketRecord.Number"/> of the argument is ignored.</summary>
    TicketRecord InsertTicket(TicketRecord ticket);

    /// <summary>
    /// Writes only the state, claiming session, claiming client and update time of the task <paramref name="id"/>.
    /// </summary>
    void UpdateTaskState(int id, TaskState state, string? claimedInSessionId, string? claimedByClient, DateTimeOffset updatedAt);

    /// <summary>Writes only the title of the task <paramref name="id"/>; its update time is left as it is.</summary>
    void UpdateTaskTitle(int id, string title);

    /// <summary>Writes only the description of the task <paramref name="id"/>; its update time is left as it is.</summary>
    void UpdateTaskDescription(int id, string description);

    void InsertTaskLink(TaskLink link);

    void DeleteTaskLink(TaskLink link);

    /// <summary>Writes only the state, outcome, path and update time of the ticket <paramref name="number"/>.</summary>
    void UpdateTicketState(int number, TicketState state, string? outcome, string? ticketPath, DateTimeOffset updatedAt);

    /// <summary>
    /// Appends the journal line of a change to a task. The line is timed by <see cref="TaskRecord.UpdatedAt"/>
    /// of <paramref name="after"/>.
    /// </summary>
    /// <param name="sessionId">The session the command came from; <c>null</c> if unknown.</param>
    /// <param name="client">The client slug the command came from; <c>null</c> if unknown.</param>
    /// <param name="journalEvent">What the command did.</param>
    /// <param name="before">The task before the change; <c>null</c> for a new task.</param>
    /// <param name="after">The task after the change.</param>
    void AppendJournalLine(string? sessionId, string? client, JournalEvent journalEvent, TaskRecord? before, TaskRecord after);

    /// <summary>
    /// Appends the journal line of a change to a ticket. The line is timed by <see cref="TicketRecord.UpdatedAt"/>
    /// of <paramref name="after"/>.
    /// </summary>
    /// <param name="sessionId">The session the command came from; <c>null</c> if unknown.</param>
    /// <param name="client">The client slug the command came from; <c>null</c> if unknown.</param>
    /// <param name="journalEvent">What the command did.</param>
    /// <param name="before">The ticket before the change; <c>null</c> for a new ticket.</param>
    /// <param name="after">The ticket after the change.</param>
    void AppendJournalLine(string? sessionId, string? client, JournalEvent journalEvent, TicketRecord? before, TicketRecord after);
}
