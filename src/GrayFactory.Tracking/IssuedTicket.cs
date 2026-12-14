namespace GrayFactory.Tracking;

/// <summary>A ticket as <see cref="GetOrCreateTicket"/> returns it.</summary>
/// <param name="Ticket">The stored ticket.</param>
/// <param name="FileNamePrefix">
/// While the statement is not published: the directory and the start of the name its file must have, relative to
/// the runtime root, as <c>MAIL/&lt;ROLE&gt;/IN/&lt;TicketId&gt;_&lt;YYYYMMDD-HHMM&gt;_&lt;ROLE&gt;_</c> with the
/// creation time in local time. The caller appends a slug and <c>.md</c>. <c>null</c> once the ticket has a path.
/// </param>
public sealed record IssuedTicket(TicketRecord Ticket, string? FileNamePrefix);
