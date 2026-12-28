using System.Collections.Frozen;

namespace GrayFactory.Tracking;

/// <summary>
/// The names of states, roles, task links and journal events as the model writes them (<c>IN_PROGRESS</c>, <c>CODER</c>,
/// <c>STATE_CHANGED</c>): in storage, in ticket paths and in messages.
/// </summary>
public static class ModelNames
{
    private static readonly FrozenDictionary<string, TaskState> TaskStates =
        Enum.GetValues<TaskState>().ToFrozenDictionary(state => ToText(state), StringComparer.Ordinal);

    private static readonly FrozenDictionary<string, TicketState> TicketStates =
        Enum.GetValues<TicketState>().ToFrozenDictionary(state => ToText(state), StringComparer.Ordinal);

    private static readonly FrozenDictionary<string, TicketRole> TicketRoles =
        Enum.GetValues<TicketRole>().ToFrozenDictionary(role => ToText(role), StringComparer.Ordinal);

    private static readonly FrozenDictionary<string, TaskLinkKind> TaskLinkKinds =
        Enum.GetValues<TaskLinkKind>().ToFrozenDictionary(kind => ToText(kind), StringComparer.Ordinal);

    public static string ToText(TaskState state) => state switch
    {
        TaskState.New => "NEW",
        TaskState.InProgress => "IN_PROGRESS",
        TaskState.Paused => "PAUSED",
        TaskState.Blocked => "BLOCKED",
        TaskState.InReview => "IN_REVIEW",
        TaskState.Done => "DONE",
        TaskState.Cancelled => "CANCELLED",
        _ => throw new ArgumentOutOfRangeException(nameof(state), state, "Unknown task state."),
    };

    public static string ToText(TicketState state) => state switch
    {
        TicketState.New => "NEW",
        TicketState.InProgress => "IN_PROGRESS",
        TicketState.Done => "DONE",
        TicketState.Rejected => "REJECTED",
        TicketState.Cancelled => "CANCELLED",
        _ => throw new ArgumentOutOfRangeException(nameof(state), state, "Unknown ticket state."),
    };

    public static string ToText(TicketRole role) => role switch
    {
        TicketRole.Analyst => "ANALYST",
        TicketRole.Coder => "CODER",
        TicketRole.Tester => "TESTER",
        TicketRole.Reviewer => "REVIEWER",
        _ => throw new ArgumentOutOfRangeException(nameof(role), role, "Unknown ticket role."),
    };

    public static string ToText(TaskLinkKind kind) => kind switch
    {
        TaskLinkKind.Blocks => "BLOCKS",
        TaskLinkKind.Related => "RELATED",
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown task link kind."),
    };

    public static string ToText(JournalEvent journalEvent) => journalEvent switch
    {
        JournalEvent.Created => "CREATED",
        JournalEvent.StateChanged => "STATE_CHANGED",
        JournalEvent.Published => "PUBLISHED",
        _ => throw new ArgumentOutOfRangeException(nameof(journalEvent), journalEvent, "Unknown journal event."),
    };

    public static TaskState ParseTaskState(string text) =>
        TaskStates.TryGetValue(text, out TaskState state) ? state : throw new FormatException($"Unknown task state '{text}'.");

    public static TicketState ParseTicketState(string text) =>
        TicketStates.TryGetValue(text, out TicketState state) ? state : throw new FormatException($"Unknown ticket state '{text}'.");

    public static TicketRole ParseTicketRole(string text) =>
        TicketRoles.TryGetValue(text, out TicketRole role) ? role : throw new FormatException($"Unknown ticket role '{text}'.");

    public static TaskLinkKind ParseTaskLinkKind(string text) =>
        TaskLinkKinds.TryGetValue(text, out TaskLinkKind kind) ? kind : throw new FormatException($"Unknown task link kind '{text}'.");

    public static bool TryParseTicketState(string text, out TicketState state) => TicketStates.TryGetValue(text, out state);

    public static bool TryParseTicketRole(string text, out TicketRole role) => TicketRoles.TryGetValue(text, out role);
}
