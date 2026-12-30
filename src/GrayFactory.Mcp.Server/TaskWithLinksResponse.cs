using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>The answer of the tools that show a task or change its links: the task, all its links and its returns.</summary>
/// <param name="Record">The task; after a rejection, the current task if the call addressed one.</param>
/// <param name="Links">The links of the task in both directions; <c>null</c> when there is no record.</param>
/// <param name="Returns">The returns of the task by the owner, the newest first; <c>null</c> when there is no record.</param>
/// <param name="RejectionCode">The stable code of the rejection; <c>null</c> if the call succeeded.</param>
/// <param name="Rejection">The explanation of the rejection; <c>null</c> if the call succeeded.</param>
public sealed record TaskWithLinksResponse(
    TaskDetailView? Record,
    IReadOnlyList<TaskLinkView>? Links,
    IReadOnlyList<TaskReturn>? Returns,
    string? RejectionCode,
    string? Rejection)
{
    public static TaskWithLinksResponse Rejected(string code, string reason) => new(null, null, null, code, reason);

    public static TaskWithLinksResponse From(CommandResult<TaskWithLinks> result) =>
        result.Record is null
            ? new(null, null, null, result.RejectionCode, result.Rejection)
            : From(result.Record) with { RejectionCode = result.RejectionCode, Rejection = result.Rejection };

    public static TaskWithLinksResponse From(TaskWithLinks found) =>
        new(TaskDetailView.From(found.Task), [.. found.Links.Select(TaskLinkView.From)], found.Returns, null, null);
}
