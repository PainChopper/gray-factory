using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>An assignment to one role, as stored. The ticket text and the report stay Markdown files.</summary>
/// <param name="Number">Number issued by the store, 1 to 9999; never changes and is never reused.</param>
/// <param name="TaskId">The task the ticket belongs to, if any.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="Title">Short goal of the ticket; tickets are searched by it. Together with the task it identifies the ticket.</param>
/// <param name="State">Current state.</param>
/// <param name="Outcome">Short outcome, filled in when the ticket is closed.</param>
/// <param name="TicketPath">
/// Path of the ticket file relative to the runtime root; <c>null</c> until the statement is published. Once set,
/// it never changes.
/// </param>
/// <param name="CreatedInSessionId">
/// SHA-256 hash of the session the ticket was created in, as lowercase hexadecimal; <c>null</c> if the session was
/// unknown. Never changes.
/// </param>
/// <param name="Version">Change counter that a changing command must present to prove it saw the latest state.</param>
/// <param name="CreatedAt">Creation time, UTC.</param>
/// <param name="UpdatedAt">Time of the last change, UTC.</param>
public sealed record TicketRecord(
    int Number,
    int? TaskId,
    TicketRole Role,
    string Title,
    TicketState State,
    string? Outcome,
    string? TicketPath,
    string? CreatedInSessionId,
    int Version,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    /// <summary>The highest ticket number; <c>T9999</c> is the last ticket.</summary>
    public const int MaxNumber = 9999;

    /// <summary>The number as written in text, for example <c>T0024</c>.</summary>
    public string TicketId => FormatTicketId(Number);

    public static string FormatTicketId(int number) => string.Create(CultureInfo.InvariantCulture, $"T{number:D4}");
}
