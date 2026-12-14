namespace GrayFactory.Tracking;

/// <summary>What an executed command did to a task or a ticket, as the change journal records it.</summary>
public enum JournalEvent
{
    /// <summary>The task or ticket was created.</summary>
    Created,

    /// <summary>A session claimed the task: it got the session hash and moved to <see cref="TaskState.InProgress"/>.</summary>
    Claimed,

    /// <summary>The task or ticket moved to another state.</summary>
    StateChanged,

    /// <summary>The statement of the ticket was published: the ticket got its path and moved to <see cref="TicketState.InProgress"/>.</summary>
    Published,
}
