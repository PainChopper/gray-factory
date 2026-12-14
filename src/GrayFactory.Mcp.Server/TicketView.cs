using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>A ticket as the tools return it: the number as <c>T0049</c>, the role and the state in the text of the model.</summary>
public sealed record TicketView(
    string TicketId,
    int? TaskId,
    string Role,
    string Title,
    string State,
    string? Outcome,
    string? TicketPath,
    string? CreatedInSessionId,
    int Version,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static TicketView From(TicketRecord ticket) =>
        new(
            ticket.TicketId,
            ticket.TaskId,
            ModelNames.ToText(ticket.Role),
            ticket.Title,
            ModelNames.ToText(ticket.State),
            ticket.Outcome,
            ticket.TicketPath,
            ticket.CreatedInSessionId,
            ticket.Version,
            ticket.CreatedAt,
            ticket.UpdatedAt);
}
