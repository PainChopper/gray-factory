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
    DateTimeOffset UpdatedAt)
{
    public static BoardTask From(TaskRecord task) =>
        new(task.Id, task.ExternalId, task.Title, task.ClaimedInSessionId, ModelNames.ToText(task.State), task.CreatedAt, task.UpdatedAt);
}
