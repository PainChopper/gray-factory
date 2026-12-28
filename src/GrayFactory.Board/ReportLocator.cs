namespace GrayFactory.Board;

/// <summary>
/// The one rule that says which file is the report of a ticket: the newest
/// <c>MAIL/&lt;ROLE&gt;/OUT/&lt;TicketId&gt;_*_&lt;ROLE&gt;_*_report.md</c>; the time in its name is its own.
/// </summary>
internal static class ReportLocator
{
    private const string ReportSuffix = "_report.md";

    /// <summary>
    /// Lists the report directory of <paramref name="role"/> once and returns the report of every ticket found there,
    /// keyed by the ticket number; <paramref name="ticketId"/> narrows the listing to one ticket.
    /// </summary>
    public static IReadOnlyDictionary<string, FileInfo> FindReports(MailPathResolver mailPaths, string role, string? ticketId = null)
    {
        Dictionary<string, FileInfo> reports = new(StringComparer.Ordinal);
        DirectoryInfo directory = new(Path.Combine(mailPaths.MailRoot, role, "OUT"));
        if (!directory.Exists)
        {
            return reports;
        }

        string roleMark = $"_{role}_";
        foreach (FileInfo file in directory.EnumerateFiles($"{ticketId}*{ReportSuffix}"))
        {
            int separator = file.Name.IndexOf('_', StringComparison.Ordinal);
            if (separator <= 0 ||
                file.Name.Length < separator + 1 + ReportSuffix.Length ||
                !file.Name.Contains(roleMark, StringComparison.Ordinal) ||
                mailPaths.TryResolvePath(file.FullName) is null)
            {
                continue;
            }

            string owner = file.Name[..separator];
            if (!reports.TryGetValue(owner, out FileInfo? newest) ||
                string.CompareOrdinal(file.FullName, newest.FullName) > 0)
            {
                reports[owner] = file;
            }
        }

        return reports;
    }
}
