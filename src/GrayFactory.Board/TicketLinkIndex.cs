using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using GrayFactory.Tracking;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace GrayFactory.Board;

/// <summary>
/// Extracts and caches ticket-to-ticket mentions (<c>Txxxx</c>) from published ticket statement files under
/// <c>MAIL/</c> of a runtime root.
/// </summary>
public sealed partial class TicketLinkIndex
{
    private const string TitleSection = "_TITLE_";
    private const string ScopeSection = "Scope";
    private const string StrongStrength = "strong";
    private const string WeakStrength = "weak";
    private const string BackDirection = "back";
    private const string ForwardDirection = "forward";

    private static readonly HashSet<string> SkippedSections = new(StringComparer.OrdinalIgnoreCase)
    {
        "WriteAllowlist",
        "Outputs",
    };

    private static readonly HashSet<string> StrongSections = new(StringComparer.OrdinalIgnoreCase)
    {
        TitleSection,
        "RequiredReads",
        "Inputs",
        "Summary",
        "Сводка",
    };

    private static readonly string[] ScopeExclusionMarkers =
    [
        "Не входит",
        "Вне scope",
        "Out of scope",
        "Исключено",
    ];

    private readonly MailPathResolver _mailPaths;
    private readonly StringComparison _pathComparison;
    private readonly ILogger<TicketLinkIndex> _logger;
    private readonly ConcurrentDictionary<string, CachedMentions> _cache = new(StringComparer.Ordinal);

    public TicketLinkIndex(string runtimeRoot, ILogger<TicketLinkIndex>? logger = null)
    {
        _mailPaths = new MailPathResolver(runtimeRoot);
        _pathComparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        _logger = logger ?? NullLogger<TicketLinkIndex>.Instance;
    }

    /// <summary>
    /// Builds deduplicated, deterministically ordered links between tickets present in <paramref name="tickets"/>,
    /// caching raw file mentions by path, timestamp, and byte length.
    /// </summary>
    public IReadOnlyList<TicketLink> BuildLinks(IReadOnlyList<TicketRecord> tickets)
    {
        ArgumentNullException.ThrowIfNull(tickets);

        if (tickets.Count == 0)
        {
            _cache.Clear();
            return [];
        }

        Dictionary<string, int> ticketNumbersById = new(tickets.Count, StringComparer.Ordinal);
        foreach (TicketRecord ticket in tickets)
        {
            ticketNumbersById.TryAdd(ticket.TicketId, ticket.Number);
        }

        foreach (string cachedTicketId in _cache.Keys)
        {
            if (!ticketNumbersById.ContainsKey(cachedTicketId))
            {
                _cache.TryRemove(cachedTicketId, out _);
            }
        }

        HashSet<string> processedTicketIds = new(tickets.Count, StringComparer.Ordinal);
        List<(int ToNumber, int FromNumber, TicketLink Link)> resolved = [];

        foreach (TicketRecord ticket in tickets)
        {
            if (!processedTicketIds.Add(ticket.TicketId))
            {
                continue;
            }

            IReadOnlyList<RawMention> mentions = GetMentions(ticket);
            if (mentions.Count == 0)
            {
                continue;
            }

            Dictionary<string, MentionAccumulator> bySource = new(StringComparer.Ordinal);
            foreach (RawMention mention in mentions)
            {
                if (mention.TargetTicketId == ticket.TicketId ||
                    !ticketNumbersById.TryGetValue(mention.TargetTicketId, out int fromNumber))
                {
                    continue;
                }

                if (!bySource.TryGetValue(mention.TargetTicketId, out MentionAccumulator? accumulator))
                {
                    accumulator = new MentionAccumulator(fromNumber);
                    bySource[mention.TargetTicketId] = accumulator;
                }

                accumulator.AddSection(mention.Section);
            }

            foreach ((string fromTicketId, MentionAccumulator accumulator) in bySource)
            {
                string direction = accumulator.FromNumber < ticket.Number ? BackDirection : ForwardDirection;
                string strength = accumulator.IsStrong ? StrongStrength : WeakStrength;
                TicketLink link = new(fromTicketId, ticket.TicketId, strength, direction, accumulator.Sections);
                resolved.Add((ticket.Number, accumulator.FromNumber, link));
            }
        }

        resolved.Sort(static (left, right) =>
        {
            int byTo = left.ToNumber.CompareTo(right.ToNumber);
            return byTo != 0 ? byTo : left.FromNumber.CompareTo(right.FromNumber);
        });

        return [.. resolved.Select(entry => entry.Link)];
    }

    private IReadOnlyList<RawMention> GetMentions(TicketRecord ticket)
    {
        string? fullPath = _mailPaths.TryResolvePath(ticket.TicketPath);
        if (fullPath is null)
        {
            _cache.TryRemove(ticket.TicketId, out _);
            return [];
        }

        FileInfo fileInfo = new(fullPath);
        if (!fileInfo.Exists)
        {
            _cache.TryRemove(ticket.TicketId, out _);
            return [];
        }

        _cache.TryGetValue(ticket.TicketId, out CachedMentions? cached);

        try
        {
            DateTime lastWriteUtc = fileInfo.LastWriteTimeUtc;
            long length = fileInfo.Length;

            if (cached is not null &&
                string.Equals(cached.FullPath, fullPath, _pathComparison) &&
                cached.LastWriteTimeUtc == lastWriteUtc &&
                cached.Length == length)
            {
                return cached.Mentions;
            }

            IReadOnlyList<RawMention> mentions = ParseMentions(fullPath, ticket.TicketId);
            _cache[ticket.TicketId] = new CachedMentions(fullPath, lastWriteUtc, length, mentions);
            return mentions;
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
            _logger.LogWarning(
                exception,
                "Could not read ticket statement file '{TicketPath}' for {TicketId}; keeping cached mentions.",
                fullPath,
                ticket.TicketId);
            return cached?.Mentions ?? [];
        }
    }

    private static IReadOnlyList<RawMention> ParseMentions(string fullPath, string selfTicketId)
    {
        List<RawMention> mentions = [];
        HashSet<(string TargetTicketId, string Section)> seen = [];

        string currentSection = TitleSection;
        char? fenceChar = null;
        int fenceLength = 0;
        int? excludedScopeIndent = null;

        using FileStream stream = new(
            fullPath,
            FileMode.Open,
            FileAccess.Read,
            FileShare.ReadWrite | FileShare.Delete,
            bufferSize: 4096,
            FileOptions.SequentialScan);
        using StreamReader reader = new(stream);

        while (reader.ReadLine() is string line)
        {
            ReadOnlySpan<char> span = line.AsSpan();
            ReadOnlySpan<char> trimmedStart = span.TrimStart();

            if (fenceChar is char activeFence)
            {
                if (IsClosingFence(trimmedStart, activeFence, fenceLength))
                {
                    fenceChar = null;
                    fenceLength = 0;
                }

                continue;
            }

            if (TryOpenFence(trimmedStart, out char openedFence, out int openedLength))
            {
                fenceChar = openedFence;
                fenceLength = openedLength;
                continue;
            }

            if (TryParseSectionHeading(span, trimmedStart, out string newSection))
            {
                currentSection = newSection;
                excludedScopeIndent = null;
                continue;
            }

            if (SkippedSections.Contains(currentSection))
            {
                continue;
            }

            if (string.Equals(currentSection, ScopeSection, StringComparison.OrdinalIgnoreCase))
            {
                if (trimmedStart.IsEmpty)
                {
                    continue;
                }

                int indent = CountLeadingIndent(span);
                if (excludedScopeIndent is int excludedIndent)
                {
                    if (indent > excludedIndent)
                    {
                        continue;
                    }

                    excludedScopeIndent = null;
                }

                if (ContainsScopeExclusionMarker(line))
                {
                    excludedScopeIndent = indent;
                    continue;
                }
            }

            foreach (ValueMatch match in TicketMentionPattern().EnumerateMatches(line))
            {
                string mentionedId = line.Substring(match.Index, match.Length);
                if (mentionedId == selfTicketId)
                {
                    continue;
                }

                if (seen.Add((mentionedId, currentSection)))
                {
                    mentions.Add(new RawMention(mentionedId, currentSection));
                }
            }
        }

        return mentions;
    }

    private static bool TryOpenFence(ReadOnlySpan<char> trimmedStart, out char fenceChar, out int fenceLength)
    {
        if (trimmedStart.Length >= 3 && (trimmedStart[0] == '`' || trimmedStart[0] == '~'))
        {
            char candidate = trimmedStart[0];
            int length = CountLeadingChar(trimmedStart, candidate);
            if (length >= 3)
            {
                ReadOnlySpan<char> infoString = trimmedStart[length..];
                if (candidate == '`' && infoString.Contains('`'))
                {
                    fenceChar = default;
                    fenceLength = 0;
                    return false;
                }

                fenceChar = candidate;
                fenceLength = length;
                return true;
            }
        }

        fenceChar = default;
        fenceLength = 0;
        return false;
    }

    private static bool IsClosingFence(ReadOnlySpan<char> trimmedStart, char fenceChar, int minLength)
    {
        if (trimmedStart.Length < minLength || trimmedStart[0] != fenceChar)
        {
            return false;
        }

        int length = CountLeadingChar(trimmedStart, fenceChar);
        return length >= minLength && trimmedStart[length..].IsWhiteSpace();
    }

    private static bool TryParseSectionHeading(
        ReadOnlySpan<char> line,
        ReadOnlySpan<char> trimmedStart,
        out string sectionName)
    {
        if (CountLeadingIndent(line) <= 3 &&
            trimmedStart.Length > 2 &&
            trimmedStart[0] == '#' &&
            trimmedStart[1] == '#' &&
            char.IsWhiteSpace(trimmedStart[2]))
        {
            string candidate = trimmedStart[2..].Trim().ToString();
            if (candidate.Length > 0)
            {
                sectionName = candidate;
                return true;
            }
        }

        sectionName = string.Empty;
        return false;
    }

    private static bool ContainsScopeExclusionMarker(string line)
    {
        foreach (string marker in ScopeExclusionMarkers)
        {
            if (line.Contains(marker, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }

    private static int CountLeadingChar(ReadOnlySpan<char> span, char ch)
    {
        int count = 0;
        while (count < span.Length && span[count] == ch)
        {
            count++;
        }

        return count;
    }

    private static int CountLeadingIndent(ReadOnlySpan<char> line)
    {
        int indent = 0;
        foreach (char ch in line)
        {
            if (ch == ' ')
            {
                indent++;
            }
            else if (ch == '\t')
            {
                indent += 4 - (indent % 4);
            }
            else
            {
                break;
            }
        }

        return indent;
    }

    [GeneratedRegex("(?<![A-Za-z0-9])T[0-9]{4}(?![0-9A-Za-z])")]
    private static partial Regex TicketMentionPattern();

    private sealed record RawMention(string TargetTicketId, string Section);

    private sealed record CachedMentions(
        string FullPath,
        DateTime LastWriteTimeUtc,
        long Length,
        IReadOnlyList<RawMention> Mentions);

    private sealed class MentionAccumulator(int fromNumber)
    {
        private readonly List<string> _sections = [];
        private readonly HashSet<string> _sectionSet = new(StringComparer.Ordinal);

        public int FromNumber { get; } = fromNumber;

        public bool IsStrong { get; private set; }

        public IReadOnlyList<string> Sections => [.. _sections];

        public void AddSection(string section)
        {
            if (_sectionSet.Add(section))
            {
                _sections.Add(section);
                if (StrongSections.Contains(section))
                {
                    IsStrong = true;
                }
            }
        }
    }
}
