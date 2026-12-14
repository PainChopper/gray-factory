using System.Globalization;
using Dapper;
using DbUp;
using DbUp.Engine;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Sqlite;

/// <summary>
/// Tasks and tickets in one SQLite file. The schema comes from the numbered scripts in <c>Scripts</c>,
/// applied by DbUp when the store is opened. Every call opens its own connection; the instance keeps no mutable state.
/// </summary>
public sealed class SqliteTrackingStore : ITrackingStore
{
    private const string TaskColumns = "Id, ExternalId, Title, LeadName, State, Version, CreatedAt, UpdatedAt";
    private const string TicketColumns = "Number, TaskId, Role, Title, State, Outcome, TicketPath, Version, CreatedAt, UpdatedAt";
    private const string ContainsIgnoreCase = "contains_ignore_case";

    private readonly string _connectionString;

    private SqliteTrackingStore(string connectionString) => _connectionString = connectionString;

    /// <summary>
    /// Opens the store on <paramref name="databasePath"/>: creates the file if it is absent and applies the schema
    /// scripts it is missing, in order. The directory of the file must exist.
    /// </summary>
    /// <exception cref="DirectoryNotFoundException">The directory of the database file does not exist.</exception>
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
        }.ToString();

        DatabaseUpgradeResult upgrade = DeployChanges.To
            .SqliteDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(typeof(SqliteTrackingStore).Assembly)
            .WithTransactionPerScript()
            .LogToNowhere()
            .Build()
            .PerformUpgrade();
        if (!upgrade.Successful)
        {
            throw new InvalidOperationException(
                $"The schema of the database '{fullPath}' could not be upgraded; script '{upgrade.ErrorScript?.Name}' failed.",
                upgrade.Error);
        }

        SqliteTrackingStore store = new(connectionString);
        store.SwitchToWriteAheadLog();
        return store;
    }

    public TaskRecord? FindTask(int id)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.QuerySingleOrDefault<TaskRow>(
            $"SELECT {TaskColumns} FROM Tasks WHERE Id = $id",
            new { id })?.ToRecord();
    }

    public IReadOnlyList<TaskRecord> ListTasks(TaskState state)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.Query<TaskRow>(
                $"SELECT {TaskColumns} FROM Tasks WHERE State = $state ORDER BY Id",
                new { state = ModelNames.ToText(state) },
                buffered: false)
            .Select(row => row.ToRecord())
            .ToList();
    }

    public TicketRecord? FindTicket(int number)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.QuerySingleOrDefault<TicketRow>(
            $"SELECT {TicketColumns} FROM Tickets WHERE Number = $number",
            new { number })?.ToRecord();
    }

    public IReadOnlyList<TicketRecord> ListTickets(TicketRole role, TicketState state)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.Query<TicketRow>(
                $"SELECT {TicketColumns} FROM Tickets WHERE Role = $role AND State = $state ORDER BY Number",
                new { role = ModelNames.ToText(role), state = ModelNames.ToText(state) },
                buffered: false)
            .Select(row => row.ToRecord())
            .ToList();
    }

    public IReadOnlyList<TicketRecord> ListTicketsByTask(int taskId)
    {
        using SqliteConnection connection = OpenConnection();
        return connection.Query<TicketRow>(
                $"SELECT {TicketColumns} FROM Tickets WHERE TaskId = $taskId ORDER BY Number ASC",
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
                $"SELECT {TicketColumns} FROM Tickets WHERE {ContainsIgnoreCase}(Title, $fragment) ORDER BY Number",
                new { fragment },
                buffered: false)
            .Select(row => row.ToRecord())
            .ToList();
    }

    public int ReadLastTicketNumber()
    {
        using SqliteConnection connection = OpenConnection();
        // AUTOINCREMENT keeps the highest number ever used in sqlite_sequence, even after its row is gone.
        const string sql = "SELECT seq FROM sqlite_sequence WHERE name = 'Tickets'";
        return connection.ExecuteScalar(sql) is long last ? checked((int)last) : 0;
    }

    public TaskRecord InsertTask(TaskRecord task)
    {
        using SqliteConnection connection = OpenConnection();
        const string sql = """
            INSERT INTO Tasks (ExternalId, Title, LeadName, State, Version, CreatedAt, UpdatedAt)
            VALUES ($externalId, $title, $leadName, $state, $version, $createdAt, $updatedAt)
            RETURNING Id
            """;
        long id = connection.ExecuteScalar<long>(sql, new
        {
            externalId = task.ExternalId,
            title = task.Title,
            leadName = task.LeadName,
            state = ModelNames.ToText(task.State),
            version = task.Version,
            createdAt = FormatUtc(task.CreatedAt),
            updatedAt = FormatUtc(task.UpdatedAt),
        });
        return task with { Id = checked((int)id) };
    }

    public void InsertTicket(TicketRecord ticket)
    {
        // The immutable path contains the ticket number. The single writer serializes allocation
        // and insertion so another command cannot use the next number between the two calls.
        using SqliteConnection connection = OpenConnection();
        string sql = $"""
            INSERT INTO Tickets ({TicketColumns})
            VALUES ($number, $taskId, $role, $title, $state, $outcome, $ticketPath, $version, $createdAt, $updatedAt)
            """;
        connection.Execute(sql, new
        {
            number = ticket.Number,
            taskId = ticket.TaskId,
            role = ModelNames.ToText(ticket.Role),
            title = ticket.Title,
            state = ModelNames.ToText(ticket.State),
            outcome = ticket.Outcome,
            ticketPath = ticket.TicketPath,
            version = ticket.Version,
            createdAt = FormatUtc(ticket.CreatedAt),
            updatedAt = FormatUtc(ticket.UpdatedAt),
        });
    }

    public bool UpdateTask(TaskRecord task, int expectedVersion)
    {
        using SqliteConnection connection = OpenConnection();
        const string sql = """
            UPDATE Tasks SET LeadName = $leadName, State = $state, Version = $version, UpdatedAt = $updatedAt
            WHERE Id = $id AND Version = $expectedVersion
            """;
        return connection.Execute(sql, new
        {
            leadName = task.LeadName,
            state = ModelNames.ToText(task.State),
            version = task.Version,
            updatedAt = FormatUtc(task.UpdatedAt),
            id = task.Id,
            expectedVersion,
        }) == 1;
    }

    public bool UpdateTicket(TicketRecord ticket, int expectedVersion)
    {
        using SqliteConnection connection = OpenConnection();
        const string sql = """
            UPDATE Tickets SET State = $state, Outcome = $outcome, Version = $version, UpdatedAt = $updatedAt
            WHERE Number = $number AND Version = $expectedVersion
            """;
        return connection.Execute(sql, new
        {
            state = ModelNames.ToText(ticket.State),
            outcome = ticket.Outcome,
            version = ticket.Version,
            updatedAt = FormatUtc(ticket.UpdatedAt),
            number = ticket.Number,
            expectedVersion,
        }) == 1;
    }

    private static string FormatUtc(DateTimeOffset value) => value.UtcDateTime.ToString("O", CultureInfo.InvariantCulture);

    private static DateTimeOffset ParseUtc(string text) =>
        DateTimeOffset.Parse(text, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal);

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

    // Match SQLite's column types at the Dapper boundary.
    private sealed record TaskRow(
        long Id,
        string? ExternalId,
        string Title,
        string? LeadName,
        string State,
        long Version,
        string CreatedAt,
        string UpdatedAt)
    {
        public TaskRecord ToRecord() => new(
            checked((int)Id), ExternalId, Title, LeadName, ModelNames.ParseTaskState(State),
            checked((int)Version), ParseUtc(CreatedAt), ParseUtc(UpdatedAt));
    }

    private sealed record TicketRow(
        long Number,
        long? TaskId,
        string Role,
        string Title,
        string State,
        string? Outcome,
        string TicketPath,
        long Version,
        string CreatedAt,
        string UpdatedAt)
    {
        public TicketRecord ToRecord() => new(
            checked((int)Number), checked((int?)TaskId), ModelNames.ParseTicketRole(Role), Title,
            ModelNames.ParseTicketState(State), Outcome, TicketPath,
            checked((int)Version), ParseUtc(CreatedAt), ParseUtc(UpdatedAt));
    }
}
