using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>A ticket in the snapshot: the number as <c>T0049</c>, the role and the state in the text of the model.</summary>
public sealed record BoardTicket(
    string TicketId,
    int TaskId,
    string Role,
    string Name,
    string State,
    string? Outcome,
    string? TicketPath,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? CreatedByClient = null,
    string? CreatedInSessionId = null,
    string? LastMovedByClient = null,
    string? LastMovedInSessionId = null,
    bool HasBlocked = false,
    bool HasOutOfScope = false)
{
    public static BoardTicket From(TicketRecord ticket, EntityLastActivity? lastActivity = null, ReportSections sections = default) =>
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
            ticket.CreatedInSessionId,
            lastActivity?.Client,
            lastActivity?.SessionId,
            sections.HasBlocked,
            sections.HasOutOfScope);
}
