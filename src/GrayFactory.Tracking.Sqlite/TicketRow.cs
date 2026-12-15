namespace GrayFactory.Tracking.Sqlite;

/// <summary>A row of <c>Tickets</c> with SQLite's column types, as Dapper reads it.</summary>
internal sealed record TicketRow(
    long Number,
    long? TaskId,
    string Role,
    string Name,
    string State,
    string? Outcome,
    string? TicketPath,
    string CreatedAt,
    string UpdatedAt,
    string? CreatedByClient,
    string? CreatedInSessionId)
{
    public const string Columns = "Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId";

    public const string SelectByNumber = $"SELECT {Columns} FROM Tickets WHERE Number = $number";

    public TicketRecord ToRecord() => new(
        checked((int)Number), checked((int?)TaskId), ModelNames.ParseTicketRole(Role), Name,
        ModelNames.ParseTicketState(State), Outcome, TicketPath, StoredTime.Parse(CreatedAt), StoredTime.Parse(UpdatedAt),
        CreatedByClient, CreatedInSessionId);
}
