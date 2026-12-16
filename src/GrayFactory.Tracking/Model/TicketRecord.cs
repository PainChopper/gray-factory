using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>An assignment to one role, as stored. The ticket text and the report stay Markdown files.</summary>
/// <param name="Number">Number issued by the store, 1 to 9999; never changes and is never reused.</param>
/// <param name="TaskId">The task the ticket belongs to, if any.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="Name">Short name of the ticket, the last part of its file name; tickets are searched by it. Among the tickets that are not closed, it is unique within the task, or among the tickets without a task.</param>
/// <param name="State">Current state.</param>
/// <param name="Outcome">Short outcome, filled in when the ticket is closed.</param>
/// <param name="TicketPath">
/// Path of the ticket file relative to the runtime root; <c>null</c> until the statement is published. Once set,
/// it never changes.
/// </param>
/// <param name="CreatedAt">Creation time, UTC.</param>
/// <param name="UpdatedAt">Time of the last change, UTC.</param>
/// <param name="CreatedByClient">Client slug of the session that created the ticket; <c>null</c> if unknown or imported.</param>
/// <param name="CreatedInSessionId">SHA-256 hash of the session that created the ticket; <c>null</c> if unknown or imported.</param>
public sealed record TicketRecord(
    int Number,
    int? TaskId,
    TicketRole Role,
    string Name,
    TicketState State,
    string? Outcome,
    string? TicketPath,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? CreatedByClient = null,
    string? CreatedInSessionId = null)
{
    /// <summary>The number as written in text, for example <c>T0024</c>.</summary>
    public string TicketId => FormatTicketId(Number);

    public static string FormatTicketId(int number) => string.Create(CultureInfo.InvariantCulture, $"T{number:D4}");
}
