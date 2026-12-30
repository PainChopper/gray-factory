using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>A task in the snapshot: the state in the text of the model, such as <c>IN_PROGRESS</c>, and the returns by the owner, the newest first.</summary>
public sealed record BoardTask(
    int Id,
    string? ExternalId,
    string Title,
    string? ClaimedInSessionId,
    string State,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<TaskReturn> Returns,
    string? CreatedByClient = null,
    string? CreatedInSessionId = null,
    string? ClaimedByClient = null,
    string? LastMovedByClient = null,
    string? LastMovedInSessionId = null,
    string? Description = null)
{
    public static BoardTask From(TaskRecord task, IEnumerable<TaskReturn> returns, EntityLastActivity? lastActivity) =>
        new(
            task.Id,
            task.ExternalId,
            task.Title,
            task.ClaimedInSessionId,
            ModelNames.ToText(task.State),
            task.CreatedAt,
            task.UpdatedAt,
            [.. returns],
            task.CreatedByClient,
            task.CreatedInSessionId,
            task.ClaimedByClient,
            lastActivity?.Client,
            lastActivity?.SessionId,
            task.Description);
}
