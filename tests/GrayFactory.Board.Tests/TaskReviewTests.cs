using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using GrayFactory.Tracking;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Board.Tests;

public sealed class TaskReviewTests
{
    private const int MaxFileBytes = 5 * 1_048_576;
    private const string Stamp = "20261223-1052";

    [Fact]
    public async Task Accept_closes_the_task_in_the_name_of_the_owner()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);

        using HttpResponseMessage response = await PostAsync(board, task.Id, new { decision = "accept" });

        await AssertStateAsync(response, task.Id, "DONE");
        Assert.Equal(TaskState.Done, board.Store.FindTask(task.Id)!.State);
    }

    [Fact]
    public async Task Return_without_files_keeps_the_note_beside_the_description()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        board.Execute(new SetTaskDescription(BoardHarness.Session, task.Id, "Text"));

        using HttpResponseMessage response = await PostAsync(board, task.Id, new { decision = "return", note = " Again " });

        await AssertStateAsync(response, task.Id, "IN_PROGRESS");
        Assert.Equal("Text", board.Store.FindTask(task.Id)!.Description);
        Assert.Equal("Again", Assert.Single(ReturnsOf(board, task)).Note);
        Assert.Empty(SavedFiles(board));
    }

    [Fact]
    public async Task Return_saves_the_files_and_names_them_below_the_note()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);

        using HttpResponseMessage response = await PostAsync(board, task.Id, Return(
            File("shot.png", 1, 2), File("shot.png", 3), File(@"..\..\dir/sub/no:te?.txt", 4), File("..", 5)));

        await AssertStateAsync(response, task.Id, "IN_PROGRESS");
        string prefix = $"task{task.Id}_{Stamp}_";
        string[] names = [$"{prefix}shot.png", $"{prefix}shot-2.png", $"{prefix}note.txt", $"{prefix}file"];
        Assert.Equal(names.Order(StringComparer.Ordinal), SavedFiles(board));
        Assert.Equal([3], ReadSaved(board, $"{prefix}shot-2.png"));
        Assert.Equal(
            "Note\n" + string.Join('\n', names.Select(name => $"MAIL/LEAD/IN/{name}")),
            Assert.Single(ReturnsOf(board, task)).Note);
    }

    [Fact]
    public async Task A_second_return_in_the_same_minute_does_not_overwrite_the_file_of_the_first()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        using HttpResponseMessage first = await PostAsync(board, task.Id, Return(File("shot.png", 1)));
        board.Execute(new ChangeTaskState(BoardHarness.Session, task.Id, TaskState.InReview));

        using HttpResponseMessage second = await PostAsync(board, task.Id, Return(File("shot.png", 2)));

        await AssertStateAsync(second, task.Id, "IN_PROGRESS");
        Assert.Equal([1], ReadSaved(board, $"task{task.Id}_{Stamp}_shot.png"));
        Assert.Equal([2], ReadSaved(board, $"task{task.Id}_{Stamp}_shot-2.png"));
    }

    [Fact]
    public async Task Four_files_of_the_largest_size_pass()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        byte[] content = new byte[MaxFileBytes];

        using HttpResponseMessage response = await PostAsync(board, task.Id, Return(
            [.. Enumerable.Range(1, 4).Select(index => new { name = $"{index}.bin", content })]));

        await AssertStateAsync(response, task.Id, "IN_PROGRESS");
        Assert.Equal(4, SavedFiles(board).Length);
    }

    public static TheoryData<string> RefusedReturns => new() { "five files", "too large a file", "blank note", "no note", "too long", "no name" };

    [Theory]
    [MemberData(nameof(RefusedReturns))]
    public async Task A_refused_return_leaves_no_files_and_changes_nothing(string refused)
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        object one = File("a.png", 1);
        object body = refused switch
        {
            "five files" => Return([one, one, one, one, one]),
            "too large a file" => Return(one, new { name = "big.bin", content = new byte[MaxFileBytes + 1] }),
            "blank note" => new { decision = "return", note = "  ", files = new[] { one } },
            "no note" => new { decision = "return", files = new[] { one } },
            "too long" => new { decision = "return", note = new string('n', 2001), files = new[] { one } },
            _ => Return(one, new { content = new byte[] { 1 } }),
        };

        using HttpResponseMessage response = await PostAsync(board, task.Id, body);

        await AssertRefusedAsync(response, HttpStatusCode.BadRequest, "INVALID_ARGUMENT");
        Assert.Empty(SavedFiles(board));
        Assert.Equal(task, board.Store.FindTask(task.Id));
    }

    [Fact]
    public async Task Refusals_of_the_core_keep_their_code_and_leave_no_files()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = board.CreateTask("Task", TaskState.InProgress);

        using HttpResponseMessage accept = await PostAsync(board, task.Id, new { decision = "accept" });
        using HttpResponseMessage returned = await PostAsync(board, task.Id, Return(File("a.png", 1)));
        using HttpResponseMessage missing = await PostAsync(board, 77, Return(File("a.png", 1)));
        using HttpResponseMessage acceptMissing = await PostAsync(board, 77, new { decision = "accept" });
        using HttpResponseMessage unknown = await PostAsync(board, task.Id, new { decision = "drop" });

        await AssertRefusedAsync(accept, HttpStatusCode.Conflict, "INVALID_TRANSITION");
        await AssertRefusedAsync(returned, HttpStatusCode.Conflict, "INVALID_TRANSITION");
        await AssertRefusedAsync(missing, HttpStatusCode.NotFound, "NOT_FOUND");
        await AssertRefusedAsync(acceptMissing, HttpStatusCode.NotFound, "NOT_FOUND");
        await AssertRefusedAsync(unknown, HttpStatusCode.BadRequest, "INVALID_ARGUMENT");
        Assert.Empty(SavedFiles(board));
        Assert.Equal(task, board.Store.FindTask(task.Id));
    }

    [Fact]
    public async Task A_failure_while_saving_removes_only_the_files_of_the_request()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        string inbox = Path.Combine(board.Directory, "MAIL", "LEAD", "IN");
        Directory.CreateDirectory(Path.Combine(inbox, $"task{task.Id}_{Stamp}_b.png"));
        await System.IO.File.WriteAllBytesAsync(Path.Combine(inbox, "earlier.png"), [9]);

        using HttpResponseMessage response = await PostAsync(board, task.Id, Return(File("a.png", 1), File("b.png", 2)));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal(["earlier.png"], SavedFiles(board));
        Assert.Equal(task, board.Store.FindTask(task.Id));
    }

    [Fact]
    public async Task A_command_that_throws_leaves_no_files()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        await using (SqliteConnection connection = new($"Data Source={board.DatabasePath};Pooling=False"))
        {
            await connection.OpenAsync();
            await using SqliteCommand command = connection.CreateCommand();
            command.CommandText = "CREATE TRIGGER fail_update BEFORE UPDATE ON Tasks BEGIN SELECT RAISE(ABORT, 'test'); END";
            await command.ExecuteNonQueryAsync();
        }

        using HttpResponseMessage response = await PostAsync(board, task.Id, Return(File("a.png", 1)));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Empty(SavedFiles(board));
        Assert.Equal(task, board.Store.FindTask(task.Id));
    }

    [Theory]
    [InlineData("accept")]
    [InlineData("return")]
    public async Task A_review_after_a_newer_version_upgraded_the_database_gets_503_and_changes_nothing(string decision)
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        await using (SqliteConnection connection = new($"Data Source={board.DatabasePath};Pooling=False"))
        {
            await connection.OpenAsync();
            await using SqliteCommand command = connection.CreateCommand();
            command.CommandText = "INSERT INTO SchemaVersions (ScriptName, Applied) VALUES ('GrayFactory.Tracking.Sqlite.Scripts.9999_FromNewerServer.sql', '2026-12-23 00:00:00')";
            await command.ExecuteNonQueryAsync();
        }

        using HttpResponseMessage response = await PostAsync(board, task.Id, new { decision, note = "Note", files = new[] { File("a.png", 1) } });

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        JsonElement body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Contains("newer version", body.GetProperty("error").GetString(), StringComparison.Ordinal);
        Assert.Empty(SavedFiles(board));
        Assert.Equal(task, board.Store.FindTask(task.Id));
    }

    [Theory]
    [InlineData("text/plain", true)]
    [InlineData("application/x-www-form-urlencoded", true)]
    [InlineData(null, true)]
    [InlineData(null, false)]
    public async Task A_request_a_foreign_page_can_send_without_a_preflight_changes_nothing(string? contentType, bool withBody)
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        using HttpRequestMessage request = new(HttpMethod.Post, $"/api/tasks/{task.Id}/review");
        if (withBody)
        {
            // A byte array content carries no Content-Type unless one is set.
            request.Content = new ByteArrayContent(Encoding.UTF8.GetBytes("""{"decision":"accept"}"""));
            request.Content.Headers.ContentType = contentType is null ? null : new MediaTypeHeaderValue(contentType);
        }

        using HttpResponseMessage response = await board.Client.SendAsync(request);

        Assert.InRange((int)response.StatusCode, 400, 499);
        Assert.Equal(task, board.Store.FindTask(task.Id));
    }

    [Fact]
    public async Task A_body_above_the_request_limit_gets_413()
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        using HttpRequestMessage request = new(HttpMethod.Post, $"/api/tasks/{task.Id}/review")
        {
            Content = JsonContent.Create(Return(new { name = "big.bin", content = new byte[23_000_000] })),
        };
        await request.Content.LoadIntoBufferAsync();
        request.Headers.ExpectContinue = true;

        using HttpResponseMessage response = await board.Client.SendAsync(request);

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, response.StatusCode);
        Assert.Empty(SavedFiles(board));
    }

    [Theory]
    [InlineData("127.0.0.1", HttpStatusCode.OK)]
    [InlineData("localhost", HttpStatusCode.OK)]
    [InlineData("evil.example", HttpStatusCode.BadRequest)]
    public async Task Only_the_loopback_host_names_are_answered(string host, HttpStatusCode expected)
    {
        await using BoardHarness board = await StartAsync();
        TaskRecord task = CreateInReview(board);
        string authority = $"{host}:{board.Client.BaseAddress!.Port}";
        using HttpRequestMessage read = new(HttpMethod.Get, "/api/board");
        read.Headers.Host = authority;
        using HttpRequestMessage write = new(HttpMethod.Post, $"/api/tasks/{task.Id}/review")
        {
            Content = JsonContent.Create(new { decision = "accept" }),
        };
        write.Headers.Host = authority;

        using HttpResponseMessage readResponse = await board.Client.SendAsync(read);
        using HttpResponseMessage writeResponse = await board.Client.SendAsync(write);

        Assert.Equal(expected, readResponse.StatusCode);
        Assert.Equal(expected, writeResponse.StatusCode);
        Assert.Equal(expected == HttpStatusCode.OK ? TaskState.Done : TaskState.InReview, board.Store.FindTask(task.Id)!.State);
    }

    private static Task<BoardHarness> StartAsync() => BoardHarness.StartAsync(new FixedTimeProvider());

    private static TaskRecord CreateInReview(BoardHarness board) =>
        board.CreateTask("Task", TaskState.InProgress, TaskState.InReview);

    private static IReadOnlyList<TaskReturn> ReturnsOf(BoardHarness board, TaskRecord task) =>
        board.Store.FindTaskWithLinks(task.Id)!.Returns;

    private static object File(string name, params byte[] content) => new { name, content };

    private static object Return(params object[] files) => new { decision = "return", note = "Note", files };

    private static Task<HttpResponseMessage> PostAsync(BoardHarness board, int taskId, object body) =>
        board.Client.PostAsJsonAsync($"/api/tasks/{taskId}/review", body);

    private static async Task AssertStateAsync(HttpResponseMessage response, int taskId, string state)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        JsonElement body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((taskId, state), (body.GetProperty("taskId").GetInt32(), body.GetProperty("state").GetString()));
    }

    private static async Task AssertRefusedAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        JsonElement body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(code, body.GetProperty("code").GetString());
        Assert.False(string.IsNullOrEmpty(body.GetProperty("error").GetString()));
    }

    private static string[] SavedFiles(BoardHarness board)
    {
        string inbox = Path.Combine(board.Directory, "MAIL", "LEAD", "IN");
        return Directory.Exists(inbox)
            ? [.. Directory.GetFiles(inbox).Select(path => Path.GetFileName(path)).Order(StringComparer.Ordinal)]
            : [];
    }

    private static byte[] ReadSaved(BoardHarness board, string name) =>
        System.IO.File.ReadAllBytes(Path.Combine(board.Directory, "MAIL", "LEAD", "IN", name));
}
