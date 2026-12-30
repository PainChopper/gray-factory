using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GrayFactory.Tracking;

namespace GrayFactory.Board.Tests;

public sealed class BoardSnapshotTests
{
    [Fact]
    public async Task Snapshot_holds_tasks_of_all_seven_states()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTask("new");
        board.CreateTask("in progress", TaskState.InProgress);
        board.CreateTask("paused", TaskState.InProgress, TaskState.Paused);
        board.CreateTask("blocked", TaskState.InProgress, TaskState.Blocked);
        board.CreateTask("in review", TaskState.InProgress, TaskState.InReview);
        board.CreateTask("done", TaskState.InProgress, TaskState.InReview, TaskState.Done);
        board.CreateTask("cancelled", TaskState.Cancelled);

        JsonElement snapshot = await GetSnapshotAsync(board);

        string[] states = [.. snapshot.GetProperty("tasks").EnumerateArray().Select(task => task.GetProperty("state").GetString()!)];
        Assert.Equal(["NEW", "IN_PROGRESS", "PAUSED", "BLOCKED", "IN_REVIEW", "DONE", "CANCELLED"], states);
    }

    [Fact]
    public async Task Snapshot_holds_tickets_of_all_five_states_and_all_roles()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Analyst, "is-new", TicketState.New);
        board.CreateTicket(TicketRole.Coder, "is-progress", TicketState.InProgress);
        board.CreateTicket(TicketRole.Tester, "is-done", TicketState.Done);
        board.CreateTicket(TicketRole.Reviewer, "is-rejected", TicketState.Rejected);
        board.CreateTicket(TicketRole.Coder, "is-cancelled", TicketState.Cancelled);

        JsonElement snapshot = await GetSnapshotAsync(board);

        string[] tickets = [.. snapshot.GetProperty("tickets").EnumerateArray()
            .Select(ticket => $"{ticket.GetProperty("ticketId").GetString()} {ticket.GetProperty("role").GetString()} {ticket.GetProperty("state").GetString()}")];
        Assert.Equal(
        [
            "T0001 ANALYST NEW",
            "T0002 CODER IN_PROGRESS",
            "T0003 TESTER DONE",
            "T0004 REVIEWER REJECTED",
            "T0005 CODER CANCELLED",
        ],
        tickets);
    }

    [Fact]
    public async Task Snapshot_lists_the_tickets_of_every_task()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TaskRecord first = board.CreateTask("first", TaskState.InProgress);
        TaskRecord second = board.CreateTask("second");
        TaskRecord withoutTickets = board.CreateTask("without tickets");
        board.CreateTicket(TicketRole.Coder, "of-first", TicketState.InProgress, first.Id);
        board.CreateTicket(TicketRole.Tester, "of-second", TicketState.InProgress, second.Id);
        board.CreateTicket(TicketRole.Reviewer, "closed-of-first", TicketState.Done, first.Id);

        JsonElement snapshot = await GetSnapshotAsync(board);

        JsonElement byTask = snapshot.GetProperty("ticketsByTask");
        Assert.Equal(["T0001", "T0003"], byTask.GetProperty(Key(first)).EnumerateArray().Select(id => id.GetString()));
        Assert.Equal("T0002", Assert.Single(byTask.GetProperty(Key(second)).EnumerateArray()).GetString());
        Assert.Empty(byTask.GetProperty(Key(withoutTickets)).EnumerateArray());
        Assert.Equal(3, byTask.EnumerateObject().Count());
        JsonElement ofSecond = snapshot.GetProperty("tickets").EnumerateArray().Single(ticket => ticket.GetProperty("name").GetString() == "of-second");
        Assert.Equal(second.Id, ofSecond.GetProperty("taskId").GetInt32());
    }

    [Fact]
    public async Task Snapshot_carries_the_fields_the_page_needs_and_the_path_of_the_database()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TaskRecord task = board.Execute(new GetOrCreateTask(BoardHarness.Session, "with outside number", "GF-40", "claude-code"));
        board.Execute(new ChangeTaskState(BoardHarness.Session, task.Id, TaskState.InProgress, "claude-code"));
        IssuedTicket issued = board.Execute(new GetOrCreateTicket(BoardHarness.Session, TicketRole.Coder, "published", task.Id, "claude-code"));
        string ticketPath = Path.Combine(board.Directory, issued.TicketPath);
        Directory.CreateDirectory(Path.GetDirectoryName(ticketPath)!);
        await File.WriteAllTextAsync(ticketPath, issued.Ticket.TicketId);
        board.Execute(new CommitTicket(BoardHarness.Session, issued.Ticket.Number, "claude-code"));
        board.Execute(new ChangeTicketState(BoardHarness.Session, issued.Ticket.Number, TicketState.Done, "outcome", "claude-code"));

        JsonElement snapshot = await GetSnapshotAsync(board);

        Assert.Equal(board.DatabasePath, snapshot.GetProperty("databasePath").GetString());
        Assert.True(snapshot.TryGetProperty("generatedAt", out _));
        JsonElement taskJson = snapshot.GetProperty("tasks")[0];
        Assert.Equal("GF-40", taskJson.GetProperty("externalId").GetString());
        Assert.Equal("claude-code", taskJson.GetProperty("createdByClient").GetString());
        Assert.Equal(BoardHarness.Session, taskJson.GetProperty("createdInSessionId").GetString());
        Assert.Equal("claude-code", taskJson.GetProperty("claimedByClient").GetString());
        Assert.Equal(BoardHarness.Session, taskJson.GetProperty("claimedInSessionId").GetString());
        Assert.Equal("claude-code", taskJson.GetProperty("lastMovedByClient").GetString());
        Assert.Equal(BoardHarness.Session, taskJson.GetProperty("lastMovedInSessionId").GetString());
        Assert.True(taskJson.TryGetProperty("createdAt", out _));
        Assert.True(taskJson.TryGetProperty("updatedAt", out _));
        JsonElement ticketJson = snapshot.GetProperty("tickets")[0];
        Assert.Equal("outcome", ticketJson.GetProperty("outcome").GetString());
        Assert.StartsWith("MAIL/CODER/IN/T0001_", ticketJson.GetProperty("ticketPath").GetString());
        Assert.Equal("claude-code", ticketJson.GetProperty("createdByClient").GetString());
        Assert.Equal(BoardHarness.Session, ticketJson.GetProperty("createdInSessionId").GetString());
        Assert.Equal("claude-code", ticketJson.GetProperty("lastMovedByClient").GetString());
        Assert.Equal(BoardHarness.Session, ticketJson.GetProperty("lastMovedInSessionId").GetString());
    }

    [Fact]
    public async Task Snapshot_tracks_client_handoffs_and_keeps_null_for_legacy_or_unmarked_entries()
    {
        const string sessionA = BoardHarness.Session;
        const string sessionB = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";
        const string sessionC = "a1a1a1a1a1a1a1a1b2b2b2b2b2b2b2b2c3c3c3c3c3c3c3c3d4d4d4d4d4d4d4d4";

        await using BoardHarness board = await BoardHarness.StartAsync();

        // Handoff task: antigravity creates -> claude-code claims -> codex moves to IN_REVIEW
        TaskRecord handoffTask = board.Execute(new GetOrCreateTask(sessionA, "Handoff task", null, "antigravity"));
        board.Execute(new ChangeTaskState(sessionB, handoffTask.Id, TaskState.InProgress, "claude-code"));
        board.Execute(new ChangeTaskState(sessionC, handoffTask.Id, TaskState.InReview, "codex"));

        // Handoff ticket: antigravity creates -> claude-code publishes & closes
        IssuedTicket handoffTicket = board.Execute(
            new GetOrCreateTicket(sessionA, TicketRole.Coder, "handoff-ticket", handoffTask.Id, "antigravity"));
        string fullPath = Path.Combine(board.Directory, handoffTicket.TicketPath);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        await File.WriteAllTextAsync(fullPath, handoffTicket.Ticket.TicketId);
        board.Execute(new CommitTicket(sessionB, handoffTicket.Ticket.Number, "claude-code"));
        board.Execute(new ChangeTicketState(sessionB, handoffTicket.Ticket.Number, TicketState.Done, "Accepted", "claude-code"));

        // Unmarked task & ticket (simulating rows with NULL client & session, such as pre-0003 ones)
        TaskRecord unmarkedTask = board.Execute(new GetOrCreateTask(null, "Unmarked task", null, null));
        board.Execute(new GetOrCreateTicket(null, TicketRole.Analyst, "unmarked-ticket", unmarkedTask.Id, null));

        // Direct SQL task & ticket without any Journal row
        using (Microsoft.Data.Sqlite.SqliteConnection connection = new($"Data Source={board.DatabasePath};Pooling=False"))
        {
            await connection.OpenAsync();
            await using Microsoft.Data.Sqlite.SqliteCommand command = connection.CreateCommand();
            command.CommandText = """
                INSERT INTO Tasks (Title, State, CreatedAt, UpdatedAt)
                VALUES ('Direct task without journal', 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z');
                INSERT INTO Tickets (TaskId, Role, Name, State, CreatedAt, UpdatedAt)
                VALUES (1, 'TESTER', 'direct-without-journal', 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z');
                """;
            await command.ExecuteNonQueryAsync();
        }

        JsonElement snapshot = await GetSnapshotAsync(board);
        JsonElement[] tasks = [.. snapshot.GetProperty("tasks").EnumerateArray()];
        JsonElement[] tickets = [.. snapshot.GetProperty("tickets").EnumerateArray()];

        Assert.Equal(3, tasks.Length);
        Assert.Equal(3, tickets.Length);

        JsonElement handoffTaskJson = tasks[0];
        Assert.Equal("antigravity", handoffTaskJson.GetProperty("createdByClient").GetString());
        Assert.Equal(sessionA, handoffTaskJson.GetProperty("createdInSessionId").GetString());
        Assert.Equal("claude-code", handoffTaskJson.GetProperty("claimedByClient").GetString());
        Assert.Equal(sessionB, handoffTaskJson.GetProperty("claimedInSessionId").GetString());
        Assert.Equal("codex", handoffTaskJson.GetProperty("lastMovedByClient").GetString());
        Assert.Equal(sessionC, handoffTaskJson.GetProperty("lastMovedInSessionId").GetString());

        JsonElement handoffTicketJson = tickets[0];
        Assert.Equal("antigravity", handoffTicketJson.GetProperty("createdByClient").GetString());
        Assert.Equal(sessionA, handoffTicketJson.GetProperty("createdInSessionId").GetString());
        Assert.Equal("claude-code", handoffTicketJson.GetProperty("lastMovedByClient").GetString());
        Assert.Equal(sessionB, handoffTicketJson.GetProperty("lastMovedInSessionId").GetString());

        foreach (JsonElement nullTask in new[] { tasks[1], tasks[2] })
        {
            Assert.Equal(JsonValueKind.Null, nullTask.GetProperty("createdByClient").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTask.GetProperty("createdInSessionId").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTask.GetProperty("claimedByClient").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTask.GetProperty("claimedInSessionId").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTask.GetProperty("lastMovedByClient").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTask.GetProperty("lastMovedInSessionId").ValueKind);
        }

        foreach (JsonElement nullTicket in new[] { tickets[1], tickets[2] })
        {
            Assert.Equal(JsonValueKind.Null, nullTicket.GetProperty("createdByClient").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTicket.GetProperty("createdInSessionId").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTicket.GetProperty("lastMovedByClient").ValueKind);
            Assert.Equal(JsonValueKind.Null, nullTicket.GetProperty("lastMovedInSessionId").ValueKind);
        }
    }

    [Fact]
    public async Task Snapshot_carries_task_descriptions_and_links_between_tasks()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TaskRecord first = board.Execute(new GetOrCreateTask(BoardHarness.Session, "first", Description: "Why: a test\nDone when: read"));
        TaskRecord second = board.CreateTask("second");
        TaskRecord third = board.CreateTask("third");
        board.Execute(new LinkTasks(BoardHarness.Session, first.Id, TaskLinkKind.Blocks, second.Id));
        board.Execute(new LinkTasks(BoardHarness.Session, third.Id, TaskLinkKind.Related, second.Id));

        JsonElement snapshot = await GetSnapshotAsync(board);

        JsonElement[] tasks = [.. snapshot.GetProperty("tasks").EnumerateArray()];
        Assert.Equal("Why: a test\nDone when: read", tasks[0].GetProperty("description").GetString());
        Assert.Equal(JsonValueKind.Null, tasks[1].GetProperty("description").ValueKind);
        string[] links = [.. snapshot.GetProperty("taskLinks").EnumerateArray()
            .Select(link => $"{link.GetProperty("kind").GetString()} {link.GetProperty("fromTaskId").GetInt32()} {link.GetProperty("toTaskId").GetInt32()}")];
        Assert.Equal([$"BLOCKS {first.Id} {second.Id}", $"RELATED {second.Id} {third.Id}"], links);
    }

    /// <summary>The time of the last return equals the update time of the task: wait-for-review.mjs tells a fresh return by it.</summary>
    [Fact]
    public async Task Snapshot_carries_the_returns_of_every_task_newest_first()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TaskRecord returned = board.CreateTask("returned", TaskState.InProgress, TaskState.InReview);
        board.CreateTask("never returned");
        board.Execute(new ReturnTask(null, returned.Id, "First", Client: "owner"));
        board.Execute(new ChangeTaskState(BoardHarness.Session, returned.Id, TaskState.InReview));
        board.Execute(new ReturnTask(null, returned.Id, "Second", ["MAIL/LEAD/IN/a.png"], "owner"));

        JsonElement[] tasks = [.. (await GetSnapshotAsync(board)).GetProperty("tasks").EnumerateArray()];

        JsonElement[] returns = [.. tasks[0].GetProperty("returns").EnumerateArray()];
        Assert.Equal(["Second\nMAIL/LEAD/IN/a.png", "First"], returns.Select(entry => entry.GetProperty("note").GetString()));
        Assert.Equal(tasks[0].GetProperty("updatedAt").GetString(), returns[0].GetProperty("at").GetString());
        Assert.Empty(tasks[1].GetProperty("returns").EnumerateArray());
    }

    [Fact]
    public async Task Snapshot_of_an_empty_database_is_empty()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();

        JsonElement snapshot = await GetSnapshotAsync(board);

        Assert.Empty(snapshot.GetProperty("tasks").EnumerateArray());
        Assert.Empty(snapshot.GetProperty("tickets").EnumerateArray());
        Assert.Empty(snapshot.GetProperty("links").EnumerateArray());
        Assert.Empty(snapshot.GetProperty("taskLinks").EnumerateArray());
    }

    [Fact]
    public async Task Snapshot_includes_links_extracted_from_ticket_statements_in_camel_case_json()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Analyst, "seed", TicketState.Done);
        TicketRecord second = board.CreateTicket(TicketRole.Coder, "consumer", TicketState.InProgress);
        TicketRecord third = board.CreateTicket(TicketRole.Tester, "verifier", TicketState.InProgress);
        board.CreateTicket(TicketRole.Reviewer, "unrelated", TicketState.InProgress);

        string seedReportPath = Path.Combine(board.Directory, "MAIL/ANALYST/OUT/T0001_20261215-0001_ANALYST_seed_report.md");
        Directory.CreateDirectory(Path.GetDirectoryName(seedReportPath)!);
        await File.WriteAllTextAsync(seedReportPath, "Retrospective mention of T0004 must not create a link.");

        await File.WriteAllTextAsync(
            Path.Combine(board.Directory, second.TicketPath!),
            """
            # `T0002` — Consumer

            ## Summary

            - Report MAIL/ANALYST/OUT/T0001_20261215-0001_ANALYST_seed_report.md
            - Coordination with T0003

            ```text
            T0004
            ```

            ## Scope

            - Входит: T0001
            - Не входит: T0004

            ## WriteAllowlist

            - T0004

            ## Outputs

            - T0004
            """);

        await File.WriteAllTextAsync(
            Path.Combine(board.Directory, third.TicketPath!),
            """
            # T0003 — Verifier

            ## Steps

            - Verify T0001 and T0002 and ignore T9999
            """);

        JsonElement snapshot = await GetSnapshotAsync(board);

        JsonElement[] links = [.. snapshot.GetProperty("links").EnumerateArray()];
        Assert.Equal(4, links.Length);

        AssertLink(links[0], "T0001", "T0002", "strong", "back", ["Summary", "Scope"]);
        AssertLink(links[1], "T0003", "T0002", "strong", "forward", ["Summary"]);
        AssertLink(links[2], "T0001", "T0003", "weak", "back", ["Steps"]);
        AssertLink(links[3], "T0002", "T0003", "weak", "back", ["Steps"]);
    }

    [Fact]
    public async Task Reading_the_snapshot_changes_nothing_in_the_database()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTask("one", TaskState.InProgress);
        board.CreateTicket(TicketRole.Coder, "one", TicketState.InProgress);
        byte[] before = await ReadDatabaseFilesAsync(board);

        await GetSnapshotAsync(board);

        Assert.Equal(before, await ReadDatabaseFilesAsync(board));
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("PATCH")]
    [InlineData("DELETE")]
    public async Task Snapshot_route_accepts_only_reading(string method)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();

        using HttpResponseMessage response = await board.Client.SendAsync(new HttpRequestMessage(new HttpMethod(method), "/api/board"));

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
    }

    [Fact]
    public async Task Host_listens_only_on_the_loopback_address()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();

        Assert.All(board.ListeningAddresses, address => Assert.StartsWith("http://127.0.0.1:", address));
    }

    [Fact]
    public async Task Host_serves_the_built_page_from_the_web_root()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        await File.WriteAllTextAsync(Path.Combine(board.WebRoot, "index.html"), "<html>board page</html>");

        string page = await board.Client.GetStringAsync("/");

        Assert.Equal("<html>board page</html>", page);
    }

    private static string Key(TaskRecord task) => task.Id.ToString(System.Globalization.CultureInfo.InvariantCulture);

    private static void AssertLink(
        JsonElement link,
        string expectedFrom,
        string expectedTo,
        string expectedStrength,
        string expectedDirection,
        string[] expectedSections)
    {
        Assert.Equal(expectedFrom, link.GetProperty("from").GetString());
        Assert.Equal(expectedTo, link.GetProperty("to").GetString());
        Assert.Equal(expectedStrength, link.GetProperty("strength").GetString());
        Assert.Equal(expectedDirection, link.GetProperty("direction").GetString());
        string[] actualSections = [.. link.GetProperty("sections").EnumerateArray().Select(section => section.GetString()!)];
        Assert.Equal(expectedSections, actualSections);
    }

    private static async Task<JsonElement> GetSnapshotAsync(BoardHarness board) =>
        await board.Client.GetFromJsonAsync<JsonElement>("/api/board");

    /// <summary>The bytes of the database file and of its write-ahead log, which together hold its content.</summary>
    private static async Task<byte[]> ReadDatabaseFilesAsync(BoardHarness board)
    {
        List<byte> bytes = [];
        foreach (string path in new[] { board.DatabasePath, board.DatabasePath + "-wal" })
        {
            if (File.Exists(path))
            {
                using FileStream stream = new(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                using MemoryStream copy = new();
                await stream.CopyToAsync(copy);
                bytes.AddRange(copy.ToArray());
            }
        }

        return [.. bytes];
    }
}
