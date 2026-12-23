using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// One task as the tools that work on its content return it: the fields of <see cref="TaskView"/> and the description.
/// Lists return <see cref="TaskView"/>, because descriptions of many tasks would make the answer too large.
/// </summary>
public sealed record TaskDetailView(
    int Id,
    string? ExternalId,
    string Title,
    string? Description,
    string? CreatedByClient,
    string? CreatedInSessionId,
    string? ClaimedByClient,
    string? ClaimedInSessionId,
    string State,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static TaskDetailView From(TaskRecord task) =>
        new(
            task.Id,
            task.ExternalId,
            task.Title,
            task.Description,
            task.CreatedByClient,
            task.CreatedInSessionId,
            task.ClaimedByClient,
            task.ClaimedInSessionId,
            ModelNames.ToText(task.State),
            task.CreatedAt,
            task.UpdatedAt);
}
