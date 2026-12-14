namespace GrayFactory.Tracking;

/// <summary>A journal record of one command.</summary>
/// <param name="At">When the command finished, UTC.</param>
/// <param name="Caller">Who sent the command.</param>
/// <param name="Command">The command with its arguments.</param>
/// <param name="Rejection">Why the command was rejected; <c>null</c> if it was executed.</param>
public sealed record JournalEntry(DateTimeOffset At, string Caller, string Command, string? Rejection);
