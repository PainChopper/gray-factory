using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>The answer of <c>get_or_create_task</c>: the task, new or existing, and whether the sent description was left out.</summary>
/// <param name="Record">The task; <c>null</c> after a rejection.</param>
/// <param name="Notice">
/// Says that the description of the call was not stored, because the task already existed with another one or with
/// none; <c>null</c> otherwise.
/// </param>
/// <param name="RejectionCode">The stable code of the rejection; <c>null</c> if the call succeeded.</param>
/// <param name="Rejection">The explanation of the rejection; <c>null</c> if the call succeeded.</param>
public sealed record TaskCreationResponse(TaskDetailView? Record, string? Notice, string? RejectionCode, string? Rejection)
{
    /// <param name="result">The outcome of the command.</param>
    /// <param name="sentDescription">The description the call carried; <c>null</c> if none.</param>
    public static TaskCreationResponse From(CommandResult<TaskRecord> result, string? sentDescription)
    {
        // A new task always has the sent text, so another text means that the task existed before the call.
        TaskRecord? task = result.Record;
        bool leftOut = task is not null && sentDescription is not null
            && !string.Equals(task.Description, sentDescription.Trim(), StringComparison.Ordinal);
        return new(
            task is null ? null : TaskDetailView.From(task),
            leftOut
                ? $"The description was not stored: task {task!.Id} already exists, and record.description holds its current text. To change it, call set_task_description, which replaces the whole text."
                : null,
            result.RejectionCode,
            result.Rejection);
    }
}
