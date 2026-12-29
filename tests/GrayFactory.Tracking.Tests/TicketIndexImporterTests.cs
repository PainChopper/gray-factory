using Microsoft.Data.Sqlite;
using static GrayFactory.Tracking.Tests.TrackingHarness;

namespace GrayFactory.Tracking.Tests;

/// <summary>
/// The import of the old ticket index. The clock stands at 13 December 2026, 17:52 UTC and its local time zone is
/// UTC+3; ticket files are written into the runtime root of the harness.
/// </summary>
public sealed class TicketIndexImporterTests : IDisposable
{
    private const string CoderFile = "T0001_20261214-1608_CODER_import-index.md";

    private readonly TrackingHarness _harness = new();

    public void Dispose() => _harness.Dispose();

    [Fact]
    public void Import_BothSectionsWithAndWithoutBackticksAndTasks_StoresTicketsFromRecordsAndFileNames()
    {
        WriteFile("CODER", "T0001_20261214-1608_CODER_import-index.md");
        WriteFile("ANALYST", "T0002_20261201-0030_ANALYST_choose-stack.md");
        WriteFile("REVIEWER", "T0003_20261202-1000_REVIEWER_review.v2.md");
        WriteFile("TESTER", "T0004_20261203-1100_TESTER_walkthrough.md");
        string index = Index(
            "# Ticket index",
            "",
            "## Active",
            "",
            "- `` · `T0001` · `CODER` · `IN_PROGRESS` — `Load the old index.`",
            "A line of text without a dash is skipped.",
            "## Notes",
            "- This line is in no index section, so it is not a record.",
            "## History",
            "",
            "- · T0002 · ANALYST · DONE — Chose C# — and SQLite · done.",
            "- `GF-7` · `T0003` · `REVIEWER` · `REJECTED` — `Needs changes.`",
            "- GF-8 · T0004 · TESTER · CANCELLED — Not needed.");

        IndexImportResult result = Importer().Import(index);

        Assert.True(result.IsImported, string.Join(Environment.NewLine, result.Problems));
        Assert.Equal(4, result.Imported);
        Assert.Equal(4, result.HighestNumber);
        Assert.Equal(3, result.TasksCreated);
        DateTimeOffset importedAt = Start;
        Assert.Equal(
            [
                new TicketRecord(1, 1, TicketRole.Coder, "import-index", TicketState.InProgress, null,
                    "MAIL/CODER/IN/" + CoderFile, new DateTimeOffset(2026, 12, 14, 13, 8, 0, TimeSpan.Zero), importedAt, null, null),
                new TicketRecord(2, 1, TicketRole.Analyst, "choose-stack", TicketState.Done, "Chose C# — and SQLite · done.",
                    "MAIL/ANALYST/IN/T0002_20261201-0030_ANALYST_choose-stack.md", new DateTimeOffset(2026, 11, 30, 21, 30, 0, TimeSpan.Zero), importedAt, null, null),
                new TicketRecord(3, 2, TicketRole.Reviewer, "review.v2", TicketState.Rejected, "Needs changes.",
                    "MAIL/REVIEWER/IN/T0003_20261202-1000_REVIEWER_review.v2.md", new DateTimeOffset(2026, 12, 2, 7, 0, 0, TimeSpan.Zero), importedAt, null, null),
                new TicketRecord(4, 3, TicketRole.Tester, "walkthrough", TicketState.Cancelled, "Not needed.",
                    "MAIL/TESTER/IN/T0004_20261203-1100_TESTER_walkthrough.md", new DateTimeOffset(2026, 12, 3, 8, 0, 0, TimeSpan.Zero), importedAt, null, null),
            ],
            Enumerable.Range(1, 4).Select(number => _harness.Store.FindTicket(number)));
    }

    /// <summary>The older template has no task field: such a record is a record with an empty task.</summary>
    [Fact]
    public void Import_RecordsWithoutTheTaskField_ShareAMigrationTask()
    {
        WriteFile("CODER", "T0001_20261201-1000_CODER_first.md");
        WriteFile("ANALYST", "T0002_20261201-1001_ANALYST_second.md");

        IndexImportResult result = Importer().Import(Index(
            "## Active", "- `T0001` · `CODER` · `IN_PROGRESS` — `goal`", "## History", "- T0002 · ANALYST · DONE — Chose."));

        Assert.True(result.IsImported, string.Join(Environment.NewLine, result.Problems));
        Assert.Equal(2, result.Imported);
        Assert.Equal(1, result.TasksCreated);
        TaskRecord task = Assert.Single(_harness.Store.ListTasks(TaskState.InProgress));
        Assert.Equal("Тикеты до миграции", task.Title);
        Assert.Equal([1, 2], _harness.Store.ListTicketsByTask(task.Id).Select(ticket => ticket.Number));
        Assert.Equal(["first", "second"], Enumerable.Range(1, 2).Select(number => _harness.Store.FindTicket(number)!.Name));
        Assert.Equal("Chose.", _harness.Store.FindTicket(2)!.Outcome);
    }

    /// <summary>The older file name has a date without a time: the ticket is created at midnight local time, the path is the file as it is.</summary>
    [Fact]
    public void Import_FileNameWithDateOnly_GivesMidnightCreationTimeAndKeepsTheFileNameInThePath()
    {
        WriteFile("ANALYST", "T0076_20261130_ANALYST_rate-release.md");
        WriteFile("CODER", "T0077_20261201-1000_CODER_current.md");

        IndexImportResult result = Importer().Import(Index("## History", "- T0076 · ANALYST · DONE — a", "- T0077 · CODER · DONE — b"));

        Assert.True(result.IsImported, string.Join(Environment.NewLine, result.Problems));
        Assert.Equal(
            new TicketRecord(76, 1, TicketRole.Analyst, "rate-release", TicketState.Done, "a",
                "MAIL/ANALYST/IN/T0076_20261130_ANALYST_rate-release.md", new DateTimeOffset(2026, 11, 29, 21, 0, 0, TimeSpan.Zero), Start),
            _harness.Store.FindTicket(76));
        Assert.Equal("current", _harness.Store.FindTicket(77)!.Name);
    }

    [Fact]
    public void Import_MigrationTitleAlreadyInUse_KeepsTheNamedTaskSeparate()
    {
        WriteFile("CODER", "T0001_20261201-1000_CODER_first.md");
        WriteFile("CODER", "T0002_20261201-1001_CODER_first.md");

        IndexImportResult result = Importer().Import(Index(
            "## Active", "- T0001 · CODER · NEW — a", "- Тикеты до миграции · T0002 · CODER · NEW — b"));

        Assert.True(result.IsImported, string.Join(Environment.NewLine, result.Problems));
        Assert.Equal(["Тикеты до миграции (2)", "Тикеты до миграции"], AllTasks().Select(task => task.Title));
        Assert.Equal([1, 2], Enumerable.Range(1, 2).Select(number => _harness.Store.FindTicket(number)!.TaskId));
    }

    [Fact]
    public void Import_RecordsInBothFormsMixed_AreImported()
    {
        WriteFile("CODER", "T0001_20261201-1000_CODER_first.md");
        WriteFile("CODER", "T0002_20261201-1001_CODER_second.md");
        WriteFile("CODER", "T0003_20261201-1002_CODER_third.md");

        IndexImportResult result = Importer().Import(Index(
            "## History", "- T0001 · CODER · DONE — a", "- · T0002 · CODER · DONE — b", "- GF-5 · T0003 · CODER · DONE — c"));

        Assert.True(result.IsImported, string.Join(Environment.NewLine, result.Problems));
        Assert.Equal(3, result.Imported);
        Assert.Equal(2, result.TasksCreated);
        Assert.Equal([1, 1, 2], Enumerable.Range(1, 3).Select(number => _harness.Store.FindTicket(number)!.TaskId));
    }

    [Fact]
    public void Import_NumbersOutOfOrderWithGaps_NextTicketGetsTheNumberAfterTheHighest()
    {
        WriteFile("CODER", "T0007_20261201-1000_CODER_seventh.md");
        WriteFile("CODER", "T0002_20261201-1001_CODER_second.md");
        WriteFile("CODER", "T0040_20261201-1002_CODER_fortieth.md");
        string index = Index("## History", "- · T0007 · CODER · DONE — a", "- · T0002 · CODER · DONE — b", "- · T0040 · CODER · DONE — c");

        IndexImportResult result = Importer().Import(index);
        IssuedTicket next = _harness.Execute(new GetOrCreateTicket(SessionA, TicketRole.Coder, "next", 1));

        Assert.True(result.IsImported);
        Assert.Equal(40, result.HighestNumber);
        Assert.Equal(41, next.Ticket.Number);
        Assert.Equal([2, 7, 40], _harness.Store.ListTickets(null, TicketState.Done).Select(ticket => ticket.Number));
    }

    [Fact]
    public void Import_Records_WritesOneCreationLineEachWithTheStoredStateAndNoSession()
    {
        WriteFile("CODER", "T0003_20261201-1000_CODER_third.md");
        WriteFile("CODER", "T0001_20261201-1001_CODER_first.md");
        WriteFile("TESTER", "T0002_20261201-1002_TESTER_second.md");
        string index = Index(
            "## Active", "- · T0003 · CODER · NEW — goal", "- · T0001 · CODER · IN_PROGRESS — goal",
            "## History", "- · T0002 · TESTER · DONE — Passed.");

        Assert.True(Importer().Import(index).IsImported);

        const string at = "2026-12-13T17:52:00.0000000Z";
        Assert.Equal(
            [
                new JournalRow(1, at, null, null, "CREATED", "TASK", 1, null, "IN_PROGRESS", null, null),
                new JournalRow(2, at, null, null, "CREATED", "TICKET", 1, null, "IN_PROGRESS", null, "MAIL/CODER/IN/T0001_20261201-1001_CODER_first.md"),
                new JournalRow(3, at, null, null, "CREATED", "TICKET", 2, null, "DONE", "Passed.", "MAIL/TESTER/IN/T0002_20261201-1002_TESTER_second.md"),
                new JournalRow(4, at, null, null, "CREATED", "TICKET", 3, null, "NEW", null, null),
            ],
            _harness.Database.ReadJournal());
    }

    /// <summary>The schema allows a new ticket no path, so it is stored without one; the path the core computes is its file.</summary>
    [Fact]
    public void Import_NewTicket_IsStoredWithoutPathAndCanBePublishedFromItsFile()
    {
        WriteFile("CODER", "T0005_20261214-1608_CODER_waiting.md");

        Assert.True(Importer().Import(Index("## Active", "- · T0005 · CODER · NEW — goal")).IsImported);
        TicketRecord stored = _harness.Store.FindTicket(5)!;
        TicketRecord published = _harness.Execute(new CommitTicket(SessionA, 5));

        Assert.Null(stored.TicketPath);
        Assert.Equal("MAIL/CODER/IN/T0005_20261214-1608_CODER_waiting.md", published.TicketPath);
        Assert.Equal(TicketState.InProgress, published.State);
    }

    /// <summary>One task per different non-empty task field, compared exactly; backticks do not count, "-" and an empty field mean no task.</summary>
    [Fact]
    public void Import_TaskFields_CreateOneTaskPerDifferentNonEmptyValueAndLinkTheirTickets()
    {
        WriteFile("CODER", "T0001_20261201-1000_CODER_a.md");
        WriteFile("CODER", "T0002_20261201-1001_CODER_b.md");
        WriteFile("CODER", "T0003_20261201-1002_CODER_c.md");
        WriteFile("CODER", "T0004_20261201-1003_CODER_d.md");
        WriteFile("CODER", "T0005_20261201-1004_CODER_e.md");
        WriteFile("CODER", "T0006_20261201-1005_CODER_f.md");
        WriteFile("CODER", "T0007_20261201-1006_CODER_g.md");

        IndexImportResult result = Importer().Import(Index(
            "## History",
            "- `Alpha` · T0001 · CODER · DONE — a",
            "- Alpha · T0002 · CODER · DONE — b",
            "- alpha · T0003 · CODER · DONE — c",
            "- Alpha  beta · T0004 · CODER · DONE — d",
            "- - · T0005 · CODER · DONE — e",
            "- · T0006 · CODER · DONE — f",
            "- T0007 · CODER · DONE — g"));

        Assert.True(result.IsImported, string.Join(Environment.NewLine, result.Problems));
        Assert.Equal(4, result.TasksCreated);
        Assert.Equal(["Alpha", "alpha", "Alpha  beta", "Тикеты до миграции"], AllTasks().Select(task => task.Title));
        Assert.Equal([1, 1, 2, 3, 4, 4, 4], Enumerable.Range(1, 7).Select(number => _harness.Store.FindTicket(number)!.TaskId));
    }

    /// <summary>The title is the field, the external ID and the session are empty, creation is the earliest ticket, update is the import.</summary>
    [Fact]
    public void Import_Task_HasTheTitleNoExternalIdNoSessionTheEarliestTicketCreationAndTheImportTime()
    {
        WriteFile("CODER", "T0001_20261205-1000_CODER_later.md");
        WriteFile("CODER", "T0002_20261201-1000_CODER_earlier.md");

        Assert.True(Importer().Import(Index("## History", "- GF-1 · T0001 · CODER · DONE — a", "- GF-1 · T0002 · CODER · DONE — b")).IsImported);

        Assert.Equal(
            [new TaskRecord(1, null, "GF-1", null, TaskState.Done, new DateTimeOffset(2026, 12, 1, 7, 0, 0, TimeSpan.Zero), Start, null, null, null)],
            AllTasks());
    }

    [Theory]
    [InlineData(new[] { "DONE", "DONE" }, TaskState.Done)]
    [InlineData(new[] { "DONE", "REJECTED", "CANCELLED" }, TaskState.Done)]
    [InlineData(new[] { "DONE", "IN_PROGRESS" }, TaskState.InProgress)]
    [InlineData(new[] { "NEW", "DONE" }, TaskState.InProgress)]
    [InlineData(new[] { "NEW" }, TaskState.InProgress)]
    public void Import_Task_IsInProgressWhileAnyTicketIsNotClosedAndDoneOtherwise(string[] ticketStates, TaskState expected)
    {
        List<string> records = [];
        for (int index = 0; index < ticketStates.Length; index++)
        {
            string number = $"T{index + 1:D4}";
            WriteFile("CODER", $"{number}_20261201-100{index}_CODER_ticket{index}.md");
            records.Add($"- Task · {number} · CODER · {ticketStates[index]} — text");
        }

        Assert.True(Importer().Import(Index(["## Active", .. records])).IsImported);

        Assert.Equal([expected], AllTasks().Select(task => task.State));
    }

    /// <summary>The board orders tasks by number, so the numbers follow creation time and then the lowest ticket number.</summary>
    [Fact]
    public void Import_Tasks_AreNumberedByCreationTimeThenByTheLowestTicketNumber()
    {
        WriteFile("CODER", "T0001_20261203-1000_CODER_a.md");
        WriteFile("CODER", "T0002_20261201-1000_CODER_b.md");
        WriteFile("CODER", "T0003_20261202-1000_CODER_c.md");
        WriteFile("CODER", "T0004_20261202-1000_CODER_d.md");
        WriteFile("CODER", "T0005_20261201-1000_CODER_e.md");

        Assert.True(Importer().Import(Index(
            "## History",
            "- Late · T0001 · CODER · DONE — a",
            "- First · T0002 · CODER · DONE — b",
            "- SameTimeHighNumber · T0004 · CODER · DONE — d",
            "- SameTimeLowNumber · T0003 · CODER · DONE — c",
            "- First · T0005 · CODER · DONE — e")).IsImported);

        Assert.Equal(["First", "SameTimeLowNumber", "SameTimeHighNumber", "Late"], AllTasks().Select(task => task.Title));
        Assert.Equal([4, 1, 2, 3, 1], Enumerable.Range(1, 5).Select(number => _harness.Store.FindTicket(number)!.TaskId));
    }

    [Fact]
    public void Import_TasksAndTickets_WriteOneCreationLineEachTasksFirst()
    {
        WriteFile("CODER", "T0002_20261201-1000_CODER_second.md");
        WriteFile("CODER", "T0001_20261201-1001_CODER_first.md");
        WriteFile("CODER", "T0003_20261201-1002_CODER_third.md");

        Assert.True(Importer().Import(Index(
            "## Active", "- Open task · T0001 · CODER · IN_PROGRESS — goal",
            "## History", "- Closed task · T0002 · CODER · DONE — Passed.", "- · T0003 · CODER · DONE — Alone.")).IsImported);

        const string at = "2026-12-13T17:52:00.0000000Z";
        Assert.Equal(
            [
                new JournalRow(1, at, null, null, "CREATED", "TASK", 1, null, "DONE", null, null),
                new JournalRow(2, at, null, null, "CREATED", "TASK", 2, null, "IN_PROGRESS", null, null),
                new JournalRow(3, at, null, null, "CREATED", "TASK", 3, null, "DONE", null, null),
                new JournalRow(4, at, null, null, "CREATED", "TICKET", 1, null, "IN_PROGRESS", null, "MAIL/CODER/IN/T0001_20261201-1001_CODER_first.md"),
                new JournalRow(5, at, null, null, "CREATED", "TICKET", 2, null, "DONE", "Passed.", "MAIL/CODER/IN/T0002_20261201-1000_CODER_second.md"),
                new JournalRow(6, at, null, null, "CREATED", "TICKET", 3, null, "DONE", "Alone.", "MAIL/CODER/IN/T0003_20261201-1002_CODER_third.md"),
            ],
            _harness.Database.ReadJournal());
    }

    /// <summary>The unique indexes of the schema are per task: the same name of a ticket not closed is a problem only inside one task or among the tickets without a task.</summary>
    [Theory]
    [InlineData("Task", "Task", false)]
    [InlineData("", "", false)]
    [InlineData("Task", "Other", true)]
    [InlineData("Task", "", true)]
    public void Import_TwoTicketsNotClosedWithOneName_AreRejectedOnlyInOneTaskOrWithoutATask(string firstTask, string secondTask, bool accepted)
    {
        WriteFile("CODER", "T0001_20261201-1000_CODER_same.md");
        WriteFile("TESTER", "T0002_20261201-1001_TESTER_same.md");

        IndexImportResult result = Importer().Import(Index("## Active", $"- {firstTask} · T0001 · CODER · NEW — a", $"- {secondTask} · T0002 · TESTER · IN_PROGRESS — b"));

        Assert.True(accepted == result.IsImported, string.Join(Environment.NewLine, result.Problems));
        if (!accepted)
        {
            string inTask = firstTask.Length > 0 ? $" in the task '{firstTask}'" : string.Empty;
            Assert.Equal(
                [$"line 3: ticket T0002: the ticket is not closed and has the name 'same', like the ticket T0001, which is not closed either{inTask}."],
                result.Problems.Select(problem => problem.ToString()));
            AssertDatabaseEmpty();
        }
    }

    public static TheoryData<string, string[], string> ProblemRecords => new()
    {
        { "- this is not a record", [], "line 2: the line is not a ticket record" },
        { "- T0001 · CODER — goal", [], "line 2: the line is not a ticket record: expected 3 or 4 fields" },
        { "- · T0001 · CODER · IN_PROGRESS · extra — goal", [], "line 2: the line is not a ticket record: expected 3 or 4 fields" },
        { "- · T0001 · PLUMBER · IN_PROGRESS — goal", [], "line 2: ticket T0001: unknown role 'PLUMBER'." },
        { "- · T0001 · CODER · STUCK — goal", [CoderFile], "line 2: ticket T0001: unknown ticket state 'STUCK'." },
        { "- · T001 · CODER · DONE — goal", [], "line 2: 'T001' is not a ticket number" },
        { "- · X0001 · CODER · DONE — goal", [], "line 2: 'X0001' is not a ticket number" },
        { "- · T0000 · CODER · DONE — goal", [], "line 2: 'T0000' is not a ticket number" },
        { "- · T10000 · CODER · DONE — goal", [], "line 2: 'T10000' is not a ticket number" },
        { "- · T001\0 · CODER · DONE — goal", [], "line 2: 'T001\0' is not a ticket number" },
        { "- · T0001 · CODER · DONE — goal", [], "line 2: ticket T0001: there is no file starting with 'T0001_' in MAIL/CODER/IN/." },
        { "- · T0001 · CODER · DONE — goal", ["T0002_20261214-1608_CODER_other.md"], "line 2: ticket T0001: there is no file starting with 'T0001_'" },
        { "- · T0001 · CODER · DONE — goal", [CoderFile, "T0001_20261214-1700_CODER_copy.md"], "line 2: ticket T0001: 2 files start with 'T0001_'" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_notes.md"], "line 2: ticket T0001: the file name 'T0001_notes.md' does not match" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_20261314-1608_CODER_name.md"], "line 2: ticket T0001: the file name 'T0001_20261314-1608_CODER_name.md' does not match" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_2026121_CODER_name.md"], "line 2: ticket T0001: the file name 'T0001_2026121_CODER_name.md' does not match" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_20261214-16_CODER_name.md"], "line 2: ticket T0001: the file name 'T0001_20261214-16_CODER_name.md' does not match" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_20261232_CODER_name.md"], "line 2: ticket T0001: the file name 'T0001_20261232_CODER_name.md' does not match" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_20261214-1608_TESTER_name.md"], "line 2: ticket T0001: the file name 'T0001_20261214-1608_TESTER_name.md' does not match" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_20261214-1608_CODER_name.txt"], "line 2: ticket T0001: the file name 'T0001_20261214-1608_CODER_name.txt' does not match" },
        { "- · T0001 · CODER · DONE — goal", ["T0001_20261214-1608_CODER_two words.md"], "line 2: ticket T0001: the file name 'T0001_20261214-1608_CODER_two words.md' has a name that is not allowed." },
        { "- · T0001 · CODER · DONE — goal", ["T0001_20261214-1608_CODER_.md"], "line 2: ticket T0001: the file name 'T0001_20261214-1608_CODER_.md' has a name that is not allowed." },
    };

    [Theory]
    [MemberData(nameof(ProblemRecords))]
    public void Import_ProblemRecord_RejectsTheIndexNamingTheLineAndTheReasonAndStoresNothing(string record, string[] coderFiles, string expected)
    {
        foreach (string file in coderFiles)
        {
            WriteFile("CODER", file);
        }

        IndexImportResult result = Importer().Import(Index("## History", record));

        Assert.False(result.IsImported);
        Assert.Contains(result.Problems, problem => problem.ToString().StartsWith(expected, StringComparison.Ordinal));
        Assert.Equal(0, result.Imported);
        AssertDatabaseEmpty();
    }

    [Fact]
    public void Import_NumberRepeats_RejectsTheSecondLine()
    {
        WriteFile("CODER", CoderFile);

        IndexImportResult result = Importer().Import(Index("## History", "- · T0001 · CODER · DONE — a", "- · T0001 · CODER · DONE — b"));

        Assert.Equal(["line 3: ticket T0001: the number is already used on line 2."], result.Problems.Select(problem => problem.ToString()));
        AssertDatabaseEmpty();
    }

    [Theory]
    [InlineData("NEW", "IN_PROGRESS", false)]
    [InlineData("IN_PROGRESS", "IN_PROGRESS", false)]
    [InlineData("DONE", "IN_PROGRESS", true)]
    [InlineData("CANCELLED", "NEW", true)]
    [InlineData("DONE", "DONE", true)]
    public void Import_TwoTicketsWithOneName_RejectedOnlyWhenBothAreNotClosed(string first, string second, bool accepted)
    {
        WriteFile("CODER", "T0001_20261201-1000_CODER_same.md");
        WriteFile("TESTER", "T0002_20261201-1001_TESTER_same.md");

        IndexImportResult result = Importer().Import(Index("## History", $"- · T0001 · CODER · {first} — a", $"- · T0002 · TESTER · {second} — b"));

        Assert.Equal(accepted, result.IsImported);
        if (!accepted)
        {
            Assert.Equal(
                ["line 3: ticket T0002: the ticket is not closed and has the name 'same', like the ticket T0001, which is not closed either."],
                result.Problems.Select(problem => problem.ToString()));
            AssertDatabaseEmpty();
        }
    }

    [Fact]
    public void Import_SeveralProblemLines_ListsAllOfThemInTheOrderOfTheIndex()
    {
        WriteFile("CODER", CoderFile);
        WriteFile("CODER", "T0009_20261201-1000_CODER_nine.md");
        string index = Index(
            "## Active",
            "- · T0001 · CODER · IN_PROGRESS — fine",
            "- junk",
            "## History",
            "- · T0002 · CODER · DONE — no file",
            "- · T0003 · WIZARD · DONE — role",
            "- · T0009 · CODER · SLEEPING — state");

        IndexImportResult result = Importer().Import(index);

        Assert.Equal(
            [
                "line 3: the line is not a ticket record: there is no '—' before the text.",
                "line 5: ticket T0002: there is no file starting with 'T0002_' in MAIL/CODER/IN/.",
                "line 6: ticket T0003: unknown role 'WIZARD'.",
                "line 7: ticket T0009: unknown ticket state 'SLEEPING'.",
            ],
            result.Problems.Select(problem => problem.ToString()));
        AssertDatabaseEmpty();
    }

    [Fact]
    public void Import_TwoProblemsInOneRecord_ListsBoth()
    {
        IndexImportResult result = Importer().Import(Index("## History", "- · T0001 · WIZARD · SLEEPING — goal"));

        Assert.Equal(
            ["line 2: ticket T0001: unknown role 'WIZARD'.", "line 2: ticket T0001: unknown ticket state 'SLEEPING'."],
            result.Problems.Select(problem => problem.ToString()));
    }

    [Fact]
    public void Import_IndexWithoutRecords_IsRejected()
    {
        IndexImportResult result = Importer().Import("# Ticket index\n\n## Active\n\n## History\n");

        Assert.Equal(["the index has no ticket records in its Active and History sections."], result.Problems.Select(problem => problem.ToString()));
    }

    [Fact]
    public void Import_DatabaseWithATask_IsRejectedAndLeftAsItWas()
    {
        WriteFile("CODER", CoderFile);
        _harness.Execute(new GetOrCreateTask(SessionA, "Existing task"));

        IndexImportResult result = Importer().Import(Index("## History", "- · T0001 · CODER · DONE — a"));

        Assert.Equal(
            ["the database is not empty: tickets are loaded only into a database with no tasks and no tickets."],
            result.Problems.Select(problem => problem.ToString()));
        Assert.Equal(0, _harness.Database.CountTickets());
        Assert.Single(_harness.Database.ReadJournal());
    }

    [Fact]
    public void Import_DatabaseWithATicket_IsRejectedAndLeftAsItWas()
    {
        WriteFile("CODER", CoderFile);
        _harness.IssueTicket(name: "existing");

        IndexImportResult result = Importer().Import(Index("## History", "- · T0001 · CODER · DONE — a"));

        Assert.False(result.IsImported);

        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal("existing", _harness.Store.FindTicket(1)!.Name);
        Assert.Single(_harness.Database.ReadJournal());
    }

    [Fact]
    public void Import_SecondTime_IsRejectedBecauseTheDatabaseIsNotEmpty()
    {
        WriteFile("CODER", CoderFile);
        string index = Index("## History", "- · T0001 · CODER · DONE — a");
        Assert.True(Importer().Import(index).IsImported);

        IndexImportResult second = Importer().Import(index);

        Assert.False(second.IsImported);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal(2, _harness.Database.ReadJournal().Count);
    }

    [Fact]
    public void Import_ProblemsAndNonEmptyDatabase_ListsBoth()
    {
        _harness.Execute(new GetOrCreateTask(SessionA, "Existing task"));

        IndexImportResult result = Importer().Import(Index("## History", "- junk"));

        Assert.Equal(2, result.Problems.Count);
        Assert.StartsWith("the database is not empty", result.Problems[0].ToString(), StringComparison.Ordinal);
        Assert.StartsWith("line 2: ", result.Problems[1].ToString(), StringComparison.Ordinal);
    }

    /// <summary>One transaction: when the journal line of the last ticket cannot be written, the tasks and the earlier tickets are not kept either.</summary>
    [Fact]
    public void Import_WriteFailsHalfWay_StoresNothing()
    {
        WriteFile("CODER", "T0001_20261201-1000_CODER_first.md");
        WriteFile("CODER", "T0002_20261201-1001_CODER_second.md");
        string index = Index("## History", "- Task · T0001 · CODER · DONE — a", "- Task · T0002 · CODER · DONE — b");
        _harness.Database.BreakJournal();

        Assert.Throws<SqliteException>(() => Importer().Import(index));
        _harness.Database.RestoreJournal();

        AssertDatabaseEmpty();
    }

    [Fact]
    public void InsertNumberedTicket_NumberOutsideTheSchemaLimit_IsRefusedByTheDatabase()
    {
        DateTimeOffset now = Start;
        TicketRecord tooHigh = new(10000, _harness.DefaultTaskId, TicketRole.Coder, "too-high", TicketState.Done, null, "MAIL/CODER/IN/x.md", now, now);

        Assert.Throws<SqliteException>(() => _harness.Store.Write(transaction =>
        {
            transaction.InsertNumberedTicket(tooHigh);
            return 0;
        }));
        Assert.Equal(0, _harness.Database.CountTickets());
    }

    [Fact]
    public void IsEmpty_FalseWhenTheStoreHoldsATaskOrATicket()
    {
        bool initial = _harness.Store.Write(transaction => transaction.IsEmpty());
        _harness.Execute(new GetOrCreateTask(SessionA, "Task"));
        bool withTask = _harness.Store.Write(transaction => transaction.IsEmpty());
        _harness.Database.InsertTicket(TicketState.Done);
        bool withTicket = _harness.Store.Write(transaction => transaction.IsEmpty());

        Assert.True(initial);
        Assert.False(withTask);
        Assert.False(withTicket);
    }

    private TicketIndexImporter Importer() => new(_harness.Store, _harness.Clock, _harness.Database.DirectoryPath);

    private void AssertDatabaseEmpty()
    {
        Assert.Empty(AllTasks());
        Assert.Equal(0, _harness.Database.CountTickets());
        Assert.Empty(_harness.Database.ReadJournal());
    }

    /// <summary>Every stored task in the order of its number.</summary>
    private List<TaskRecord> AllTasks() =>
        [.. Enum.GetValues<TaskState>().SelectMany(state => _harness.Store.ListTasks(state)).OrderBy(task => task.Id)];

    private void WriteFile(string role, string fileName)
    {
        string directory = Path.Combine(_harness.Database.DirectoryPath, "MAIL", role, "IN");
        Directory.CreateDirectory(directory);
        File.WriteAllText(Path.Combine(directory, fileName), "# ticket");
    }

    /// <summary>The index text: the lines joined, so the first record after a heading line is line 2.</summary>
    private static string Index(params string[] lines) => string.Join("\n", lines) + "\n";
}
