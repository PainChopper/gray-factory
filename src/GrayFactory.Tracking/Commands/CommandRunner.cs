namespace GrayFactory.Tracking;

/// <summary>
/// Executes tracking commands, each in its own write transaction of the store, and answers once the transaction has
/// ended. The runner keeps no state of its own: it may be called from any number of threads at once, and several
/// runners, in this process or in others, may work on the same database. Writers wait for each other on the lock of
/// the store; reads do not go through the runner, they use the store directly.
/// </summary>
public sealed class CommandRunner
{
    private readonly ITrackingStore _store;
    private readonly CommandContext _context;

    /// <param name="store">Where tasks, tickets and the journal are kept.</param>
    /// <param name="timeProvider">The clock for change times and the local time zone of ticket file names.</param>
    /// <param name="runtimeRoot">The runtime directory; published ticket paths are relative to it.</param>
    /// <exception cref="DirectoryNotFoundException">The runtime directory does not exist.</exception>
    public CommandRunner(ITrackingStore store, TimeProvider timeProvider, string runtimeRoot)
    {
        ArgumentNullException.ThrowIfNull(store);
        ArgumentNullException.ThrowIfNull(timeProvider);
        ArgumentException.ThrowIfNullOrWhiteSpace(runtimeRoot);
        string fullRoot = Path.GetFullPath(runtimeRoot);
        if (!Directory.Exists(fullRoot))
        {
            throw new DirectoryNotFoundException($"The runtime root '{fullRoot}' does not exist.");
        }

        _store = store;
        _context = new CommandContext(timeProvider, fullRoot);
    }

    /// <summary>
    /// Executes <paramref name="command"/> or rejects it. If the store fails to write the change or its journal line,
    /// including when the lock of the database is not released in time, the store's exception reaches the caller and
    /// nothing is stored.
    /// </summary>
    public CommandResult<TRecord> Execute<TRecord>(TrackingCommand<TRecord> command)
        where TRecord : class
    {
        ArgumentNullException.ThrowIfNull(command);
        string? sessionId = command.SessionId;
        if (sessionId is not null && !TrackingIdentifiers.IsValidSessionHash(sessionId))
        {
            return CommandResult<TRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The session ID '{sessionId}' is not a SHA-256 hash: it must be {TrackingIdentifiers.SessionHashLength} lowercase hexadecimal characters.");
        }

        string? client = command.Client;
        if (client is not null && !TrackingIdentifiers.IsValidClient(client))
        {
            return CommandResult<TRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The client '{client}' is not valid: it must be 1 to {TrackingIdentifiers.MaxClientLength} lowercase ASCII letters, digits or hyphens.");
        }

        return _store.Write(transaction => command.Execute(transaction, _context));
    }
}
