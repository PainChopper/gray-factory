namespace GrayFactory.Tracking;

/// <summary>
/// Persistent storage of tasks, tickets and the journal of their changes. Reads and writes may run at any time from
/// any thread, and other stores, in this process or in others, may work on the same data: writers wait for each other.
/// </summary>
public interface ITrackingStore : ITrackingReader
{
    /// <summary>
    /// Runs <paramref name="change"/> in one write transaction and returns its result. No other writer comes in
    /// between, so what the change reads stays current until it ends. Everything it wrote is committed when it
    /// returns and rolled back when it throws; the exception then reaches the caller.
    /// </summary>
    TResult Write<TResult>(Func<ITrackingTransaction, TResult> change);
}
