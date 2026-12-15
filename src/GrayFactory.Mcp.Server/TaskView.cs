using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>A task as the tools return it: the state in the text of the model.</summary>
public sealed record TaskView(
    int Id,
    string? ExternalId,
    string Title,
    string? CreatedByClient,
    string? CreatedInSessionId,
    string? ClaimedByClient,
    string? ClaimedInSessionId,
    string State,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static TaskView From(TaskRecord task) =>
        new(
            task.Id,
            task.ExternalId,
            task.Title,
            task.CreatedByClient,
            task.CreatedInSessionId,
            task.ClaimedByClient,
            task.ClaimedInSessionId,
            ModelNames.ToText(task.State),
            task.CreatedAt,
            task.UpdatedAt);
}
