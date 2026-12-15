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
    private const string ReportSuffix = "_report.md";

    private readonly ITrackingReader _reader;
    private readonly string _runtimeRoot;
    private readonly string _mailRoot;

    public TicketDocumentReader(ITrackingReader reader, string runtimeRoot)
    {
        _reader = reader;
        _runtimeRoot = Path.GetFullPath(runtimeRoot);
        _mailRoot = Path.TrimEndingDirectorySeparator(Path.Combine(_runtimeRoot, "MAIL"));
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
        string? ticketFile = ticket.TicketPath is null ? null : ResolveInsideMail(ticket.TicketPath);
        string? reportFile = FindReport(ticket.TicketId, role);
        return DocumentsResult.Found(new TicketDocuments(
            ticket.TicketId,
            role,
            ticket.Name,
            ModelNames.ToText(ticket.State),
            ticketFile is not null,
            ticketFile is null ? null : RelativeToRoot(ticketFile),
            ticketFile is null ? null : File.ReadAllText(ticketFile),
            reportFile is not null,
            reportFile is null ? null : RelativeToRoot(reportFile),
            reportFile is null ? null : File.ReadAllText(reportFile)));
    }

    /// <summary>The newest <c>MAIL/&lt;ROLE&gt;/OUT/&lt;TicketId&gt;_*_&lt;ROLE&gt;_*_report.md</c>; the time in its name is its own.</summary>
    private string? FindReport(string ticketId, string role)
    {
        string directory = Path.Combine(_mailRoot, role, "OUT");
        if (!Directory.Exists(directory))
        {
            return null;
        }

        return Directory.EnumerateFiles(directory, $"{ticketId}_*{ReportSuffix}")
            .Where(file => Path.GetFileName(file).Contains($"_{role}_", StringComparison.Ordinal))
            .Select(ResolveInsideMail)
            .OfType<string>()
            .OrderBy(file => file, StringComparer.Ordinal)
            .LastOrDefault();
    }

    /// <summary>The full path of an existing file under <c>MAIL/</c>; <c>null</c> if the file is missing or lies elsewhere.</summary>
    private string? ResolveInsideMail(string path)
    {
        string full = Path.GetFullPath(Path.Combine(_runtimeRoot, path));
        StringComparison comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        bool inside = full.StartsWith(_mailRoot + Path.DirectorySeparatorChar, comparison);
        return inside && File.Exists(full) ? full : null;
    }

    private string RelativeToRoot(string fullPath) => Path.GetRelativePath(_runtimeRoot, fullPath).Replace('\\', '/');

    [GeneratedRegex("^T[0-9]{4}$")]
    private static partial Regex TicketIdPattern();
}
