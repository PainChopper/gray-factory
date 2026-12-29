using System.Diagnostics.CodeAnalysis;
using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>Reads a ticket number as it is written in text.</summary>
public static class TicketId
{
    private const int Digits = 4;

    /// <summary>
    /// Reads <paramref name="text"/> written as <c>T0049</c>: the capital letter T and four ASCII digits, nothing
    /// around them. <c>T0000</c> is read as 0, although no ticket has that number.
    /// </summary>
    public static bool TryParse([NotNullWhen(true)] string? text, out int number)
    {
        if (text is { Length: Digits + 1 } && text[0] == 'T' && !text.AsSpan(1).ContainsAnyExceptInRange('0', '9'))
        {
            number = int.Parse(text.AsSpan(1), CultureInfo.InvariantCulture);
            return true;
        }

        number = 0;
        return false;
    }
}
