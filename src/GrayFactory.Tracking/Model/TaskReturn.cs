namespace GrayFactory.Tracking;

/// <summary>One return of a task by the owner.</summary>
/// <param name="At">When the task was returned, UTC.</param>
/// <param name="Note">The remark of the owner and below it the paths of the attached files, one per line, relative to the runtime root.</param>
public sealed record TaskReturn(DateTimeOffset At, string Note);
