using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>The answer of the tools that show or change the links of a task: the task and all its links.</summary>
/// <param name="Record">The task; after a rejection, the current task if the call addressed one.</param>
/// <param name="Links">The links of the task in both directions; <c>null</c> when there is no record.</param>
/// <param name="RejectionCode">The stable code of the rejection; <c>null</c> if the call succeeded.</param>
/// <param name="Rejection">The explanation of the rejection; <c>null</c> if the call succeeded.</param>
public sealed record TaskWithLinksResponse(
    TaskDetailView? Record, IReadOnlyList<TaskLinkView>? Links, string? RejectionCode, string? Rejection)
{
    public static TaskWithLinksResponse Rejected(string code, string reason) => new(null, null, code, reason);

    public static TaskWithLinksResponse From(CommandResult<TaskWithLinks> result) =>
        result.Record is null
            ? new(null, null, result.RejectionCode, result.Rejection)
            : From(result.Record) with { RejectionCode = result.RejectionCode, Rejection = result.Rejection };

    public static TaskWithLinksResponse From(TaskWithLinks found) =>
        new(TaskDetailView.From(found.Task), [.. found.Links.Select(TaskLinkView.From)], null, null);
}
