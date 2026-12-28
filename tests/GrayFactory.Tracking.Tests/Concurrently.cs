namespace GrayFactory.Tracking.Tests;

/// <summary>Runs actions on their own threads, released together through a barrier.</summary>
public static class Concurrently
{
    /// <summary>Runs <paramref name="action"/> for indexes 0 to <paramref name="count"/> - 1 at once and returns the results in index order.</summary>
    public static async Task<T[]> RunAsync<T>(int count, Func<int, T> action)
    {
        using Barrier barrier = new(count);
        Task<T>[] runs = [.. Enumerable.Range(0, count).Select(index => Task.Factory.StartNew(
            () =>
            {
                barrier.SignalAndWait();
                return action(index);
            },
            CancellationToken.None,
            TaskCreationOptions.LongRunning,
            TaskScheduler.Default))];
        return await Task.WhenAll(runs);
    }
}
