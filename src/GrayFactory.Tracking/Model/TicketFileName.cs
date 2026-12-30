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
