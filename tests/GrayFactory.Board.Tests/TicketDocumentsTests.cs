using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GrayFactory.Tracking;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Board.Tests;

public sealed class TicketDocumentsTests
{
    [Fact]
    public async Task Ticket_with_a_report_returns_both_texts()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TicketRecord ticket = board.CreateTicket(TicketRole.Coder, "with-report", TicketState.Done);
        WriteReport(board, "MAIL/CODER/OUT/T0001_20990101-1200_CODER_with-report_report.md", "# the report");

        (HttpStatusCode status, JsonElement documents) = await GetDocumentsAsync(board, ticket.TicketId);

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("T0001", documents.GetProperty("ticketId").GetString());
        Assert.Equal("CODER", documents.GetProperty("role").GetString());
        Assert.True(documents.GetProperty("hasTicket").GetBoolean());
        Assert.Equal("T0001", documents.GetProperty("ticketText").GetString());
        Assert.True(documents.GetProperty("hasReport").GetBoolean());
        Assert.Equal("# the report", documents.GetProperty("reportText").GetString());
        Assert.Equal("MAIL/CODER/OUT/T0001_20990101-1200_CODER_with-report_report.md", documents.GetProperty("reportPath").GetString());
    }

    [Fact]
    public async Task Ticket_without_a_report_has_an_empty_report_and_a_flag()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TicketRecord ticket = board.CreateTicket(TicketRole.Coder, "no-report", TicketState.InProgress);

        (HttpStatusCode status, JsonElement documents) = await GetDocumentsAsync(board, ticket.TicketId);

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.True(documents.GetProperty("hasTicket").GetBoolean());
        Assert.False(documents.GetProperty("hasReport").GetBoolean());
        Assert.Equal(JsonValueKind.Null, documents.GetProperty("reportText").ValueKind);
    }

    [Fact]
    public async Task Report_of_another_ticket_or_role_is_not_taken()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Coder, "first", TicketState.InProgress);
        WriteReport(board, "MAIL/CODER/OUT/T0002_20990101-1200_CODER_second_report.md", "other ticket");
        WriteReport(board, "MAIL/TESTER/OUT/T0001_20990101-1200_TESTER_first_report.md", "other role");

        (_, JsonElement documents) = await GetDocumentsAsync(board, "T0001");

        Assert.False(documents.GetProperty("hasReport").GetBoolean());
    }

    [Fact]
    public async Task Ticket_without_its_file_has_an_empty_ticket_and_a_flag()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TicketRecord ticket = board.CreateTicket(TicketRole.Coder, "lost-file", TicketState.InProgress);
        File.Delete(Path.Combine(board.Directory, ticket.TicketPath!));

        (HttpStatusCode status, JsonElement documents) = await GetDocumentsAsync(board, ticket.TicketId);

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.False(documents.GetProperty("hasTicket").GetBoolean());
        Assert.Equal(JsonValueKind.Null, documents.GetProperty("ticketText").ValueKind);
    }

    /// <summary>An agent or an editor may hold a file open for writing while the card is opened.</summary>
    [Fact]
    public async Task Files_held_open_for_writing_are_read()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        TicketRecord ticket = board.CreateTicket(TicketRole.Coder, "busy", TicketState.Done);
        const string report = "MAIL/CODER/OUT/T0001_20990101-1200_CODER_busy_report.md";
        WriteReport(board, report, "# the report");

        using FileStream ticketWriter = OpenForWriting(Path.Combine(board.Directory, ticket.TicketPath!));
        using FileStream reportWriter = OpenForWriting(Path.Combine(board.Directory, report));
        (HttpStatusCode status, JsonElement documents) = await GetDocumentsAsync(board, ticket.TicketId);

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("T0001", documents.GetProperty("ticketText").GetString());
        Assert.Equal("# the report", documents.GetProperty("reportText").GetString());
    }

    /// <summary>A file can disappear between the check that it exists and the read; the card then treats it as missing.</summary>
    [Theory]
    [InlineData("gone.md")]
    [InlineData("gone/gone.md")]
    public void Reading_a_file_that_is_gone_gives_no_text(string relativePath)
    {
        string path = Path.Combine(Path.GetTempPath(), $"gf-gone-{Guid.NewGuid():N}", relativePath);

        Assert.Null(SharedFile.TryReadAllText(path));
    }

    [Fact]
    public async Task New_ticket_without_a_path_has_no_ticket_text()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Coder, "unpublished", TicketState.New);

        (HttpStatusCode status, JsonElement documents) = await GetDocumentsAsync(board, "T0001");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.False(documents.GetProperty("hasTicket").GetBoolean());
    }

    [Fact]
    public async Task Unknown_ticket_number_is_not_found()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();

        (HttpStatusCode status, _) = await GetDocumentsAsync(board, "T9999");

        Assert.Equal(HttpStatusCode.NotFound, status);
    }

    [Theory]
    [InlineData("T001")]
    [InlineData("T00011")]
    [InlineData("t0001")]
    [InlineData("0001")]
    [InlineData("T00x1")]
    [InlineData("T0001%0A")]
    [InlineData("..")]
    [InlineData("..%2F..%2Fstate.db")]
    public async Task Malformed_ticket_number_is_refused_without_reading_a_file(string ticketId)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();

        using HttpResponseMessage response = await board.Client.GetAsync($"/api/tickets/{ticketId}/documents");

        Assert.True(response.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.NotFound, response.StatusCode.ToString());
    }

    [Fact]
    public async Task Line_feed_after_the_number_of_an_existing_ticket_is_refused()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Coder, "line-feed", TicketState.InProgress);

        using HttpResponseMessage response = await board.Client.GetAsync("/api/tickets/T0001%0A/documents");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("state.db")]
    [InlineData("MAIL/../state.db")]
    [InlineData("../outside.md")]
    [InlineData("MAILBOX/T0001.md")]
    public async Task Ticket_path_outside_mail_is_not_read(string path)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Coder, "escapes", TicketState.InProgress);
        await File.WriteAllTextAsync(Path.Combine(board.Directory, "MAILBOX_T0001.md"), "secret");
        System.IO.Directory.CreateDirectory(Path.Combine(board.Directory, "MAILBOX"));
        await File.WriteAllTextAsync(Path.Combine(board.Directory, "MAILBOX", "T0001.md"), "secret");
        await File.WriteAllTextAsync(Path.Combine(System.IO.Directory.GetParent(board.Directory)!.FullName, "outside.md"), "secret");
        SetTicketPath(board, path);

        (HttpStatusCode status, JsonElement documents) = await GetDocumentsAsync(board, "T0001");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.False(documents.GetProperty("hasTicket").GetBoolean());
        Assert.Equal(JsonValueKind.Null, documents.GetProperty("ticketText").ValueKind);
        File.Delete(Path.Combine(System.IO.Directory.GetParent(board.Directory)!.FullName, "outside.md"));
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("PATCH")]
    [InlineData("DELETE")]
    public async Task Documents_route_accepts_only_reading(string method)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Coder, "read-only", TicketState.InProgress);

        using HttpResponseMessage response = await board.Client.SendAsync(new HttpRequestMessage(new HttpMethod(method), "/api/tickets/T0001/documents"));

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
    }

    private static FileStream OpenForWriting(string path) => new(path, FileMode.Open, FileAccess.Write, FileShare.Read);

    private static void WriteReport(BoardHarness board, string relativePath, string text)
    {
        string full = Path.Combine(board.Directory, relativePath);
        System.IO.Directory.CreateDirectory(Path.GetDirectoryName(full)!);
        File.WriteAllText(full, text);
    }

    /// <summary>Points the ticket at <paramref name="path"/> straight in the database, the way a damaged record would.</summary>
    private static void SetTicketPath(BoardHarness board, string path)
    {
        using SqliteConnection connection = new($"Data Source={board.DatabasePath};Pooling=False");
        connection.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "UPDATE Tickets SET TicketPath = $path WHERE Number = 1";
        command.Parameters.AddWithValue("$path", path);
        command.ExecuteNonQuery();
    }

    private static async Task<(HttpStatusCode Status, JsonElement Body)> GetDocumentsAsync(BoardHarness board, string ticketId)
    {
        using HttpResponseMessage response = await board.Client.GetAsync($"/api/tickets/{ticketId}/documents");
        JsonElement body = response.IsSuccessStatusCode ? await response.Content.ReadFromJsonAsync<JsonElement>() : default;
        return (response.StatusCode, body);
    }
}
