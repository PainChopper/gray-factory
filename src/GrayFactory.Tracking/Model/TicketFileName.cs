using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>
/// The name of a ticket file under the project rule <c>MAIL/&lt;ROLE&gt;/IN/&lt;TicketId&gt;_&lt;YYYYMMDD-HHMM&gt;_&lt;ROLE&gt;_&lt;name&gt;.md</c>,
/// relative to the runtime root, with the creation time of the ticket in local time.
/// </summary>
internal static class TicketFileName
{
    private const string Extension = ".md";

    // The set Windows forbids in file names, spelled out so that every system rejects the same names.
    private static readonly char[] InvalidNameChars =
        ['"', '<', '>', '|', ':', '*', '?', '/', '\\', .. Enumerable.Range(0, 32).Select(code => (char)code)];

    /// <summary>The path of the file of <paramref name="ticket"/>, for example <c>MAIL/CODER/IN/T0046_20261214-0121_CODER_server-rename.md</c>.</summary>
    public static string PathOf(TicketRecord ticket, TimeZoneInfo localTimeZone)
    {
        string role = ModelNames.ToText(ticket.Role);
        DateTimeOffset localCreatedAt = TimeZoneInfo.ConvertTime(ticket.CreatedAt, localTimeZone);
        return string.Create(CultureInfo.InvariantCulture, $"MAIL/{role}/IN/{ticket.TicketId}_{localCreatedAt:yyyyMMdd-HHmm}_{role}_{ticket.Name}{Extension}");
    }

    /// <summary>
    /// Reads the creation time and the name from the file name of an existing ticket,
    /// <c>&lt;TicketId&gt;_&lt;YYYYMMDD-HHMM&gt;_&lt;ROLE&gt;_&lt;name&gt;.md</c> or, in the older form without a time,
    /// <c>&lt;TicketId&gt;_&lt;YYYYMMDD&gt;_&lt;ROLE&gt;_&lt;name&gt;.md</c>, whose ticket number and role are known.
    /// The time is local time of <paramref name="localTimeZone"/>; for the older form it is midnight of the date.
    /// </summary>
    /// <returns>What is wrong with the file name; <c>null</c> if it is fine.</returns>
    public static string? TryRead(
        string fileName, string ticketId, TicketRole role, TimeZoneInfo localTimeZone, out DateTimeOffset createdAt, out string name)
    {
        const string DateFormat = "yyyyMMdd";
        const string DateTimeFormat = "yyyyMMdd-HHmm";
        createdAt = default;
        name = string.Empty;
        string mismatch = $"the file name '{fileName}' does not match <TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<name>{Extension} or <TicketId>_<YYYYMMDD>_<ROLE>_<name>{Extension}.";
        string start = $"{ticketId}_";
        string afterStamp = $"_{ModelNames.ToText(role)}_";
        if (!fileName.StartsWith(start, StringComparison.Ordinal) || !fileName.EndsWith(Extension, StringComparison.Ordinal))
        {
            return mismatch;
        }

        int stampEnd = fileName.IndexOf(afterStamp, start.Length, StringComparison.Ordinal);
        if (stampEnd < 0
            || (stampEnd - start.Length != DateFormat.Length && stampEnd - start.Length != DateTimeFormat.Length)
            || !DateTime.TryParseExact(
                fileName.AsSpan(start.Length, stampEnd - start.Length),
                stampEnd - start.Length == DateFormat.Length ? DateFormat : DateTimeFormat,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateTime local))
        {
            return mismatch;
        }

        int nameStart = stampEnd + afterStamp.Length;
        if (nameStart > fileName.Length - Extension.Length)
        {
            return mismatch;
        }

        name = fileName[nameStart..^Extension.Length];
        if (Validate(name) is string problem)
        {
            return $"the file name '{fileName}' has a name that is not allowed. {problem}";
        }

        createdAt = new DateTimeOffset(local, localTimeZone.GetUtcOffset(local));
        return null;
    }

    /// <summary>
    /// Checks a ticket name that is already trimmed: it must be non-empty and have no spaces, path separators or
    /// characters invalid in file names, so the path built from it cannot leave the runtime root.
    /// </summary>
    /// <returns>What is wrong with the name; <c>null</c> if it is fine.</returns>
    public static string? Validate(string name)
    {
        if (name.Length == 0)
        {
            return "The ticket name is required.";
        }

        return name.IndexOfAny(InvalidNameChars) >= 0 || name.Any(char.IsWhiteSpace)
            ? $"The ticket name '{name}' is not allowed: it must have no spaces, path separators or characters that are not allowed in a file name."
            : null;
    }
}
