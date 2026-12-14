using System.Diagnostics.CodeAnalysis;

namespace GrayFactory.Tracking;

/// <summary>The outcome of a command: the record it produced, or the reason it was rejected.</summary>
/// <typeparam name="TRecord">The kind of record the command works on.</typeparam>
public sealed record CommandResult<TRecord>
    where TRecord : class
{
    private CommandResult(TRecord? record, string? rejectionCode, string? rejection)
    {
        Record = record;
        RejectionCode = rejectionCode;
        Rejection = rejection;
    }

    /// <summary>
    /// The record after an executed command. After a rejection, the current stored record if the command addressed
    /// one that exists, so the caller can see the fresh state; otherwise <c>null</c>.
    /// </summary>
    public TRecord? Record { get; }

    /// <summary>Why the command was rejected; <c>null</c> if it was executed.</summary>
    public string? Rejection { get; }

    /// <summary>The stable code for a rejection; <c>null</c> if the command was executed.</summary>
    public string? RejectionCode { get; }

    [MemberNotNullWhen(true, nameof(Record))]
    public bool IsExecuted => Rejection is null && Record is not null;

    /// <summary>
    /// Set when the journal entry for this command could not be written. The outcome itself stands:
    /// an executed command stays in the store.
    /// </summary>
    public Exception? JournalFailure { get; init; }

    public static CommandResult<TRecord> Executed(TRecord record) => new(record, null, null);

    public static CommandResult<TRecord> Rejected(string code, string reason, TRecord? current = null) =>
        new(current, code, reason);
}
