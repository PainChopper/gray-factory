using System.Net.Http.Json;
using System.Text.Json;
using GrayFactory.Tracking;

namespace GrayFactory.Board.Tests;

public sealed class ReportSectionTests
{
    [Theory]
    [InlineData("none")]
    [InlineData("- none")]
    [InlineData("none. Nothing stopped the work.")]
    [InlineData("**None**")]
    [InlineData("Нет.")]
    [InlineData("- Нет. Все проверки выполнены.")]
    [InlineData("нет (см. выше)")]
    [InlineData("Нет — всё выполнено")]
    [InlineData("- Нет блокировок. Но сборка долгая.")]
    [InlineData("- Не было.")]
    [InlineData("- Не заблокировано. Всё выполнено.")]
    [InlineData("")]
    public void Negative_answer_leaves_the_section_empty(string body)
    {
        ReportSections sections = ReportSectionParser.Parse(["## BLOCKED", "", body, "", "## OUT_OF_SCOPE", body]);

        Assert.Equal(default, sections);
    }

    [Theory]
    [InlineData("Нет доступа к серверу.")]
    [InlineData("- Нетронутыми остались тесты.")]
    [InlineData("- Не было доступа к ключу.")]
    [InlineData("Nonexistent path stopped the check.")]
    [InlineData("- Проверка не выполнена.")]
    public void Any_other_text_fills_the_section(string body)
    {
        ReportSections sections = ReportSectionParser.Parse(["## BLOCKED", body, "## OUT_OF_SCOPE", "none"]);

        Assert.Equal(new ReportSections(HasBlocked: true, HasOutOfScope: false), sections);
    }

    [Fact]
    public void Headings_inside_code_blocks_are_not_sections()
    {
        ReportSections sections = ReportSectionParser.Parse(
            ["## FACTS", "```", "## BLOCKED", "- text", "```", "## OUT_OF_SCOPE", "- A defect elsewhere."]);

        Assert.Equal(new ReportSections(HasBlocked: false, HasOutOfScope: true), sections);
    }

    [Fact]
    public async Task Snapshot_marks_the_sections_of_the_newest_report_and_follows_its_changes()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        board.CreateTicket(TicketRole.Coder, "reported", TicketState.Done);
        board.CreateTicket(TicketRole.Coder, "silent", TicketState.InProgress);
        string directory = Directory.CreateDirectory(Path.Combine(board.Directory, "MAIL/CODER/OUT")).FullName;
        await File.WriteAllTextAsync(Path.Combine(directory, "T0001_20990101-1200_CODER_reported_report.md"), "## BLOCKED\n- old");
        string newest = Path.Combine(directory, "T0001_20990102-1200_CODER_reported_report.md");
        await File.WriteAllTextAsync(newest, "## BLOCKED\nnone\n## OUT_OF_SCOPE\n- found");

        Assert.Equal([(false, true), (false, false)], await ReadFlagsAsync(board));

        await File.WriteAllTextAsync(newest, "## BLOCKED\n- no access to the server\n## OUT_OF_SCOPE\nnone");

        Assert.Equal([(true, false), (false, false)], await ReadFlagsAsync(board));
    }

    private static async Task<(bool Blocked, bool OutOfScope)[]> ReadFlagsAsync(BoardHarness board)
    {
        JsonElement snapshot = await board.Client.GetFromJsonAsync<JsonElement>("/api/board");
        return
        [
            .. snapshot.GetProperty("tickets").EnumerateArray().Select(ticket =>
                (ticket.GetProperty("hasBlocked").GetBoolean(), ticket.GetProperty("hasOutOfScope").GetBoolean())),
        ];
    }
}
