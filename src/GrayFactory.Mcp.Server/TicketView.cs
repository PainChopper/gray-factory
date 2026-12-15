using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>A ticket as the tools return it: the number as <c>T0049</c>, the role and the state in the text of the model.</summary>
public sealed record TicketView(
    string TicketId,
    int? TaskId,
    string Role,
    string Name,
    string State,
    string? Outcome,
    string? TicketPath,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? CreatedByClient,
    string? CreatedInSessionId)
{
    public static TicketView From(TicketRecord ticket) =>
        new(
            ticket.TicketId,
            ticket.TaskId,
            ModelNames.ToText(ticket.Role),
            ticket.Name,
            ModelNames.ToText(ticket.State),
            ticket.Outcome,
            ticket.TicketPath,
            ticket.CreatedAt,
            ticket.UpdatedAt,
            ticket.CreatedByClient,
            ticket.CreatedInSessionId);
}
