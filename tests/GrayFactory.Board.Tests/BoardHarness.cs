using GrayFactory.Board;
using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;

namespace GrayFactory.Board.Tests;

/// <summary>
/// The board host on a temporary database and a temporary web root, listening on a free loopback port, with a command
/// runner that fills the database the way the server does. Dispose stops the host and deletes the directory.
/// </summary>
public sealed class BoardHarness : IAsyncDisposable
{
    public const string Session = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    private readonly WebApplication _app;

    private BoardHarness(string directory, SqliteTrackingStore store, WebApplication app, string baseAddress)
    {
        Directory = directory;
        Store = store;
        _app = app;
        Runner = new CommandRunner(store, TimeProvider.System, directory);
        Client = new HttpClient { BaseAddress = new Uri(baseAddress) };
    }

    public string Directory { get; }

    public string DatabasePath => Path.Combine(Directory, "state.db");

    public string WebRoot => Path.Combine(Directory, "wwwroot");

    public SqliteTrackingStore Store { get; }

    public CommandRunner Runner { get; }

    public HttpClient Client { get; }

    public static async Task<BoardHarness> StartAsync(TimeProvider? timeProvider = null)
    {
        string directory = System.IO.Directory.CreateDirectory(
            Path.Combine(Path.GetTempPath(), $"gf-board-test-{Guid.NewGuid():N}")).FullName;
        System.IO.Directory.CreateDirectory(Path.Combine(directory, "wwwroot"));
        string databasePath = Path.Combine(directory, "state.db");
        SqliteTrackingStore store = SqliteTrackingStore.Open(databasePath);
        WebApplication app = BoardHost.Build(store, databasePath, directory, Path.Combine(directory, "wwwroot"), "http://127.0.0.1:0", timeProvider ?? TimeProvider.System);
        await app.StartAsync();
        string address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        return new BoardHarness(directory, store, app, address);
    }

    public ICollection<string> ListeningAddresses =>
        _app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses;

    /// <summary>Executes a command that must succeed and returns its record.</summary>
    public TRecord Execute<TRecord>(TrackingCommand<TRecord> command)
        where TRecord : class
    {
        CommandResult<TRecord> result = Runner.Execute(command);
        Assert.True(result.IsExecuted, result.Rejection);
        return result.Record;
    }

    /// <summary>Creates a task and moves it along <paramref name="path"/>, one state after another.</summary>
    public TaskRecord CreateTask(string title, params TaskState[] path)
    {
        TaskRecord task = Execute(new GetOrCreateTask(Session, title));
        foreach (TaskState state in path)
        {
            task = Execute(new ChangeTaskState(Session, task.Id, state));
        }

        return task;
    }

    /// <summary>Creates a ticket, publishes it and moves it to <paramref name="state"/>; a new ticket stays unpublished.</summary>
    public TicketRecord CreateTicket(TicketRole role, string name, TicketState state, int? taskId = null)
    {
        IssuedTicket issued = Execute(new GetOrCreateTicket(Session, role, name, taskId ?? CreateTask("Test task").Id));
        if (state == TicketState.New)
        {
            return issued.Ticket;
        }

        string fullPath = Path.Combine(Directory, issued.TicketPath);
        System.IO.Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        File.WriteAllText(fullPath, issued.Ticket.TicketId);
        TicketRecord ticket = Execute(new CommitTicket(Session, issued.Ticket.Number));
        return state == TicketState.InProgress ? ticket : Execute(new ChangeTicketState(Session, ticket.Number, state, "outcome"));
    }

    public async ValueTask DisposeAsync()
    {
        Client.Dispose();
        await _app.DisposeAsync();
        System.IO.Directory.Delete(Directory, recursive: true);
    }
}
