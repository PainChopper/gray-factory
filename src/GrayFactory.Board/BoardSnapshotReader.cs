using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>Builds the snapshot of the board from the read side of the tracking storage and ticket statements; it changes nothing.</summary>
public sealed class BoardSnapshotReader(
    ITrackingReader reader,
    TimeProvider timeProvider,
    string databasePath,
    TicketLinkIndex linkIndex)
{
    public BoardSnapshot Read()
    {
        DateTimeOffset generatedAt = timeProvider.GetUtcNow();
        LastActivities activities = reader.ReadLastActivities();
        List<BoardTask> tasks = [.. Enum.GetValues<TaskState>()
            .SelectMany(reader.ListTasks)
            .OrderBy(task => task.Id)
            .Select(task => BoardTask.From(task, activities.Tasks.GetValueOrDefault(task.Id)))];
        List<TicketRecord> ticketRecords = [.. Enum.GetValues<TicketState>()
            .SelectMany(state => reader.ListTickets(null, state))
            .OrderBy(ticket => ticket.Number)];
        List<BoardTicket> tickets = [.. ticketRecords.Select(
            ticket => BoardTicket.From(ticket, activities.Tickets.GetValueOrDefault(ticket.Number)))];
        Dictionary<string, IReadOnlyList<string>> ticketsByTask = tasks.ToDictionary(
            task => task.Id.ToString(System.Globalization.CultureInfo.InvariantCulture),
            task => (IReadOnlyList<string>)[.. reader.ListTicketsByTask(task.Id).Select(ticket => ticket.TicketId)]);
        IReadOnlyList<TicketLink> links = linkIndex.BuildLinks(ticketRecords);
        return new BoardSnapshot(databasePath, generatedAt, tasks, tickets, ticketsByTask, links);
    }
}
