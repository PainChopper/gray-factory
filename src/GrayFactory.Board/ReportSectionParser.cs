using System.Text.RegularExpressions;

namespace GrayFactory.Board;

/// <summary>
/// Decides whether the <c>BLOCKED</c> and <c>OUT_OF_SCOPE</c> sections of a report are filled. A section is empty when
/// it has no text or its first content line is a complete negative answer.
/// </summary>
public static partial class ReportSectionParser
{
    private const string BlockedSection = "BLOCKED";
    private const string OutOfScopeSection = "OUT_OF_SCOPE";

    public static ReportSections Parse(IEnumerable<string> lines)
    {
        ArgumentNullException.ThrowIfNull(lines);

        bool hasBlocked = false;
        bool hasOutOfScope = false;
        string? section = null;
        bool awaitingContent = false;
        MarkdownFence fence = default;

        foreach (string line in lines)
        {
            if (fence.TryTakeDelimiter(line))
            {
                continue;
            }

            if (!fence.IsOpen && TopHeadingPattern().Match(line) is { Success: true } heading)
            {
                section = heading.Groups["level"].Length == 2 ? heading.Groups["name"].Value : null;
                awaitingContent = section is BlockedSection or OutOfScopeSection;
                continue;
            }

            if (!awaitingContent)
            {
                continue;
            }

            string content = StripMarkup(line);
            if (content.Length == 0)
            {
                continue;
            }

            awaitingContent = false;
            if (!NegativeAnswerPattern().IsMatch(content))
            {
                hasBlocked |= section == BlockedSection;
                hasOutOfScope |= section == OutOfScopeSection;
            }
        }

        return new ReportSections(hasBlocked, hasOutOfScope);
    }

    private static string StripMarkup(string line) =>
        LeadingMarkupPattern().Replace(line.Replace("*", "", StringComparison.Ordinal).Replace("`", "", StringComparison.Ordinal), "")
            .Trim()
            .Trim('_');

    [GeneratedRegex("^ {0,3}(?<level>#{1,2})[ \t]+(?<name>.*?)[ \t#]*$")]
    private static partial Regex TopHeadingPattern();

    // List markers, quote marks, check boxes, heading marks and rules in front of the text.
    [GeneratedRegex(@"^(?:\s|[-+>#_]|\d+[.)]\s|\[[ xX]\])+")]
    private static partial Regex LeadingMarkupPattern();

    [GeneratedRegex(
        @"^(?:(?:none|нет|не было)_*(?:\s*(?:[.,;:!?…()\[—–]|$)|\s+-)|(?:нет блокировок|не заблокировано)(?!\p{L}))",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex NegativeAnswerPattern();
}
