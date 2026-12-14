namespace GrayFactory.Tracking.Sqlite;

/// <summary>A row of <c>Tasks</c> with SQLite's column types, as Dapper reads it.</summary>
internal sealed record TaskRow(
    long Id,
    string? ExternalId,
    string Title,
    string? LeadName,
    string State,
    long Version,
    string CreatedAt,
    string UpdatedAt)
{
    public const string Columns = "Id, ExternalId, Title, LeadName, State, Version, CreatedAt, UpdatedAt";

    public const string SelectById = $"SELECT {Columns} FROM Tasks WHERE Id = $id";

    public TaskRecord ToRecord() => new(
        checked((int)Id), ExternalId, Title, LeadName, ModelNames.ParseTaskState(State),
        checked((int)Version), StoredTime.Parse(CreatedAt), StoredTime.Parse(UpdatedAt));
}
