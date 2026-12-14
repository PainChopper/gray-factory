namespace GrayFactory.Tracking.Sqlite;

/// <summary>A row of <c>Tickets</c> with SQLite's column types, as Dapper reads it.</summary>
internal sealed record TicketRow(
    long Number,
    long? TaskId,
    string Role,
    string Title,
    string State,
    string? Outcome,
    string? TicketPath,
    string CreatedAt,
    string UpdatedAt)
{
    public const string Columns = "Number, TaskId, Role, Title, State, Outcome, TicketPath, CreatedAt, UpdatedAt";

    public const string SelectByNumber = $"SELECT {Columns} FROM Tickets WHERE Number = $number";

    public TicketRecord ToRecord() => new(
        checked((int)Number), checked((int?)TaskId), ModelNames.ParseTicketRole(Role), Title,
        ModelNames.ParseTicketState(State), Outcome, TicketPath, StoredTime.Parse(CreatedAt), StoredTime.Parse(UpdatedAt));
}
