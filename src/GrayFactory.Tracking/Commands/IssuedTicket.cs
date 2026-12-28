namespace GrayFactory.Tracking;

/// <summary>A ticket as <see cref="GetOrCreateTicket"/> returns it.</summary>
/// <param name="Ticket">The stored ticket.</param>
/// <param name="TicketPath">
/// The path of the ticket file relative to the runtime root, as <c>MAIL/&lt;ROLE&gt;/IN/&lt;TicketId&gt;_&lt;YYYYMMDD-HHMM&gt;_&lt;ROLE&gt;_&lt;name&gt;.md</c>
/// with the creation time in local time. For a ticket that is not published yet, the path the file must be written
/// to; for a published one, the registered path.
/// </param>
public sealed record IssuedTicket(TicketRecord Ticket, string TicketPath);
