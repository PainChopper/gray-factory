namespace GrayFactory.Tracking;

/// <summary>
/// One write transaction of an <see cref="ITrackingStore"/>: its reads see the changes it has made, and its
/// changes, journal lines included, are stored all together or not at all. Valid only inside
/// <see cref="ITrackingStore.Write{TResult}"/>.
/// </summary>
public interface ITrackingTransaction
{
    TaskRecord? FindTask(int id);

    /// <summary>Finds the task whose title is exactly <paramref name="title"/>, case included.</summary>
    TaskRecord? FindTaskByTitle(string title);

    TaskRecord? FindTaskByExternalId(string externalId);

    TicketRecord? FindTicket(int number);

    /// <summary>
    /// Finds the ticket of <paramref name="taskId"/>, or the ticket without a task if it is <c>null</c>, whose title
    /// is exactly <paramref name="title"/>, case included.
    /// </summary>
    TicketRecord? FindTicketByTitle(int? taskId, string title);

    /// <summary>Returns the highest ticket number ever issued, even if that ticket is gone, or 0 if none was issued.</summary>
    int ReadLastTicketNumber();

    /// <summary>Stores a new task and returns it with the number the store issued; <see cref="TaskRecord.Id"/> of the argument is ignored.</summary>
    TaskRecord InsertTask(TaskRecord task);

    /// <summary>Stores a new ticket under its own <see cref="TicketRecord.Number"/>.</summary>
    void InsertTicket(TicketRecord ticket);

    /// <summary>
    /// Writes the claiming session, state, version and update time of <paramref name="task"/> if the stored version is still
    /// <paramref name="expectedVersion"/>; returns <c>false</c> otherwise.
    /// </summary>
    bool UpdateTask(TaskRecord task, int expectedVersion);

    /// <summary>
    /// Writes the state, outcome, path, version and update time of <paramref name="ticket"/> if the stored version is
    /// still <paramref name="expectedVersion"/>; returns <c>false</c> otherwise.
    /// </summary>
    bool UpdateTicket(TicketRecord ticket, int expectedVersion);

    /// <summary>
    /// Appends the journal line of a change to a task. The line is timed by <see cref="TaskRecord.UpdatedAt"/>
    /// of <paramref name="after"/>.
    /// </summary>
    /// <param name="sessionId">The session the command came from; <c>null</c> if unknown.</param>
    /// <param name="journalEvent">What the command did.</param>
    /// <param name="before">The task before the change; <c>null</c> for a new task.</param>
    /// <param name="after">The task after the change.</param>
    void AppendJournalLine(string? sessionId, JournalEvent journalEvent, TaskRecord? before, TaskRecord after);

    /// <summary>
    /// Appends the journal line of a change to a ticket. The line is timed by <see cref="TicketRecord.UpdatedAt"/>
    /// of <paramref name="after"/>.
    /// </summary>
    /// <param name="sessionId">The session the command came from; <c>null</c> if unknown.</param>
    /// <param name="journalEvent">What the command did.</param>
    /// <param name="before">The ticket before the change; <c>null</c> for a new ticket.</param>
    /// <param name="after">The ticket after the change.</param>
    void AppendJournalLine(string? sessionId, JournalEvent journalEvent, TicketRecord? before, TicketRecord after);
}
