namespace GrayFactory.Tracking;

/// <summary>
/// A command that changes tasks or tickets. Commands run one at a time through <see cref="CommandQueue"/>:
/// each checks the model rules against the current stored records and then writes its change.
/// </summary>
/// <typeparam name="TRecord">The kind of record the command works on.</typeparam>
/// <param name="Caller">Who sends the command; the journal records it.</param>
public abstract record TrackingCommand<TRecord>(string Caller)
    where TRecord : class
{
    internal CommandResult<TRecord> Execute(ITrackingStore store, TimeProvider timeProvider) =>
        string.IsNullOrWhiteSpace(Caller)
            ? CommandResult<TRecord>.Rejected(RejectionCodes.InvalidArgument, "The caller name is required.")
            : ExecuteCore(store, timeProvider);

    private protected abstract CommandResult<TRecord> ExecuteCore(ITrackingStore store, TimeProvider timeProvider);
}
