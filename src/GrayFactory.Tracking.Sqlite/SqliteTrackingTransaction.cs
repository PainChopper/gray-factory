using Dapper;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Sqlite;

/// <summary>Reads and writes of <see cref="SqliteTrackingStore.Write{TResult}"/>, all inside its transaction.</summary>
internal sealed class SqliteTrackingTransaction(SqliteConnection connection, SqliteTransaction transaction) : ITrackingTransaction
{
    private const string InsertJournalLine = """
        INSERT INTO Journal (At, SessionId, Event, Entity, EntityKey, StateBefore, StateAfter, VersionBefore, VersionAfter, Outcome, TicketPath)
        VALUES ($at, $sessionId, $event, $entity, $entityKey, $stateBefore, $stateAfter, $versionBefore, $versionAfter, $outcome, $ticketPath)
        """;

    public TaskRecord? FindTask(int id) =>
        connection.QuerySingleOrDefault<TaskRow>(TaskRow.SelectById, new { id }, transaction)?.ToRecord();

    public TaskRecord? FindTaskByTitle(string title) =>
        connection.QuerySingleOrDefault<TaskRow>(
            $"SELECT {TaskRow.Columns} FROM Tasks WHERE Title = $title", new { title }, transaction)?.ToRecord();

    public TaskRecord? FindTaskByExternalId(string externalId) =>
        connection.QuerySingleOrDefault<TaskRow>(
            $"SELECT {TaskRow.Columns} FROM Tasks WHERE ExternalId = $externalId", new { externalId }, transaction)?.ToRecord();

    public TicketRecord? FindTicket(int number) =>
        connection.QuerySingleOrDefault<TicketRow>(TicketRow.SelectByNumber, new { number }, transaction)?.ToRecord();

    public TicketRecord? FindTicketByTitle(int? taskId, string title) =>
        connection.QuerySingleOrDefault<TicketRow>(
            $"SELECT {TicketRow.Columns} FROM Tickets WHERE TaskId IS $taskId AND Title = $title", new { taskId, title }, transaction)?.ToRecord();

    public int ReadLastTicketNumber()
    {
        // AUTOINCREMENT keeps the highest number ever used in sqlite_sequence, even after its row is gone.
        const string sql = "SELECT seq FROM sqlite_sequence WHERE name = 'Tickets'";
        return connection.ExecuteScalar(sql, transaction: transaction) is long last ? checked((int)last) : 0;
    }

    public TaskRecord InsertTask(TaskRecord task)
    {
        const string sql = """
            INSERT INTO Tasks (ExternalId, Title, ClaimedInSessionId, State, Version, CreatedAt, UpdatedAt)
            VALUES ($externalId, $title, $claimedInSessionId, $state, $version, $createdAt, $updatedAt)
            RETURNING Id
            """;
        long id = connection.ExecuteScalar<long>(sql, new
        {
            externalId = task.ExternalId,
            title = task.Title,
            claimedInSessionId = task.ClaimedInSessionId,
            state = ModelNames.ToText(task.State),
            version = task.Version,
            createdAt = StoredTime.Format(task.CreatedAt),
            updatedAt = StoredTime.Format(task.UpdatedAt),
        }, transaction);
        return task with { Id = checked((int)id) };
    }

    public void InsertTicket(TicketRecord ticket)
    {
        const string sql = $"""
            INSERT INTO Tickets ({TicketRow.Columns})
            VALUES ($number, $taskId, $role, $title, $state, $outcome, $ticketPath, $createdInSessionId, $version, $createdAt, $updatedAt)
            """;
        connection.Execute(sql, new
        {
            number = ticket.Number,
            taskId = ticket.TaskId,
            role = ModelNames.ToText(ticket.Role),
            title = ticket.Title,
            state = ModelNames.ToText(ticket.State),
            outcome = ticket.Outcome,
            ticketPath = ticket.TicketPath,
            createdInSessionId = ticket.CreatedInSessionId,
            version = ticket.Version,
            createdAt = StoredTime.Format(ticket.CreatedAt),
            updatedAt = StoredTime.Format(ticket.UpdatedAt),
        }, transaction);
    }

    public bool UpdateTask(TaskRecord task, int expectedVersion)
    {
        const string sql = """
            UPDATE Tasks SET ClaimedInSessionId = $claimedInSessionId, State = $state, Version = $version, UpdatedAt = $updatedAt
            WHERE Id = $id AND Version = $expectedVersion
            """;
        return connection.Execute(sql, new
        {
            claimedInSessionId = task.ClaimedInSessionId,
            state = ModelNames.ToText(task.State),
            version = task.Version,
            updatedAt = StoredTime.Format(task.UpdatedAt),
            id = task.Id,
            expectedVersion,
        }, transaction) == 1;
    }

    public bool UpdateTicket(TicketRecord ticket, int expectedVersion)
    {
        const string sql = """
            UPDATE Tickets SET State = $state, Outcome = $outcome, TicketPath = $ticketPath, Version = $version, UpdatedAt = $updatedAt
            WHERE Number = $number AND Version = $expectedVersion
            """;
        return connection.Execute(sql, new
        {
            state = ModelNames.ToText(ticket.State),
            outcome = ticket.Outcome,
            ticketPath = ticket.TicketPath,
            version = ticket.Version,
            updatedAt = StoredTime.Format(ticket.UpdatedAt),
            number = ticket.Number,
            expectedVersion,
        }, transaction) == 1;
    }

    public void AppendJournalLine(string? sessionId, JournalEvent journalEvent, TaskRecord? before, TaskRecord after) =>
        connection.Execute(InsertJournalLine, new
        {
            at = StoredTime.Format(after.UpdatedAt),
            sessionId,
            @event = ModelNames.ToText(journalEvent),
            entity = "TASK",
            entityKey = after.Id,
            stateBefore = before is null ? null : ModelNames.ToText(before.State),
            stateAfter = ModelNames.ToText(after.State),
            versionBefore = before?.Version,
            versionAfter = after.Version,
            outcome = (string?)null,
            ticketPath = (string?)null,
        }, transaction);

    public void AppendJournalLine(string? sessionId, JournalEvent journalEvent, TicketRecord? before, TicketRecord after) =>
        connection.Execute(InsertJournalLine, new
        {
            at = StoredTime.Format(after.UpdatedAt),
            sessionId,
            @event = ModelNames.ToText(journalEvent),
            entity = "TICKET",
            entityKey = after.Number,
            stateBefore = before is null ? null : ModelNames.ToText(before.State),
            stateAfter = ModelNames.ToText(after.State),
            versionBefore = before?.Version,
            versionAfter = after.Version,
            outcome = after.Outcome,
            ticketPath = after.TicketPath,
        }, transaction);
}
