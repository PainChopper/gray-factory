namespace GrayFactory.Tracking;

/// <summary>
/// Removes the link between two tasks, whatever its kind; the order of the tasks does not matter. Neither task changes.
/// The one journal line belongs to the first task and names the link.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">One task of the pair; the command returns this one.</param>
/// <param name="OtherTaskId">The other task of the pair.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record UnlinkTasks(string? SessionId, int TaskId, int OtherTaskId, string? Client = null)
    : TrackingCommand<TaskWithLinks>(SessionId, Client)
{
    internal override CommandResult<TaskWithLinks> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        TaskWithLinks? current = transaction.FindTaskWithLinks(TaskId);
        if (current is null || transaction.FindTask(OtherTaskId) is null)
        {
            return CommandResult<TaskWithLinks>.Rejected(
                RejectionCodes.NotFound, $"Task {(current is null ? TaskId : OtherTaskId)} does not exist.", current);
        }

        LinkedTask? linked = current.Links.FirstOrDefault(candidate => candidate.Task.Id == OtherTaskId);
        if (linked is null)
        {
            return CommandResult<TaskWithLinks>.Rejected(
                RejectionCodes.NotFound, $"Tasks {TaskId} and {OtherTaskId} are not linked.", current);
        }

        transaction.DeleteTaskLink(linked.Link);
        transaction.AppendJournalLine(
            SessionId, Client, JournalEvent.Unlinked, current.Task, current.Task, context.TimeProvider.GetUtcNow(), linked.Link.ToPhrase());
        return CommandResult<TaskWithLinks>.Executed(current with { Links = [.. current.Links.Where(other => other != linked)] });
    }
}
