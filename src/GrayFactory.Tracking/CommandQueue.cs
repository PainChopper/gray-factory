using System.Threading.Channels;

namespace GrayFactory.Tracking;

/// <summary>
/// The single writer of a store: commands from any number of threads run one at a time, in the order received.
/// Each command is checked against the model rules, written to the store, written to the journal and only then answered.
/// Reads do not go through the queue; they use the store directly.
/// </summary>
/// <remarks>
/// On disposal the command that has already started is completed; the commands still waiting are rejected,
/// and new ones are refused with <see cref="ObjectDisposedException"/>.
/// </remarks>
public sealed class CommandQueue : IAsyncDisposable
{
    private const string StoppingRejection = "The command queue is stopping; the command was not executed.";

    private readonly Channel<PendingCommand> _commands =
        Channel.CreateUnbounded<PendingCommand>(new UnboundedChannelOptions { SingleReader = true });

    private readonly ITrackingStore _store;
    private readonly ICommandJournal _journal;
    private readonly TimeProvider _timeProvider;
    private readonly Task _writer;
    private volatile bool _stopping;

    public CommandQueue(ITrackingStore store, ICommandJournal journal, TimeProvider timeProvider)
    {
        _store = store;
        _journal = journal;
        _timeProvider = timeProvider;
        _writer = Task.Run(WriteAsync);
    }

    /// <summary>Queues <paramref name="command"/> and completes once it has been executed or rejected and journaled.</summary>
    /// <exception cref="ObjectDisposedException">The queue has been disposed.</exception>
    public Task<CommandResult<TRecord>> SubmitAsync<TRecord>(TrackingCommand<TRecord> command)
        where TRecord : class
    {
        ArgumentNullException.ThrowIfNull(command);
        PendingCommand<TRecord> pending = new(command);
        ObjectDisposedException.ThrowIf(!_commands.Writer.TryWrite(pending), this);
        return pending.Completion;
    }

    public async ValueTask DisposeAsync()
    {
        _stopping = true;
        _commands.Writer.TryComplete();
        await _writer;
    }

    private async Task WriteAsync()
    {
        await foreach (PendingCommand pending in _commands.Reader.ReadAllAsync())
        {
            if (_stopping)
            {
                await pending.RejectOnStopAsync(_journal, _timeProvider);
            }
            else
            {
                await pending.ExecuteAsync(_store, _journal, _timeProvider);
            }
        }
    }

    private abstract class PendingCommand
    {
        public abstract Task ExecuteAsync(ITrackingStore store, ICommandJournal journal, TimeProvider timeProvider);

        public abstract Task RejectOnStopAsync(ICommandJournal journal, TimeProvider timeProvider);
    }

    private sealed class PendingCommand<TRecord>(TrackingCommand<TRecord> command) : PendingCommand
        where TRecord : class
    {
        private readonly TaskCompletionSource<CommandResult<TRecord>> _completion =
            new(TaskCreationOptions.RunContinuationsAsynchronously);

        public Task<CommandResult<TRecord>> Completion => _completion.Task;

        public override async Task ExecuteAsync(ITrackingStore store, ICommandJournal journal, TimeProvider timeProvider)
        {
            CommandResult<TRecord> result;
            try
            {
                result = command.Execute(store, timeProvider);
            }
            catch (Exception exception)
            {
                // A storage failure belongs to the caller; the queue goes on with the next command.
                _completion.SetException(exception);
                return;
            }

            await CompleteAsync(result, journal, timeProvider);
        }

        public override Task RejectOnStopAsync(ICommandJournal journal, TimeProvider timeProvider) =>
            CompleteAsync(CommandResult<TRecord>.Rejected(RejectionCodes.QueueStopping, StoppingRejection), journal, timeProvider);

        private async Task CompleteAsync(CommandResult<TRecord> result, ICommandJournal journal, TimeProvider timeProvider)
        {
            JournalEntry entry = new(timeProvider.GetUtcNow(), command.Caller, command.ToString(), result.Rejection);
            try
            {
                await journal.WriteAsync(entry);
            }
            catch (Exception exception)
            {
                // The store already holds the outcome and must not be rolled back: the caller learns of the failure from the result.
                result = result with { JournalFailure = exception };
            }

            _completion.SetResult(result);
        }
    }
}
