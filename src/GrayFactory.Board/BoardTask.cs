using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>A task in the snapshot: the state in the text of the model, such as <c>IN_PROGRESS</c>.</summary>
public sealed record BoardTask(
    int Id,
    string? ExternalId,
    string Title,
    string? ClaimedInSessionId,
    string State,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? CreatedByClient = null,
    string? CreatedInSessionId = null,
    string? ClaimedByClient = null,
    string? LastMovedByClient = null,
    string? LastMovedInSessionId = null,
    string? Description = null)
{
    public static BoardTask From(TaskRecord task, EntityLastActivity? lastActivity = null) =>
        new(
            task.Id,
            task.ExternalId,
            task.Title,
            task.ClaimedInSessionId,
            ModelNames.ToText(task.State),
            task.CreatedAt,
            task.UpdatedAt,
            task.CreatedByClient,
            task.CreatedInSessionId,
            task.ClaimedByClient,
            lastActivity?.Client,
            lastActivity?.SessionId,
            task.Description);
}
