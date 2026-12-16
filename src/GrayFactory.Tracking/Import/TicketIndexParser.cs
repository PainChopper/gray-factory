using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>
/// Reads the old ticket index <c>00_STATE.md</c>. Only the lines that start with <c>- </c> in the sections
/// <c>## Active</c> and <c>## History</c> are records, <c>&lt;Task&gt; · &lt;TicketId&gt; · &lt;ROLE&gt; · &lt;TicketState&gt; — &lt;text&gt;</c>
/// or, in the older form without a task, <c>&lt;TicketId&gt; · &lt;ROLE&gt; · &lt;TicketState&gt; — &lt;text&gt;</c>;
/// the other lines are skipped.
/// </summary>
internal static class TicketIndexParser
{
    private const string FieldSeparator = " · ";
    private const string TextSeparator = " — ";
    private const int FieldCount = 4;
    private const int FieldCountWithoutTask = FieldCount - 1;

    /// <summary>Splits the records of <paramref name="text"/> into fields. A line that cannot be split adds a problem and gives no entry.</summary>
    public static List<IndexEntry> Parse(string text, List<IndexProblem> problems)
    {
        List<IndexEntry> entries = [];
        IndexSection? section = null;
        using StringReader reader = new(text);
        int lineNumber = 0;
        while (reader.ReadLine() is string line)
        {
            lineNumber++;
            if (line.StartsWith("## ", StringComparison.Ordinal))
            {
                section = line[3..].Trim() switch
                {
                    "Active" => IndexSection.Active,
                    "History" => IndexSection.History,
                    _ => null,
                };
            }
            else if (section is IndexSection current && line.StartsWith("- ", StringComparison.Ordinal))
            {
                IndexEntry? entry = ParseRecord(lineNumber, current, line[1..], problems);
                if (entry is not null)
                {
                    entries.Add(entry);
                }
            }
        }

        return entries;
    }

    /// <summary>Parses the line without its leading dash: the first field may be empty, so the space after the dash stays.</summary>
    private static IndexEntry? ParseRecord(int lineNumber, IndexSection section, string content, List<IndexProblem> problems)
    {
        int textStart = content.IndexOf(TextSeparator, StringComparison.Ordinal);
        if (textStart < 0)
        {
            problems.Add(new IndexProblem(lineNumber, null, $"the line is not a ticket record: there is no '{TextSeparator.Trim()}' before the text."));
            return null;
        }

        string[] fields = content[..textStart].Split(FieldSeparator);
        if (fields.Length is not (FieldCount or FieldCountWithoutTask))
        {
            problems.Add(new IndexProblem(
                lineNumber, null,
                string.Create(CultureInfo.InvariantCulture, $"the line is not a ticket record: expected {FieldCountWithoutTask} or {FieldCount} fields separated by '{FieldSeparator}' before the dash, found {fields.Length}.")));
            return null;
        }

        // The older form has no task field at all: it is a record with an empty task.
        string[] withTask = fields.Length == FieldCount ? fields : ["", .. fields];
        return new IndexEntry(
            lineNumber, section, Unwrap(withTask[0]), Unwrap(withTask[1]), Unwrap(withTask[2]), Unwrap(withTask[3]),
            Unwrap(content[(textStart + TextSeparator.Length)..]));
    }

    private static string Unwrap(string field)
    {
        string trimmed = field.Trim();
        return trimmed.Length >= 2 && trimmed[0] == '`' && trimmed[^1] == '`' ? trimmed[1..^1].Trim() : trimmed;
    }
}
