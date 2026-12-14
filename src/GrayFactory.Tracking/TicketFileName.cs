using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>
/// The name of a ticket file under the project rule <c>MAIL/&lt;ROLE&gt;/IN/&lt;TicketId&gt;_&lt;YYYYMMDD-HHMM&gt;_&lt;ROLE&gt;_&lt;slug&gt;.md</c>,
/// relative to the runtime root, with the creation time of the ticket in local time.
/// </summary>
internal static class TicketFileName
{
    public const string Extension = ".md";

    private static readonly char[] InvalidSlugChars = [.. Path.GetInvalidFileNameChars(), '/', '\\'];

    /// <summary>The name up to the slug, for example <c>MAIL/CODER/IN/T0046_20261214-0121_CODER_</c>.</summary>
    public static string Prefix(TicketRecord ticket, TimeZoneInfo localTimeZone)
    {
        string role = ModelNames.ToText(ticket.Role);
        DateTimeOffset localCreatedAt = TimeZoneInfo.ConvertTime(ticket.CreatedAt, localTimeZone);
        return string.Create(CultureInfo.InvariantCulture, $"MAIL/{role}/IN/{ticket.TicketId}_{localCreatedAt:yyyyMMdd-HHmm}_{role}_");
    }

    /// <summary>
    /// Whether <paramref name="path"/> is <paramref name="prefix"/>, a slug and <see cref="Extension"/>. The slug must be
    /// non-empty, without spaces, path separators and characters invalid in file names. Such a path cannot leave the
    /// runtime root: the prefix is relative and the slug has no separators.
    /// </summary>
    public static bool Matches(string path, string prefix)
    {
        // The prefix ends with '_' and the extension starts with '.', so the two cannot overlap.
        if (!path.StartsWith(prefix, StringComparison.Ordinal) || !path.EndsWith(Extension, StringComparison.Ordinal))
        {
            return false;
        }

        string slug = path[prefix.Length..^Extension.Length];
        return slug.Length > 0 && slug.IndexOfAny(InvalidSlugChars) < 0 && !slug.Any(char.IsWhiteSpace);
    }
}
