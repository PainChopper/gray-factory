using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// Reads roles, states, kinds of task links and ticket numbers from the text of the arguments; an unknown or missing (<c>null</c>) value says
/// which ones are allowed.
/// </summary>
internal static class ModelArguments
{
    private const int TicketNumberDigits = 4;

    public static bool TryRole(string? text, out TicketRole role, [NotNullWhen(false)] out string? rejection) =>
        TryParse(text, "role", ModelNames.ParseTicketRole, Enum.GetValues<TicketRole>().Select(ModelNames.ToText), out role, out rejection);

    public static bool TryTicketState(string? text, out TicketState state, [NotNullWhen(false)] out string? rejection) =>
        TryParse(text, "ticket state", ModelNames.ParseTicketState, Enum.GetValues<TicketState>().Select(ModelNames.ToText), out state, out rejection);

    public static bool TryTaskState(string? text, out TaskState state, [NotNullWhen(false)] out string? rejection) =>
        TryParse(text, "task state", ModelNames.ParseTaskState, Enum.GetValues<TaskState>().Select(ModelNames.ToText), out state, out rejection);

    public static bool TryTaskLinkKind(string? text, out TaskLinkKind kind, [NotNullWhen(false)] out string? rejection) =>
        TryParse(text, "link kind", ModelNames.ParseTaskLinkKind, Enum.GetValues<TaskLinkKind>().Select(ModelNames.ToText), out kind, out rejection);

    /// <summary>Reads a ticket number written as <c>T0049</c>: the letter T and four digits.</summary>
    public static bool TryTicketNumber(string? text, out int number, [NotNullWhen(false)] out string? rejection)
    {
        if (text is null)
        {
            number = 0;
            rejection = $"The ticket number is required: write the letter T and four digits, for example {TicketRecord.FormatTicketId(49)}.";
            return false;
        }

        if (text.Length == TicketNumberDigits + 1 && text[0] == 'T' && text.Skip(1).All(char.IsAsciiDigit))
        {
            number = int.Parse(text.AsSpan(1), CultureInfo.InvariantCulture);
            rejection = null;
            return true;
        }

        number = 0;
        rejection = $"'{text}' is not a ticket number: write the letter T and four digits, for example {TicketRecord.FormatTicketId(49)}.";
        return false;
    }

    private static bool TryParse<TValue>(
        string? text,
        string kind,
        Func<string, TValue> parse,
        IEnumerable<string> allowed,
        out TValue value,
        [NotNullWhen(false)] out string? rejection)
    {
        if (text is null)
        {
            value = default!;
            rejection = $"The {kind} is required. Allowed values: {string.Join(", ", allowed)}.";
            return false;
        }

        try
        {
            value = parse(text);
            rejection = null;
            return true;
        }
        catch (FormatException)
        {
            value = default!;
            rejection = $"Unknown {kind} '{text}'. Allowed values: {string.Join(", ", allowed)}.";
            return false;
        }
    }
}
