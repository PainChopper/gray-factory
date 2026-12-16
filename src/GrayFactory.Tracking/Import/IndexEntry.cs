namespace GrayFactory.Tracking;

/// <summary>A record line of the ticket index, split into its fields as written, with the backticks around each field and the text removed.</summary>
/// <param name="Line">The number of the line, counted from 1.</param>
/// <param name="Section">The section the line is in.</param>
/// <param name="Task">The task field; empty if the record has no task.</param>
/// <param name="TicketId">The ticket number field, for example <c>T0024</c>.</param>
/// <param name="Role">The role field.</param>
/// <param name="State">The ticket state field.</param>
/// <param name="Text">The text after the dash: the goal of an active ticket, the outcome of a finished one.</param>
internal sealed record IndexEntry(int Line, IndexSection Section, string Task, string TicketId, string Role, string State, string Text);
