using System.Globalization;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// Bindings of session hashes to lead names in one SQLite file shared by several server processes.
/// Every call opens its own connection; the instance keeps no mutable state.
/// </summary>
public sealed class LeadBindingStore
{
    private const string SetBusyTimeout = "PRAGMA busy_timeout = 5000";

    private readonly string _connectionString;
    private readonly TimeProvider _timeProvider;

    private LeadBindingStore(string connectionString, TimeProvider timeProvider)
    {
        _connectionString = connectionString;
        _timeProvider = timeProvider;
    }

    /// <summary>
    /// Opens the store on <paramref name="databasePath"/>: creates the file if it is absent (but not its directory),
    /// switches it to WAL and creates the schema if it does not exist yet.
    /// </summary>
    public static LeadBindingStore Open(string databasePath, TimeProvider timeProvider)
    {
        // Pooling is off so that each call really gets its own connection and the file is released after it.
        string connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = databasePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            Pooling = false,
        }.ToString();
        LeadBindingStore store = new(connectionString, timeProvider);

        using SqliteConnection connection = store.OpenConnection();
        using SqliteCommand journalMode = connection.CreateCommand();
        journalMode.CommandText = "PRAGMA journal_mode = WAL";
        string? mode = journalMode.ExecuteScalar() as string;
        if (!string.Equals(mode, "wal", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"The database could not be switched to WAL journal mode; the current mode is '{mode}'.");
        }

        using SqliteCommand createTable = connection.CreateCommand();
        createTable.CommandText = """
            CREATE TABLE IF NOT EXISTS LeadBindings (
                SessionHash TEXT NOT NULL PRIMARY KEY,
                LeadName TEXT NOT NULL,
                BoundAt TEXT NOT NULL
            )
            """;
        createTable.ExecuteNonQuery();
        return store;
    }

    /// <summary>
    /// Binds <paramref name="sessionHash"/> to <paramref name="leadName"/> in one <c>BEGIN IMMEDIATE</c> transaction.
    /// An existing binding is never overwritten.
    /// </summary>
    public BindLeadResult Bind(string sessionHash, string leadName)
    {
        using SqliteConnection connection = OpenConnection();
        using SqliteTransaction transaction = connection.BeginTransaction(deferred: false);

        using SqliteCommand select = connection.CreateCommand();
        select.Transaction = transaction;
        select.CommandText = "SELECT LeadName, BoundAt FROM LeadBindings WHERE SessionHash = $hash";
        select.Parameters.AddWithValue("$hash", sessionHash);
        using (SqliteDataReader reader = select.ExecuteReader())
        {
            if (reader.Read())
            {
                string existingLead = reader.GetString(0);
                DateTimeOffset existingBoundAt = ParseUtc(reader.GetString(1));
                LeadBindingStatus status = string.Equals(existingLead, leadName, StringComparison.Ordinal)
                    ? LeadBindingStatus.Unchanged
                    : LeadBindingStatus.Conflict;
                return new BindLeadResult(status, existingLead, existingBoundAt);
            }
        }

        DateTimeOffset boundAt = _timeProvider.GetUtcNow();
        using SqliteCommand insert = connection.CreateCommand();
        insert.Transaction = transaction;
        insert.CommandText = "INSERT INTO LeadBindings (SessionHash, LeadName, BoundAt) VALUES ($hash, $lead, $boundAt)";
        insert.Parameters.AddWithValue("$hash", sessionHash);
        insert.Parameters.AddWithValue("$lead", leadName);
        insert.Parameters.AddWithValue("$boundAt", FormatUtc(boundAt));
        insert.ExecuteNonQuery();
        transaction.Commit();
        return new BindLeadResult(LeadBindingStatus.Bound, leadName, boundAt);
    }

    /// <summary>Returns the lead bound to <paramref name="sessionHash"/>, or <c>null</c> if there is none.</summary>
    public string? FindLeadName(string sessionHash)
    {
        using SqliteConnection connection = OpenConnection();
        using SqliteCommand select = connection.CreateCommand();
        select.CommandText = "SELECT LeadName FROM LeadBindings WHERE SessionHash = $hash";
        select.Parameters.AddWithValue("$hash", sessionHash);
        return select.ExecuteScalar() as string;
    }

    private static string FormatUtc(DateTimeOffset value) => value.UtcDateTime.ToString("O", CultureInfo.InvariantCulture);

    private static DateTimeOffset ParseUtc(string text) =>
        DateTimeOffset.Parse(text, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal);

    private SqliteConnection OpenConnection()
    {
        SqliteConnection connection = new(_connectionString);
        try
        {
            connection.Open();
            using SqliteCommand busyTimeout = connection.CreateCommand();
            busyTimeout.CommandText = SetBusyTimeout;
            busyTimeout.ExecuteNonQuery();
            return connection;
        }
        catch
        {
            connection.Dispose();
            throw;
        }
    }
}
