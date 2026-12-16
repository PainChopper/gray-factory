namespace GrayFactory.Tracking;

/// <summary>Lifecycle state of a ticket. <see cref="Done"/>, <see cref="Rejected"/> and <see cref="Cancelled"/> are final.</summary>
public enum TicketState
{
    New,
    InProgress,
    Done,
    Rejected,
    Cancelled,
}
