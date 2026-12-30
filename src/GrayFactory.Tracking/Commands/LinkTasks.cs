namespace GrayFactory.Tracking;

/// <summary>
/// Links two tasks, in any state; neither task changes. The one journal line belongs to the first task and names the
/// link. The same link again is not an error and writes nothing. A pair of tasks has one link, so another kind or a blocking link in the other direction is
/// rejected until the present one is removed. A blocking link that would close a cycle of blocking links is rejected
/// too, even when the cycle passes through a closed task, which no longer holds anything.
/// <see cref="TaskLinkKind.Related"/> links hold nothing and do not count.
/// </summary>
/// <param name="SessionId">The session the command comes from.</param>
/// <param name="TaskId">The first task: for <see cref="TaskLinkKind.Blocks"/>, the blocking one.</param>
/// <param name="Kind">What the link means.</param>
/// <param name="OtherTaskId">The second task: for <see cref="TaskLinkKind.Blocks"/>, the blocked one.</param>
/// <param name="Client">Client slug of the session the command comes from.</param>
public sealed record LinkTasks(string? SessionId, int TaskId, TaskLinkKind Kind, int OtherTaskId, string? Client = null)
    : TrackingCommand<TaskWithLinks>(SessionId, Client)
{
    internal override CommandResult<TaskWithLinks> Execute(ITrackingTransaction transaction, CommandContext context)
    {
        if (TaskId == OtherTaskId)
        {
            return CommandResult<TaskWithLinks>.Rejected(
                RejectionCodes.InvalidArgument, $"Task {TaskId} cannot be linked to itself.");
        }

        TaskWithLinks? current = transaction.FindTaskWithLinks(TaskId);
        if (current is null || transaction.FindTask(OtherTaskId) is null)
        {
            return CommandResult<TaskWithLinks>.Rejected(
                RejectionCodes.NotFound, $"Task {(current is null ? TaskId : OtherTaskId)} does not exist.", current);
        }

        TaskLink link = Kind == TaskLinkKind.Related && OtherTaskId < TaskId
            ? new(Kind, OtherTaskId, TaskId)
            : new(Kind, TaskId, OtherTaskId);
        TaskLink? existing = current.Links.FirstOrDefault(linked => linked.Task.Id == OtherTaskId)?.Link;
        if (existing == link)
        {
            return CommandResult<TaskWithLinks>.Executed(current);
        }

        if (existing is not null)
        {
            return CommandResult<TaskWithLinks>.Rejected(
                RejectionCodes.InvalidArgument,
                $"These tasks already have a link: {existing.ToPhrase()}. A pair of tasks has one link; remove it first.",
                current);
        }

        if (Kind == TaskLinkKind.Blocks && FindBlockingChain(transaction.ListTaskLinks(), OtherTaskId, TaskId) is int[] chain)
        {
            return CommandResult<TaskWithLinks>.Rejected(
                RejectionCodes.InvalidArgument,
                $"Task {TaskId} cannot block task {OtherTaskId}, the blocking links would form a cycle: {string.Join(" BLOCKS ", [TaskId, .. chain])}.",
                current);
        }

        transaction.InsertTaskLink(link);
        transaction.AppendJournalLine(
            SessionId, Client, JournalEvent.Linked, current.Task, current.Task, context.TimeProvider.GetUtcNow(), link.ToPhrase());
        return CommandResult<TaskWithLinks>.Executed(transaction.FindTaskWithLinks(TaskId)!);
    }

    /// <summary>
    /// The shortest chain of tasks from <paramref name="from"/> to <paramref name="to"/>, both included, in which each
    /// one blocks the next; <c>null</c> if there is none.
    /// </summary>
    private static int[]? FindBlockingChain(IReadOnlyList<TaskLink> links, int from, int to)
    {
        ILookup<int, int> blockedBy = links
            .Where(link => link.Kind == TaskLinkKind.Blocks)
            .ToLookup(link => link.FromTaskId, link => link.ToTaskId);
        HashSet<int> seen = [from];
        Queue<int[]> chains = new([[from]]);
        while (chains.TryDequeue(out int[]? chain))
        {
            if (chain[^1] == to)
            {
                return chain;
            }

            foreach (int next in blockedBy[chain[^1]].Where(seen.Add))
            {
                chains.Enqueue([.. chain, next]);
            }
        }

        return null;
    }
}
