namespace GrayFactory.Tracking;

/// <summary>Rules about a <see cref="TicketState"/>.</summary>
public static class TicketStateExtensions
{
    /// <summary>
    /// Tells whether a ticket in <paramref name="state"/> is closed. The queries and the unique index of the store list
    /// the states that are not closed in their SQL.
    /// </summary>
    public static bool IsClosed(this TicketState state) => state is TicketState.Done or TicketState.Rejected or TicketState.Cancelled;
}
