using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>A link as seen from the task it is shown with.</summary>
/// <param name="Kind"><c>BLOCKED_BY</c> if the other task blocks this one, <c>BLOCKS</c> if this one blocks the other, or <c>RELATED</c>.</param>
/// <param name="TaskId">Number of the other task.</param>
/// <param name="Title">Title of the other task.</param>
/// <param name="State">State of the other task.</param>
public sealed record TaskLinkView(string Kind, int TaskId, string Title, string State)
{
    private const string BlockedBy = "BLOCKED_BY";

    public static TaskLinkView From(LinkedTask linked) =>
        new(
            linked.Link.Kind == TaskLinkKind.Blocks && linked.Link.FromTaskId == linked.Task.Id
                ? BlockedBy
                : ModelNames.ToText(linked.Link.Kind),
            linked.Task.Id,
            linked.Task.Title,
            ModelNames.ToText(linked.Task.State));
}
