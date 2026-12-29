using Dapper;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Sqlite;

/// <summary>Reads and writes of <see cref="SqliteTrackingStore"/> inside one transaction.</summary>
internal sealed class SqliteTrackingTransaction(SqliteConnection connection, SqliteTransaction transaction) : ITrackingTransaction
{
    private const string InsertJournalLine = """
        INSERT INTO Journal (At, SessionId, Client, Event, Entity, EntityKey, StateBefore, StateAfter, Outcome, TicketPath)
        VALUES ($at, $sessionId, $client, $event, $entity, $entityKey, $stateBefore, $stateAfter, $outcome, $ticketPath)
        """;

    public TaskRecord? FindTask(int id) =>
        connection.QuerySingleOrDefault<TaskRow>(TaskRow.SelectById, new { id }, transaction)?.ToRecord();

    public TaskWithLinks? FindTaskWithLinks(int id)
    {
        TaskRecord? task = FindTask(id);
        if (task is null)
        {
            return null;
        }

        List<TaskLink> links = [.. connection.Query<TaskLinkRow>(TaskLinkRow.SelectByTask, new { id }, transaction).Select(row => row.ToRecord())];
        return new TaskWithLinks(
            task,
            [.. links
                .Select(link => new LinkedTask(link, FindTask(link.FromTaskId == id ? link.ToTaskId : link.FromTaskId)!))
                .OrderBy(linked => linked.Task.Id)]);
    }

    public IReadOnlyList<TaskLink> ListTaskLinks() =>
        [.. connection.Query<TaskLinkRow>(TaskLinkRow.SelectAll, transaction: transaction).Select(row => row.ToRecord())];

    public TaskRecord? FindOpenTaskByTitle(string title) =>
        connection.QuerySingleOrDefault<TaskRow>(
            $"SELECT {TaskRow.Columns} FROM Tasks WHERE Title = $title AND State NOT IN ($done, $cancelled)",
            new
            {
                title,
                done = ModelNames.ToText(TaskState.Done),
                cancelled = ModelNames.ToText(TaskState.Cancelled),
            },
            transaction)?.ToRecord();

    public TicketRecord? FindTicket(int number) =>
        connection.QuerySingleOrDefault<TicketRow>(TicketRow.SelectByNumber, new { number }, transaction)?.ToRecord();

    public TicketRecord? FindOpenTicketByName(int taskId, string name) =>
        connection.QuerySingleOrDefault<TicketRow>(
            $"SELECT {TicketRow.Columns} FROM Tickets WHERE TaskId = $taskId AND Name = $name AND State IN ($new, $inProgress)",
            new
            {
                taskId,
                name,
                @new = ModelNames.ToText(TicketState.New),
                inProgress = ModelNames.ToText(TicketState.InProgress),
            },
            transaction)?.ToRecord();

    // Every ticket belongs to a task, so a store without tasks has no tickets either.
    public bool IsEmpty() =>
        connection.ExecuteScalar<long>("SELECT NOT EXISTS (SELECT 1 FROM Tasks)", transaction: transaction) == 1;

    public void InsertNumberedTicket(TicketRecord ticket)
    {
        const string sql = """
            INSERT INTO Tickets (Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId)
            VALUES ($number, $taskId, $role, $name, $state, $outcome, $ticketPath, $createdAt, $updatedAt, $createdByClient, $createdInSessionId)
            """;
        connection.Execute(sql, new
        {
            number = ticket.Number,
            taskId = ticket.TaskId,
            role = ModelNames.ToText(ticket.Role),
            name = ticket.Name,
            state = ModelNames.ToText(ticket.State),
            outcome = ticket.Outcome,
            ticketPath = ticket.TicketPath,
            createdAt = StoredTime.Format(ticket.CreatedAt),
            updatedAt = StoredTime.Format(ticket.UpdatedAt),
            createdByClient = ticket.CreatedByClient,
            createdInSessionId = ticket.CreatedInSessionId,
        }, transaction);
    }

    public TaskRecord InsertTask(TaskRecord task)
    {
        const string sql = """
            INSERT INTO Tasks (ExternalId, Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId, ClaimedByClient, Description)
            VALUES ($externalId, $title, $claimedInSessionId, $state, $createdAt, $updatedAt, $createdByClient, $createdInSessionId, $claimedByClient, $description)
            RETURNING Id
            """;
        long id = connection.ExecuteScalar<long>(sql, new
        {
            externalId = task.ExternalId,
            title = task.Title,
            claimedInSessionId = task.ClaimedInSessionId,
            state = ModelNames.ToText(task.State),
            createdAt = StoredTime.Format(task.CreatedAt),
            updatedAt = StoredTime.Format(task.UpdatedAt),
            createdByClient = task.CreatedByClient,
            createdInSessionId = task.CreatedInSessionId,
            claimedByClient = task.ClaimedByClient,
            description = task.Description,
        }, transaction);
        return task with { Id = checked((int)id) };
    }

    public TicketRecord InsertTicket(TicketRecord ticket)
    {
        const string sql = """
            INSERT INTO Tickets (TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId)
            VALUES ($taskId, $role, $name, $state, $outcome, $ticketPath, $createdAt, $updatedAt, $createdByClient, $createdInSessionId)
            RETURNING Number
            """;
        long number = connection.ExecuteScalar<long>(sql, new
        {
            taskId = ticket.TaskId,
            role = ModelNames.ToText(ticket.Role),
            name = ticket.Name,
            state = ModelNames.ToText(ticket.State),
            outcome = ticket.Outcome,
            ticketPath = ticket.TicketPath,
            createdAt = StoredTime.Format(ticket.CreatedAt),
            updatedAt = StoredTime.Format(ticket.UpdatedAt),
            createdByClient = ticket.CreatedByClient,
            createdInSessionId = ticket.CreatedInSessionId,
        }, transaction);
        return ticket with { Number = checked((int)number) };
    }

    public void UpdateTaskState(int id, TaskState state, string? claimedInSessionId, string? claimedByClient, DateTimeOffset updatedAt)
    {
        const string sql = """
            UPDATE Tasks SET ClaimedInSessionId = $claimedInSessionId, ClaimedByClient = $claimedByClient, State = $state, UpdatedAt = $updatedAt
            WHERE Id = $id
            """;
        connection.Execute(sql, new
        {
            claimedInSessionId,
            claimedByClient,
            state = ModelNames.ToText(state),
            updatedAt = StoredTime.Format(updatedAt),
            id,
        }, transaction);
    }

    public void UpdateTaskTitle(int id, string title) =>
        connection.Execute("UPDATE Tasks SET Title = $title WHERE Id = $id", new { title, id }, transaction);

    public void UpdateTaskDescription(int id, string description) =>
        connection.Execute("UPDATE Tasks SET Description = $description WHERE Id = $id", new { description, id }, transaction);

    public void InsertTaskLink(TaskLink link) =>
        connection.Execute(
            "INSERT INTO TaskLinks (Kind, FromTaskId, ToTaskId) VALUES ($kind, $from, $to)",
            new { kind = ModelNames.ToText(link.Kind), from = link.FromTaskId, to = link.ToTaskId },
            transaction);

    public void DeleteTaskLink(TaskLink link) =>
        connection.Execute(
            "DELETE FROM TaskLinks WHERE FromTaskId = $from AND ToTaskId = $to",
            new { from = link.FromTaskId, to = link.ToTaskId },
            transaction);

    public void UpdateTicketState(int number, TicketState state, string? outcome, string? ticketPath, DateTimeOffset updatedAt)
    {
        const string sql = """
            UPDATE Tickets SET State = $state, Outcome = $outcome, TicketPath = $ticketPath, UpdatedAt = $updatedAt
            WHERE Number = $number
            """;
        connection.Execute(sql, new
        {
            state = ModelNames.ToText(state),
            outcome,
            ticketPath,
            updatedAt = StoredTime.Format(updatedAt),
            number,
        }, transaction);
    }

    public void AppendJournalLine(string? sessionId, string? client, JournalEvent journalEvent, TaskRecord? before, TaskRecord after) =>
        connection.Execute(InsertJournalLine, new
        {
            at = StoredTime.Format(after.UpdatedAt),
            sessionId,
            client,
            @event = ModelNames.ToText(journalEvent),
            entity = "TASK",
            entityKey = after.Id,
            stateBefore = before is null ? null : ModelNames.ToText(before.State),
            stateAfter = ModelNames.ToText(after.State),
            outcome = (string?)null,
            ticketPath = (string?)null,
        }, transaction);

    public void AppendJournalLine(string? sessionId, string? client, JournalEvent journalEvent, TicketRecord? before, TicketRecord after) =>
        connection.Execute(InsertJournalLine, new
        {
            at = StoredTime.Format(after.UpdatedAt),
            sessionId,
            client,
            @event = ModelNames.ToText(journalEvent),
            entity = "TICKET",
            entityKey = after.Number,
            stateBefore = before is null ? null : ModelNames.ToText(before.State),
            stateAfter = ModelNames.ToText(after.State),
            outcome = after.Outcome,
            ticketPath = after.TicketPath,
        }, transaction);
}
