using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>The answer of <c>get_or_create_ticket</c>: the ticket and the path of its file.</summary>
/// <param name="Record">The ticket; after a rejection, the current ticket if the command addressed one.</param>
/// <param name="TicketPath">
/// The full path of the ticket file relative to the runtime root: the path the statement must be written to while the
/// ticket is not published, the registered path afterwards. <c>null</c> after a rejection that addressed no ticket.
/// </param>
/// <param name="RejectionCode">The stable code of the rejection; <c>null</c> if the call succeeded.</param>
/// <param name="Rejection">The explanation of the rejection; <c>null</c> if the call succeeded.</param>
public sealed record IssuedTicketResponse(TicketView? Record, string? TicketPath, string? RejectionCode, string? Rejection)
{
    public static IssuedTicketResponse From(CommandResult<IssuedTicket> result) =>
        new(
            result.Record is null ? null : TicketView.From(result.Record.Ticket),
            result.Record?.TicketPath,
            result.RejectionCode,
            result.Rejection);
}
