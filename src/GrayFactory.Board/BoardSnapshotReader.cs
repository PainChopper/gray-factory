using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>Builds the snapshot of the board from the read side of the tracking storage and ticket statements; it changes nothing.</summary>
public sealed class BoardSnapshotReader(
    ITrackingReader reader,
    TimeProvider timeProvider,
    string databasePath,
    TicketLinkIndex linkIndex,
    ReportSectionIndex sectionIndex)
{
    public BoardSnapshot Read()
    {
        DateTimeOffset generatedAt = timeProvider.GetUtcNow();
        TrackingSnapshot stored = reader.ReadSnapshot();
        LastActivities activities = stored.Activities;
        List<BoardTask> tasks = [.. stored.Tasks.Select(
            task => BoardTask.From(task, stored.Returns[task.Id], activities.Tasks.GetValueOrDefault(task.Id)))];
        IReadOnlyDictionary<string, ReportSections> sections = sectionIndex.Read(stored.Tickets);
        List<BoardTicket> tickets = [.. stored.Tickets.Select(
            ticket => BoardTicket.From(
                ticket, activities.Tickets.GetValueOrDefault(ticket.Number), sections.GetValueOrDefault(ticket.TicketId)))];
        ILookup<int, string> ticketIdsByTask = stored.Tickets.ToLookup(ticket => ticket.TaskId, ticket => ticket.TicketId);
        Dictionary<string, IReadOnlyList<string>> ticketsByTask = stored.Tasks.ToDictionary(
            task => task.Id.ToString(System.Globalization.CultureInfo.InvariantCulture),
            task => (IReadOnlyList<string>)[.. ticketIdsByTask[task.Id]]);
        IReadOnlyList<TicketLink> links = linkIndex.BuildLinks(stored.Tickets);
        List<BoardTaskLink> taskLinks = [.. stored.TaskLinks.Select(BoardTaskLink.From)];
        return new BoardSnapshot(databasePath, generatedAt, tasks, tickets, ticketsByTask, links, taskLinks);
    }
}
