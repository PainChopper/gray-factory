namespace GrayFactory.Tracking.Sqlite;

/// <summary>A row of <c>Tasks</c> with SQLite's column types, as Dapper reads it.</summary>
internal sealed record TaskRow(
    long Id,
    string? ExternalId,
    string Title,
    string? ClaimedInSessionId,
    string State,
    string CreatedAt,
    string UpdatedAt,
    string? CreatedByClient,
    string? CreatedInSessionId,
    string? ClaimedByClient,
    string? Description)
{
    public const string Columns =
        "Id, ExternalId, Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId, ClaimedByClient, Description";

    public const string SelectById = $"SELECT {Columns} FROM Tasks WHERE Id = $id";

    public TaskRecord ToRecord() => new(
        checked((int)Id), ExternalId, Title, ClaimedInSessionId, ModelNames.ParseTaskState(State),
        StoredTime.Parse(CreatedAt), StoredTime.Parse(UpdatedAt),
        CreatedByClient, CreatedInSessionId, ClaimedByClient, Description);
}
