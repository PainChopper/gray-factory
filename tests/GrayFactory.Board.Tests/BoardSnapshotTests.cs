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
    public async Task Snapshot_lists_the_tickets_of_every_task_and_keeps_those_without_a_task()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TaskRecord first = board.CreateTask("first", TaskState.InProgress);
        TaskRecord second = board.CreateTask("second");
        board.CreateTicket(TicketRole.Coder, "of-first", TicketState.InProgress, first.Id);
        board.CreateTicket(TicketRole.Tester, "loose", TicketState.InProgress);
        board.CreateTicket(TicketRole.Reviewer, "closed-of-first", TicketState.Done, first.Id);

        JsonElement snapshot = await GetSnapshotAsync(board);

        JsonElement byTask = snapshot.GetProperty("ticketsByTask");
        Assert.Equal(["T0001", "T0003"], byTask.GetProperty(Key(first)).EnumerateArray().Select(id => id.GetString()));
        Assert.Empty(byTask.GetProperty(Key(second)).EnumerateArray());
        JsonElement loose = snapshot.GetProperty("tickets").EnumerateArray().Single(ticket => ticket.GetProperty("name").GetString() == "loose");
        Assert.Equal(JsonValueKind.Null, loose.GetProperty("taskId").ValueKind);
    }

    [Fact]
    public async Task Snapshot_carries_the_fields_the_page_needs_and_the_path_of_the_database()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TaskRecord task = board.Execute(new GetOrCreateTask(BoardHarness.Session, "with outside number", "GF-40"));
        board.Execute(new ChangeTaskState(BoardHarness.Session, task.Id, TaskState.InProgress));
        board.CreateTicket(TicketRole.Coder, "published", TicketState.Done, task.Id);

        JsonElement snapshot = await GetSnapshotAsync(board);

        Assert.Equal(board.DatabasePath, snapshot.GetProperty("databasePath").GetString());
        Assert.True(snapshot.TryGetProperty("generatedAt", out _));
        JsonElement taskJson = snapshot.GetProperty("tasks")[0];
        Assert.Equal("GF-40", taskJson.GetProperty("externalId").GetString());
        Assert.Equal(BoardHarness.Session, taskJson.GetProperty("claimedInSessionId").GetString());
        Assert.True(taskJson.TryGetProperty("createdAt", out _));
        Assert.True(taskJson.TryGetProperty("updatedAt", out _));
        JsonElement ticketJson = snapshot.GetProperty("tickets")[0];
        Assert.Equal("outcome", ticketJson.GetProperty("outcome").GetString());
        Assert.StartsWith("MAIL/CODER/IN/T0001_", ticketJson.GetProperty("ticketPath").GetString());
    }

    [Fact]
    public async Task Snapshot_of_an_empty_database_is_empty()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();

        JsonElement snapshot = await GetSnapshotAsync(board);

        Assert.Empty(snapshot.GetProperty("tasks").EnumerateArray());
        Assert.Empty(snapshot.GetProperty("tickets").EnumerateArray());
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
