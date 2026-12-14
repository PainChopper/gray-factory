using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>The answer of <c>get_or_create_ticket</c>: the ticket and, until its statement is published, the start of the file name.</summary>
/// <param name="Record">The ticket; after a rejection, the current ticket if the command addressed one.</param>
/// <param name="FileNamePrefix">
/// The directory and the start of the name of the statement file, relative to the runtime root; the caller appends a
/// slug and <c>.md</c>. <c>null</c> once the ticket has a path.
/// </param>
/// <param name="RejectionCode">The stable code of the rejection; <c>null</c> if the call succeeded.</param>
/// <param name="Rejection">The explanation of the rejection; <c>null</c> if the call succeeded.</param>
public sealed record IssuedTicketResponse(TicketView? Record, string? FileNamePrefix, string? RejectionCode, string? Rejection)
{
    public static IssuedTicketResponse From(CommandResult<IssuedTicket> result) =>
        new(
            result.Record is null ? null : TicketView.From(result.Record.Ticket),
            result.Record?.FileNamePrefix,
            result.RejectionCode,
            result.Rejection);
}
