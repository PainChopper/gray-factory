namespace GrayFactory.Tracking.Sqlite;

/// <summary>A return of a task as Dapper reads it from its <c>Journal</c> line.</summary>
internal sealed record TaskReturnRow(long TaskId, string At, string Note)
{
    /// <summary>The returns of the task <c>$id</c>, or of all tasks if it is <c>NULL</c>; the newest come first.</summary>
    public const string Select = """
        SELECT EntityKey AS TaskId, At, Detail AS Note FROM Journal
        WHERE Entity = 'TASK' AND ($id IS NULL OR EntityKey = $id) AND Event = $returned
        ORDER BY Id DESC
        """;

    public TaskReturn ToRecord() => new(StoredTime.Parse(At), Note);
}
