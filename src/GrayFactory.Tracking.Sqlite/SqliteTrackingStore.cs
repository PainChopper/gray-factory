using Dapper;
using DbUp;
using DbUp.Engine;
using DbUp.Sqlite.Helpers;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Sqlite;

/// <summary>
/// Tasks, tickets and the journal of their changes in one SQLite file. The schema comes from the numbered scripts
/// in <c>Scripts</c>, applied by DbUp when the store is opened. Every call opens its own connection; the instance
/// keeps no mutable state. Any number of stores, in one process or in several, may work on the same file.
/// </summary>
public sealed class SqliteTrackingStore : ITrackingStore
{
    /// <summary>
    /// How long a statement waits for a lock held by another connection before it fails with
    /// <see cref="SqliteException"/>. The provider retries a locked statement until this time runs out.
    /// </summary>
    private const int LockTimeoutSeconds = 30;

    private const string ContainsIgnoreCase = "contains_ignore_case";

    private readonly string _connectionString;

    private SqliteTrackingStore(string connectionString) => _connectionString = connectionString;

    /// <summary>
    /// Opens the store on <paramref name="databasePath"/>: creates the file if it is absent and applies the schema
    /// scripts it is missing, in order. The directory of the file must exist. Stores that open the same file at
    /// once apply the scripts only once.
    /// </summary>
    /// <exception cref="DirectoryNotFoundException">The directory of the database file does not exist.</exception>
    /// <exception cref="DatabaseSchemaTooNewException">A newer version of the server has upgraded the database.</exception>
    /// <exception cref="InvalidOperationException">A schema script failed.</exception>
    public static SqliteTrackingStore Open(string databasePath)
    {
        string fullPath = Path.GetFullPath(databasePath);
        string directory = Path.GetDirectoryName(fullPath)!;
        if (!Directory.Exists(directory))
        {
            throw new DirectoryNotFoundException($"The directory of the database '{fullPath}' does not exist.");
        }

        // Pooling is off so that the file is released as soon as each call ends.
        string connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = fullPath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            ForeignKeys = true,
            Pooling = false,
            DefaultTimeout = LockTimeoutSeconds,
        }.ToString();

        SqliteTrackingStore store = new(connectionString);
        store.Deploy(fullPath);
        store.SwitchToWriteAheadLog();
        return store;
    }

    public TaskRecord? FindTask(int id)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.QuerySingleOrDefault<TaskRow>(TaskRow.SelectById, new { id })?.ToRecord();
    }

    public IReadOnlyList<TaskRecord> ListTasks(TaskState state)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.Query<TaskRow>(
                $"SELECT {TaskRow.Columns} FROM Tasks WHERE State = $state ORDER BY Id",
                new { state = ModelNames.ToText(state) },
                buffered: false)
            .Select(row => row.ToRecord())
            .ToList();
    }

    public TicketRecord? FindTicket(int number)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.QuerySingleOrDefault<TicketRow>(TicketRow.SelectByNumber, new { number })?.ToRecord();
    }

    public IReadOnlyList<TicketRecord> ListTickets(TicketRole? role, TicketState? state)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.Query<TicketRow>(
                $"SELECT {TicketRow.Columns} FROM Tickets WHERE ($role IS NULL OR Role = $role) "
                + "AND ($state IS NULL AND State IN ($new, $inProgress) OR State = $state) ORDER BY Number",
                new
                {
                    role = role is null ? null : ModelNames.ToText(role.Value),
                    state = state is null ? null : ModelNames.ToText(state.Value),
                    @new = ModelNames.ToText(TicketState.New),
                    inProgress = ModelNames.ToText(TicketState.InProgress),
                },
                buffered: false)
            .Select(row => row.ToRecord())
            .ToList();
    }

    public IReadOnlyList<TicketRecord> ListTicketsByTask(int taskId)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.Query<TicketRow>(
                $"SELECT {TicketRow.Columns} FROM Tickets WHERE TaskId = $taskId ORDER BY Number ASC",
                new { taskId },
                buffered: false)
            .Select(row => row.ToRecord())
            .ToList();
    }

    /// <inheritdoc/>
    /// <remarks>
    /// SQLite folds case only for ASCII letters, so the comparison runs in .NET through a function
    /// registered on the connection.
    /// </remarks>
    public IReadOnlyList<TicketRecord> SearchTickets(string fragment)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(fragment);
        using SqliteConnection connection = OpenConnection();
        connection.CreateFunction<string, string, bool>(
            ContainsIgnoreCase,
            (text, part) => text.Contains(part, StringComparison.OrdinalIgnoreCase),
            isDeterministic: true);
        return connection.Query<TicketRow>(
                $"SELECT {TicketRow.Columns} FROM Tickets WHERE {ContainsIgnoreCase}(Title, $fragment) ORDER BY Number",
                new { fragment },
                buffered: false)
            .Select(row => row.ToRecord())
            .ToList();
    }

    /// <inheritdoc/>
    /// <remarks>
    /// The transaction is immediate: it takes the write lock at the start, so the reads inside it see the state
    /// the change is checked against, and no other writer can come in between.
    /// </remarks>
    public TResult Write<TResult>(Func<ITrackingTransaction, TResult> change)
    {
        ArgumentNullException.ThrowIfNull(change);
        using SqliteConnection connection = OpenConnection();
        using SqliteTransaction transaction = connection.BeginTransaction(deferred: false);
        TResult result = change(new SqliteTrackingTransaction(connection, transaction));
        transaction.Commit();
        return result;
    }

    /// <summary>
    /// Checks the applied schema scripts and applies the missing ones, all in one transaction that holds the write
    /// lock from its start. Stores that open the same new file at once therefore deploy it one after another: the
    /// first applies the scripts, the others wait for the lock and then find nothing to apply.
    /// </summary>
    private void Deploy(string fullPath)
    {
        using SqliteConnection connection = OpenConnection();

        // DbUp runs its commands on this connection without transactions of its own, so they all fall into this one.
        // It is begun in SQL rather than with BeginTransaction: the provider would then require every DbUp command to
        // carry the transaction object. If anything below throws, closing the connection rolls the transaction back.
        connection.Execute("BEGIN IMMEDIATE");
        UpgradeEngine upgrader = DeployChanges.To
            .SqliteDatabase(new SharedConnection(connection))
            .WithScriptsEmbeddedInAssembly(typeof(SqliteTrackingStore).Assembly)
            .WithoutTransaction()
            .LogToNowhere()
            .Build();

        List<string> unknownScripts = upgrader.GetExecutedButNotDiscoveredScripts();
        if (unknownScripts.Count > 0)
        {
            throw new DatabaseSchemaTooNewException(fullPath, unknownScripts);
        }

        DatabaseUpgradeResult upgrade = upgrader.PerformUpgrade();
        if (!upgrade.Successful)
        {
            throw new InvalidOperationException(
                $"The schema of the database '{fullPath}' could not be upgraded; script '{upgrade.ErrorScript?.Name}' failed.",
                upgrade.Error);
        }

        connection.Execute("COMMIT");
    }

    /// <summary>
    /// Switches the file to WAL: readers and the writer then do not wait for each other. The mode is kept in the file.
    /// </summary>
    private void SwitchToWriteAheadLog()
    {
        using SqliteConnection connection = OpenConnection();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "PRAGMA journal_mode = WAL";
        string? mode = command.ExecuteScalar() as string;
        if (!string.Equals(mode, "wal", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"The database could not be switched to WAL journal mode; the current mode is '{mode}'.");
        }
    }

    private SqliteConnection OpenConnection()
    {
        SqliteConnection connection = new(_connectionString);
        try
        {
            connection.Open();
            return connection;
        }
        catch
        {
            connection.Dispose();
            throw;
        }
    }
}
