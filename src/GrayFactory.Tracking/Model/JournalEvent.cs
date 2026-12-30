namespace GrayFactory.Tracking;

/// <summary>What an executed command did to a task or a ticket, as the change journal records it.</summary>
public enum JournalEvent
{
    /// <summary>The task or ticket was created.</summary>
    Created,

    /// <summary>The task or ticket moved to another state.</summary>
    StateChanged,

    /// <summary>The statement of the ticket was published: the ticket got its path and moved to <see cref="TicketState.InProgress"/>.</summary>
    Published,

    /// <summary>The owner returned the task from review with a remark.</summary>
    Returned,

    /// <summary>The task got another title.</summary>
    Renamed,

    /// <summary>The task got another description.</summary>
    Described,

    /// <summary>The task was linked to another one.</summary>
    Linked,

    /// <summary>The link of the task to another one was removed.</summary>
    Unlinked,
}
