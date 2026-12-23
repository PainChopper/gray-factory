namespace GrayFactory.Tracking.Sqlite;

/// <summary>A row of <c>TaskLinks</c> with SQLite's column types, as Dapper reads it.</summary>
internal sealed record TaskLinkRow(string Kind, long FromTaskId, long ToTaskId)
{
    public const string SelectAll = "SELECT Kind, FromTaskId, ToTaskId FROM TaskLinks ORDER BY FromTaskId, ToTaskId";

    public const string SelectByTask = "SELECT Kind, FromTaskId, ToTaskId FROM TaskLinks WHERE FromTaskId = $id OR ToTaskId = $id";

    public TaskLink ToRecord() => new(ModelNames.ParseTaskLinkKind(Kind), checked((int)FromTaskId), checked((int)ToTaskId));
}
