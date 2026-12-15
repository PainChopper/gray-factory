namespace GrayFactory.Board;

/// <summary>The files of one ticket as the page shows them; a missing file is an empty text and a false flag, not an error.</summary>
/// <param name="TicketId">The number as <c>T0049</c>.</param>
/// <param name="Role">The role in the text of the model, such as <c>CODER</c>.</param>
/// <param name="Name">The short name of the ticket.</param>
/// <param name="State">The state in the text of the model.</param>
/// <param name="HasTicket">Whether the ticket file was found and read.</param>
/// <param name="TicketPath">The path of the ticket file relative to the runtime root, with forward slashes; <c>null</c> if it is not in the database.</param>
/// <param name="TicketText">The text of the ticket file; <c>null</c> without the file.</param>
/// <param name="HasReport">Whether a report file was found and read.</param>
/// <param name="ReportPath">The path of the report file relative to the runtime root; <c>null</c> without the report.</param>
/// <param name="ReportText">The text of the report file; <c>null</c> without the report.</param>
public sealed record TicketDocuments(
    string TicketId,
    string Role,
    string Name,
    string State,
    bool HasTicket,
    string? TicketPath,
    string? TicketText,
    bool HasReport,
    string? ReportPath,
    string? ReportText);
