using System.Collections.Concurrent;
using GrayFactory.Tracking;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace GrayFactory.Board;

/// <summary>
/// The filled report sections of every ticket. Each role's report directory is listed once per call, and a report is
/// read again only when its path, timestamp or length changed.
/// </summary>
public sealed class ReportSectionIndex(string runtimeRoot, ILogger<ReportSectionIndex>? logger = null)
{
    private readonly MailPathResolver _mailPaths = new(runtimeRoot);
    private readonly ILogger<ReportSectionIndex> _logger = logger ?? NullLogger<ReportSectionIndex>.Instance;
    private readonly ConcurrentDictionary<string, CachedSections> _cache = new(StringComparer.Ordinal);

    /// <summary>Returns the sections by ticket number; a ticket without a report is absent.</summary>
    public IReadOnlyDictionary<string, ReportSections> Read(IReadOnlyList<TicketRecord> tickets)
    {
        ArgumentNullException.ThrowIfNull(tickets);

        Dictionary<string, ReportSections> result = new(tickets.Count, StringComparer.Ordinal);
        HashSet<string> seenPaths = new(StringComparer.Ordinal);
        foreach (IGrouping<TicketRole, TicketRecord> byRole in tickets.GroupBy(ticket => ticket.Role))
        {
            IReadOnlyDictionary<string, FileInfo> reports = ReportLocator.FindReports(_mailPaths, ModelNames.ToText(byRole.Key));
            foreach (TicketRecord ticket in byRole)
            {
                if (reports.TryGetValue(ticket.TicketId, out FileInfo? report))
                {
                    seenPaths.Add(report.FullName);
                    result[ticket.TicketId] = ReadSections(report);
                }
            }
        }

        foreach (string cachedPath in _cache.Keys)
        {
            if (!seenPaths.Contains(cachedPath))
            {
                _cache.TryRemove(cachedPath, out _);
            }
        }

        return result;
    }

    private ReportSections ReadSections(FileInfo report)
    {
        _cache.TryGetValue(report.FullName, out CachedSections? cached);
        try
        {
            DateTime lastWriteUtc = report.LastWriteTimeUtc;
            long length = report.Length;
            if (cached is not null && cached.LastWriteTimeUtc == lastWriteUtc && cached.Length == length)
            {
                return cached.Sections;
            }

            using FileStream stream = new(
                report.FullName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            using StreamReader reader = new(stream);
            List<string> lines = [];
            while (reader.ReadLine() is string line)
            {
                lines.Add(line);
            }

            ReportSections sections = ReportSectionParser.Parse(lines);
            _cache[report.FullName] = new CachedSections(lastWriteUtc, length, sections);
            return sections;
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
            _logger.LogWarning(exception, "Could not read report file '{ReportPath}'; keeping cached sections.", report.FullName);
            return cached?.Sections ?? default;
        }
    }

    private sealed record CachedSections(DateTime LastWriteTimeUtc, long Length, ReportSections Sections);
}
