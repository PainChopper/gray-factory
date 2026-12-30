namespace GrayFactory.Tracking;

/// <summary>
/// A command that changes tasks or tickets. <see cref="CommandRunner"/> executes each command in its own write
/// transaction of the store: the command checks the model rules against the current stored records and then writes
/// its change together with its journal line.
/// </summary>
/// <typeparam name="TRecord">The kind of record the command works on.</typeparam>
/// <param name="SessionId">
/// SHA-256 hash of the session the command comes from, as 64 lowercase hexadecimal characters; <c>null</c> if the
/// session is unknown. The journal records it.
/// </param>
/// <param name="Client">
/// Client slug of the session the command comes from (<c>1..64</c> chars from <c>[a-z0-9-]</c>); <c>null</c> if
/// unknown. The journal records it.
/// </param>
public abstract record TrackingCommand<TRecord>(string? SessionId, string? Client = null)
    where TRecord : class
{
    /// <summary>
    /// Checks and makes the change inside <paramref name="transaction"/>. An executed command that changes anything
    /// appends exactly one journal line. A rejected command, or one that returns an existing record as it is, writes
    /// nothing.
    /// </summary>
    internal abstract CommandResult<TRecord> Execute(ITrackingTransaction transaction, CommandContext context);
}
