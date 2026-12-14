namespace GrayFactory.Tracking;

/// <summary>What is wrong with an index being imported, with where it was found.</summary>
/// <param name="Line">The number of the index line, counted from 1; <c>null</c> if the problem is not in one line.</param>
/// <param name="TicketId">The ticket number as the line writes it, if it is a valid one; otherwise <c>null</c>.</param>
/// <param name="Message">What is wrong.</param>
public sealed record IndexProblem(int? Line, string? TicketId, string Message)
{
    public override string ToString() =>
        (Line is null ? string.Empty : $"line {Line}: ") + (TicketId is null ? string.Empty : $"ticket {TicketId}: ") + Message;
}
