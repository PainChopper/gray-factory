using System.Globalization;
using System.Text.RegularExpressions;
using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>
/// Reads the ticket file and the report of a ticket. Only files inside <c>MAIL/</c> of the runtime root are read, and
/// only after the ticket number is checked against the database; nothing is written.
/// </summary>
public sealed partial class TicketDocumentReader
{
    private readonly ITrackingReader _reader;
    private readonly MailPathResolver _mailPaths;

    public TicketDocumentReader(ITrackingReader reader, string runtimeRoot)
    {
        _reader = reader;
        _mailPaths = new MailPathResolver(runtimeRoot);
    }

    /// <summary>Reads the documents of <paramref name="ticketId"/>.</summary>
    /// <returns>The documents, or the reason there are none: the number is not <c>T</c> and four digits, or the database has no such ticket.</returns>
    public DocumentsResult Read(string ticketId)
    {
        if (!TicketIdPattern().IsMatch(ticketId))
        {
            return DocumentsResult.InvalidId;
        }

        TicketRecord? ticket = _reader.FindTicket(int.Parse(ticketId.AsSpan(1), CultureInfo.InvariantCulture));
        if (ticket is null)
        {
            return DocumentsResult.NotFound;
        }

        string role = ModelNames.ToText(ticket.Role);
        string? ticketFile = _mailPaths.ResolveExistingFile(ticket.TicketPath);
        string? reportFile = ReportLocator.FindReports(_mailPaths, role, ticket.TicketId).GetValueOrDefault(ticket.TicketId)?.FullName;
        // A file that is gone by the time it is read counts as missing: no flag, no path, no text.
        string? ticketText = ticketFile is null ? null : SharedFile.TryReadAllText(ticketFile);
        string? reportText = reportFile is null ? null : SharedFile.TryReadAllText(reportFile);
        return DocumentsResult.Found(new TicketDocuments(
            ticket.TicketId,
            role,
            ticket.Name,
            ModelNames.ToText(ticket.State),
            ticketText is not null,
            ticketText is null ? null : _mailPaths.RelativeToRoot(ticketFile!),
            ticketText,
            reportText is not null,
            reportText is null ? null : _mailPaths.RelativeToRoot(reportFile!),
            reportText));
    }

    [GeneratedRegex("^T[0-9]{4}$")]
    private static partial Regex TicketIdPattern();
}
