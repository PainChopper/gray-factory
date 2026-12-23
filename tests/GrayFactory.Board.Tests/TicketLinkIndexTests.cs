using System.Text;
using GrayFactory.Tracking;
using Microsoft.Extensions.Logging;

namespace GrayFactory.Board.Tests;

public sealed class TicketLinkIndexTests : IDisposable
{
    private readonly string _runtimeRoot;
    private readonly TicketLinkIndex _index;

    public TicketLinkIndexTests()
    {
        _runtimeRoot = Directory.CreateDirectory(
            Path.Combine(Path.GetTempPath(), $"gf-link-index-test-{Guid.NewGuid():N}")).FullName;
        _index = new TicketLinkIndex(_runtimeRoot);
    }

    public void Dispose()
    {
        Directory.Delete(_runtimeRoot, recursive: true);
    }

    [Fact]
    public void Extracts_mentions_from_text_inline_code_and_report_paths_while_ignoring_adjacent_alphanumerics()
    {
        List<TicketRecord> tickets =
        [
            CreateTicket(1, "t1"),
            CreateTicket(2, "t2"),
            CreateTicket(3, "t3"),
            CreateTicket(4, "t4"),
            CreateTicket(5, "t5"),
            CreateTicket(6, "t6"),
            CreateTicket(7, "t7"),
            CreateTicket(8, "t8"),
            CreateTicket(9, "t9"),
            CreateTicket(
                10,
                "t10",
                """
                # `T0010` — Extraction boundaries

                ## RequiredReads

                - Plain T0001 and inline `T0002` and triple inline ```T0003```
                - Report path MAIL/ANALYST/OUT/T0004_20261214-2121_ANALYST_board-design_report.md
                - Ignored glue AT0005, T0006A, T00070, 20261214T0008, lowercase t0009
                """),
        ];

        IReadOnlyList<TicketLink> links = _index.BuildLinks(tickets);

        AssertLinksEqual(
        [
            new TicketLink("T0001", "T0010", "strong", "back", ["RequiredReads"]),
            new TicketLink("T0002", "T0010", "strong", "back", ["RequiredReads"]),
            new TicketLink("T0003", "T0010", "strong", "back", ["RequiredReads"]),
            new TicketLink("T0004", "T0010", "strong", "back", ["RequiredReads"]),
        ],
        links);
    }

    [Fact]
    public void Skips_fenced_code_blocks_with_backticks_and_tildes_without_changing_section()
    {
        List<TicketRecord> tickets =
        [
            CreateTicket(1, "t1"),
            CreateTicket(2, "t2"),
            CreateTicket(3, "t3"),
            CreateTicket(4, "t4"),
            CreateTicket(5, "t5"),
            CreateTicket(6, "t6"),
            CreateTicket(7, "t7"),
            CreateTicket(
                10,
                "fences",
                """
                # T0010

                ## RequiredReads

                Before T0001
                ```markdown
                T0002
                ## Outputs
                ```
                Between T0003
                ~~~text
                T0004
                ```
                T0005
                ~~~
                After tilde T0006
                  ````text
                  ```
                  T0007
                  ````
                """),
        ];

        IReadOnlyList<TicketLink> links = _index.BuildLinks(tickets);

        AssertLinksEqual(
        [
            new TicketLink("T0001", "T0010", "strong", "back", ["RequiredReads"]),
            new TicketLink("T0003", "T0010", "strong", "back", ["RequiredReads"]),
            new TicketLink("T0006", "T0010", "strong", "back", ["RequiredReads"]),
        ],
        links);
    }

    [Fact]
    public void Skips_write_allowlist_outputs_and_scope_exclusion_lines_case_insensitively()
    {
        List<TicketRecord> tickets =
        [
            CreateTicket(1, "t1"),
            CreateTicket(2, "t2"),
            CreateTicket(3, "t3"),
            CreateTicket(4, "t4"),
            CreateTicket(5, "t5"),
            CreateTicket(6, "t6"),
            CreateTicket(7, "t7"),
            CreateTicket(8, "t8"),
            CreateTicket(9, "t9"),
            CreateTicket(10, "t10"),
            CreateTicket(11, "t11"),
            CreateTicket(12, "t12"),
            CreateTicket(
                20,
                "sections",
                """
                # T0020

                ## WriteAllowlist

                - T0001

                ## Outputs

                - Report for T0002

                ## Scope

                - Входит: T0003
                - Не входит: T0004
                - вне scope: T0005
                - OUT OF SCOPE: T0006
                - исключено: T0007
                - Не входит:
                  - Nested exclusion T0008
                  - Another nested T0009
                - Входит дополнительно: T0010

                ### Subsection stays inside Scope

                - T0011

                ## Steps

                - Follow T0012
                """),
        ];

        IReadOnlyList<TicketLink> links = _index.BuildLinks(tickets);

        AssertLinksEqual(
        [
            new TicketLink("T0003", "T0020", "weak", "back", ["Scope"]),
            new TicketLink("T0010", "T0020", "weak", "back", ["Scope"]),
            new TicketLink("T0011", "T0020", "weak", "back", ["Scope"]),
            new TicketLink("T0012", "T0020", "weak", "back", ["Steps"]),
        ],
        links);
    }

    [Fact]
    public void Drops_self_references_and_ticket_numbers_missing_from_snapshot()
    {
        List<TicketRecord> tickets =
        [
            CreateTicket(1, "t1"),
            CreateTicket(
                5,
                "t5",
                """
                # `T0005` — Self T0005 and missing T9999 and T0004

                ## Inputs

                - Real T0001, self T0005, missing T8421
                """),
        ];

        IReadOnlyList<TicketLink> links = _index.BuildLinks(tickets);

        AssertLinksEqual([new TicketLink("T0001", "T0005", "strong", "back", ["Inputs"])], links);
    }

    [Theory]
    [InlineData("_TITLE_", null, "strong")]
    [InlineData(null, "Summary", "strong")]
    [InlineData(null, "Сводка", "strong")]
    [InlineData(null, "RequiredReads", "strong")]
    [InlineData(null, "Inputs", "strong")]
    [InlineData(null, "Scope", "weak")]
    [InlineData(null, "ReadAllowlist", "weak")]
    [InlineData(null, "Steps", "weak")]
    [InlineData(null, "Checks", "weak")]
    [InlineData(null, "Acceptance", "weak")]
    public void Assigns_strength_by_section(string? titleSection, string? heading, string expectedStrength)
    {
        string statement = titleSection is not null
            ? "# T0002 — Follow up on T0001"
            : $"# T0002\n\n## {heading}\n\n- Uses T0001\n";
        List<TicketRecord> tickets =
        [
            CreateTicket(1, "t1"),
            CreateTicket(2, "t2", statement),
        ];

        TicketLink link = Assert.Single(_index.BuildLinks(tickets));

        Assert.Equal(expectedStrength, link.Strength);
        Assert.Equal([titleSection ?? heading!], link.Sections);
    }

    [Fact]
    public void Merges_sections_assigns_direction_and_sorts_links_deterministically()
    {
        List<TicketRecord> tickets =
        [
            CreateTicket(8, "t8"),
            CreateTicket(
                5,
                "t5",
                """
                # `T0005` — Builds on T0001

                ## Сводка

                - Parallel note T0008

                ## Steps

                - Uses T0001 and T0002
                - Repeats T0002

                ## Checks

                - Rechecks T0002
                """),
            CreateTicket(
                3,
                "t3",
                """
                # T0003

                ## Inputs

                - Reads T0002
                """),
            CreateTicket(2, "t2"),
            CreateTicket(1, "t1"),
        ];

        IReadOnlyList<TicketLink> links = _index.BuildLinks(tickets);

        AssertLinksEqual(
        [
            new TicketLink("T0002", "T0003", "strong", "back", ["Inputs"]),
            new TicketLink("T0001", "T0005", "strong", "back", ["_TITLE_", "Steps"]),
            new TicketLink("T0002", "T0005", "weak", "back", ["Steps", "Checks"]),
            new TicketLink("T0008", "T0005", "strong", "forward", ["Сводка"]),
        ],
        links);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("state.db")]
    [InlineData("MAIL/../state.db")]
    [InlineData("../outside.md")]
    [InlineData("MAILBOX/T0001.md")]
    [InlineData("MAIL/CODER/IN/missing.md")]
    [InlineData("MAIL")]
    public void Ignores_missing_files_and_paths_outside_mail(string? ticketPath)
    {
        File.WriteAllText(Path.Combine(_runtimeRoot, "state.db"), "T0001");
        Directory.CreateDirectory(Path.Combine(_runtimeRoot, "MAILBOX"));
        File.WriteAllText(Path.Combine(_runtimeRoot, "MAILBOX", "T0001.md"), "T0001");
        string outsideFile = Path.Combine(Directory.GetParent(_runtimeRoot)!.FullName, $"outside-{Guid.NewGuid():N}.md");
        File.WriteAllText(outsideFile, "T0001");
        try
        {
            List<TicketRecord> tickets =
            [
                CreateTicket(1, "t1"),
                new TicketRecord(2, 1, TicketRole.Coder, "escapes", TicketState.InProgress, null, ticketPath, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow),
            ];

            Assert.Empty(_index.BuildLinks(tickets));
        }
        finally
        {
            File.Delete(outsideFile);
        }
    }

    [Fact]
    public void Reuses_cache_when_metadata_is_unchanged_updates_on_change_and_resolves_new_tickets_without_rereading()
    {
        TicketRecord t1 = CreateTicket(1, "t1");
        TicketRecord t2 = CreateTicket(2, "t2", "See T0001 and T0003.");
        TicketRecord t3 = CreateTicket(3, "t3");
        string t2Path = Path.Combine(_runtimeRoot, t2.TicketPath!);
        DateTime t0 = new(2026, 12, 15, 1, 0, 0, DateTimeKind.Utc);
        File.SetLastWriteTimeUtc(t2Path, t0);

        IReadOnlyList<TicketLink> initial = _index.BuildLinks([t1, t2]);
        AssertLinksEqual([new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"])], initial);

        using (new FileStream(t2Path, FileMode.Open, FileAccess.ReadWrite, FileShare.None))
        {
            AssertLinksEqual(initial, _index.BuildLinks([t1, t2]));

            IReadOnlyList<TicketLink> withNewTicket = _index.BuildLinks([t1, t2, t3]);
            AssertLinksEqual(
            [
                new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"]),
                new TicketLink("T0003", "T0002", "strong", "forward", ["_TITLE_"]),
            ],
            withNewTicket);
        }

        File.WriteAllText(t2Path, "See T0003.", Encoding.UTF8);
        File.SetLastWriteTimeUtc(t2Path, t0);
        IReadOnlyList<TicketLink> afterLengthChange = _index.BuildLinks([t1, t2, t3]);
        AssertLinksEqual([new TicketLink("T0003", "T0002", "strong", "forward", ["_TITLE_"])], afterLengthChange);

        File.WriteAllText(t2Path, "See T0001.", Encoding.UTF8);
        File.SetLastWriteTimeUtc(t2Path, t0.AddSeconds(5));
        IReadOnlyList<TicketLink> afterTimestampChange = _index.BuildLinks([t1, t2, t3]);
        AssertLinksEqual([new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"])], afterTimestampChange);
    }

    [Fact]
    public void Evicts_cached_entries_when_file_is_deleted_or_ticket_leaves_snapshot()
    {
        TicketRecord t1 = CreateTicket(1, "t1");
        TicketRecord t2 = CreateTicket(2, "t2", "See T0001.");
        TicketRecord t3 = CreateTicket(3, "t3");
        string t2Path = Path.Combine(_runtimeRoot, t2.TicketPath!);
        DateTime t0 = new(2026, 12, 15, 2, 0, 0, DateTimeKind.Utc);
        File.SetLastWriteTimeUtc(t2Path, t0);

        AssertLinksEqual([new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"])], _index.BuildLinks([t1, t2, t3]));

        File.Delete(t2Path);
        Assert.Empty(_index.BuildLinks([t1, t2, t3]));

        // Recreate with exact same length and timestamp to verify the deleted entry was evicted from cache.
        File.WriteAllText(t2Path, "See T0003.", Encoding.UTF8);
        File.SetLastWriteTimeUtc(t2Path, t0);
        AssertLinksEqual([new TicketLink("T0003", "T0002", "strong", "forward", ["_TITLE_"])], _index.BuildLinks([t1, t2, t3]));

        // Remove t2 from snapshot, then replace file content keeping exact same length and timestamp.
        Assert.Empty(_index.BuildLinks([t1, t3]));
        File.WriteAllText(t2Path, "See T0001.", Encoding.UTF8);
        File.SetLastWriteTimeUtc(t2Path, t0);

        AssertLinksEqual([new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"])], _index.BuildLinks([t1, t2, t3]));
    }

    [Fact]
    public void Skips_uncached_locked_file_and_reads_its_links_after_release()
    {
        RecordingLogger logger = new();
        TicketLinkIndex index = new(_runtimeRoot, logger);
        TicketRecord t1 = CreateTicket(1, "t1");
        TicketRecord t2 = CreateTicket(2, "t2", "See T0001.");
        TicketRecord t3 = CreateTicket(3, "t3", "See T0001.");
        string t2Path = Path.Combine(_runtimeRoot, t2.TicketPath!);

        using (new FileStream(t2Path, FileMode.Open, FileAccess.ReadWrite, FileShare.None))
        {
            IReadOnlyList<TicketLink> whileLocked = index.BuildLinks([t1, t2, t3]);
            AssertLinksEqual([new TicketLink("T0001", "T0003", "strong", "back", ["_TITLE_"])], whileLocked);
        }

        (LogLevel level, Exception? exception) = Assert.Single(logger.Entries);
        Assert.Equal(LogLevel.Warning, level);
        Assert.IsType<IOException>(exception);

        IReadOnlyList<TicketLink> afterUnlock = index.BuildLinks([t1, t2, t3]);
        AssertLinksEqual(
        [
            new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"]),
            new TicketLink("T0001", "T0003", "strong", "back", ["_TITLE_"]),
        ],
        afterUnlock);
    }

    [Fact]
    public void Keeps_previous_cached_mentions_when_modified_file_is_locked_and_updates_after_release()
    {
        RecordingLogger logger = new();
        TicketLinkIndex index = new(_runtimeRoot, logger);
        TicketRecord t1 = CreateTicket(1, "t1");
        TicketRecord t2 = CreateTicket(2, "t2", "See T0001.");
        TicketRecord t3 = CreateTicket(3, "t3");
        string t2Path = Path.Combine(_runtimeRoot, t2.TicketPath!);
        DateTime t0 = new(2026, 12, 15, 3, 0, 0, DateTimeKind.Utc);
        File.SetLastWriteTimeUtc(t2Path, t0);

        AssertLinksEqual([new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"])], index.BuildLinks([t1, t2, t3]));

        File.WriteAllText(t2Path, "See T0003.", Encoding.UTF8);
        File.SetLastWriteTimeUtc(t2Path, t0.AddSeconds(5));

        using (new FileStream(t2Path, FileMode.Open, FileAccess.ReadWrite, FileShare.None))
        {
            IReadOnlyList<TicketLink> whileLocked = index.BuildLinks([t1, t2, t3]);
            AssertLinksEqual([new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"])], whileLocked);
        }

        (LogLevel level, Exception? exception) = Assert.Single(logger.Entries);
        Assert.Equal(LogLevel.Warning, level);
        Assert.IsType<IOException>(exception);

        IReadOnlyList<TicketLink> afterUnlock = index.BuildLinks([t1, t2, t3]);
        AssertLinksEqual([new TicketLink("T0003", "T0002", "strong", "forward", ["_TITLE_"])], afterUnlock);
    }

    [Fact]
    public void Reads_file_while_writer_shares_read_access()
    {
        TicketRecord t1 = CreateTicket(1, "t1");
        TicketRecord t2 = CreateTicket(2, "t2", "See T0001.");
        string t2Path = Path.Combine(_runtimeRoot, t2.TicketPath!);

        using (new FileStream(t2Path, FileMode.Open, FileAccess.ReadWrite, FileShare.Read))
        {
            IReadOnlyList<TicketLink> links = _index.BuildLinks([t1, t2]);
            AssertLinksEqual([new TicketLink("T0001", "T0002", "strong", "back", ["_TITLE_"])], links);
        }
    }

    [Fact]
    public void Marks_links_mutual_only_when_both_tickets_name_each_other_in_required_reads()
    {
        List<TicketRecord> tickets =
        [
            CreateTicket(1, "mutual-a", "## RequiredReads\n\n- T0002"),
            CreateTicket(2, "mutual-b", "## RequiredReads\n\n- T0001"),
            CreateTicket(3, "batch-a", "## RequiredReads\n\n- Batch T0003-T0004"),
            CreateTicket(4, "batch-b", "## RequiredReads\n\n- Batch T0003-T0004"),
            CreateTicket(5, "mention", "## RequiredReads\n\n- none\n\n## Steps\n\n- Coordinate with T0006"),
            CreateTicket(6, "reader", "## RequiredReads\n\n- T0005"),
        ];

        IReadOnlyList<TicketLink> links = _index.BuildLinks(tickets);

        Assert.Equal(
            ["T0002>T0001 True", "T0001>T0002 True", "T0004>T0003 False", "T0003>T0004 False", "T0006>T0005 False", "T0005>T0006 False"],
            links.Select(link => $"{link.From}>{link.To} {link.Mutual}"));
    }

    private sealed class RecordingLogger : ILogger<TicketLinkIndex>
    {
        public List<(LogLevel Level, Exception? Exception)> Entries { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            Entries.Add((logLevel, exception));
        }
    }

    private static void AssertLinksEqual(IReadOnlyList<TicketLink> expected, IReadOnlyList<TicketLink> actual)
    {
        Assert.Equal(expected.Count, actual.Count);
        for (int i = 0; i < expected.Count; i++)
        {
            TicketLink expectedLink = expected[i];
            TicketLink actualLink = actual[i];
            Assert.Equal(expectedLink.From, actualLink.From);
            Assert.Equal(expectedLink.To, actualLink.To);
            Assert.Equal(expectedLink.Strength, actualLink.Strength);
            Assert.Equal(expectedLink.Direction, actualLink.Direction);
            Assert.Equal(expectedLink.Sections, actualLink.Sections);
        }
    }

    private TicketRecord CreateTicket(int number, string slug, string? content = null)
    {
        string ticketId = TicketRecord.FormatTicketId(number);
        string? relativePath = null;
        if (content is not null)
        {
            relativePath = $"MAIL/CODER/IN/{ticketId}_20261215-0100_CODER_{slug}.md";
            string fullPath = Path.Combine(_runtimeRoot, relativePath);
            Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
            File.WriteAllText(fullPath, content, Encoding.UTF8);
        }

        return new TicketRecord(
            number,
            1,
            TicketRole.Coder,
            slug,
            content is null ? TicketState.New : TicketState.InProgress,
            null,
            relativePath,
            DateTimeOffset.UtcNow,
            DateTimeOffset.UtcNow);
    }
}
