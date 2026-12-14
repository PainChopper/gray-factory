using DbUp;
using DbUp.Engine;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

public sealed class SchemaDeploymentTests : IDisposable
{
    private const string InitialMigration = "GrayFactory.Tracking.Sqlite.Scripts.0001_CreateTasksAndTickets.sql";
    private const string ImmutableIdMigration = "GrayFactory.Tracking.Sqlite.Scripts.0002_ProtectTaskId.sql";

    private readonly TemporaryDatabase _database = new();

    public void Dispose() => _database.Dispose();

    [Fact]
    public void Open_EmptyDirectory_CreatesDatabaseWithSchema()
    {
        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);

        Assert.True(File.Exists(_database.FilePath));
        IReadOnlyList<string> schema = _database.ReadSchema();
        Assert.Contains(schema, line => line.StartsWith("table Tasks:", StringComparison.Ordinal));
        Assert.Contains(schema, line => line.StartsWith("table Tickets:", StringComparison.Ordinal));
        AssertAppliedMigrations(schema);
        Assert.Equal("wal", _database.ReadJournalMode());
        Assert.Empty(store.ListTasks(TaskState.New));
    }

    [Fact]
    public void Open_AgainOnDeployedDatabase_ChangesNothing()
    {
        SqliteTrackingStore.Open(_database.FilePath);
        IReadOnlyList<string> deployed = _database.ReadSchema();

        SqliteTrackingStore.Open(_database.FilePath);

        Assert.Equal(deployed, _database.ReadSchema());
    }

    [Fact]
    public void Open_DatabaseWithOnlyInitialMigration_AddsIdTriggerAndPreservesData()
    {
        string connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = _database.FilePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            ForeignKeys = true,
            Pooling = false,
        }.ToString();
        DatabaseUpgradeResult initial = DeployChanges.To
            .SqliteDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(typeof(SqliteTrackingStore).Assembly, name => name == InitialMigration)
            .WithTransactionPerScript()
            .LogToNowhere()
            .Build()
            .PerformUpgrade();
        Assert.True(initial.Successful, initial.Error?.ToString());
        string initialEntry = Assert.Single(_database.ReadSchema(), IsAppliedMigration);
        Assert.StartsWith($"applied {InitialMigration} at ", initialEntry, StringComparison.Ordinal);
        int taskId = _database.InsertTask(TaskState.InProgress, "lead-a");
        int ticketNumber = _database.InsertTicket(TicketState.New);

        SqliteTrackingStore upgraded = SqliteTrackingStore.Open(_database.FilePath);
        IReadOnlyList<string> schema = _database.ReadSchema();

        AssertAppliedMigrations(schema);
        Assert.Contains(initialEntry, schema);
        Assert.Contains(schema, line => line.StartsWith("trigger Tasks_IdImmutable:", StringComparison.Ordinal));
        DateTimeOffset createdAt = new(2026, 12, 13, 0, 0, 0, TimeSpan.Zero);
        TaskRecord expectedTask = new(taskId, null, "Direct task", "lead-a", TaskState.InProgress, 1, createdAt, createdAt);
        TicketRecord expectedTicket = new(ticketNumber, null, TicketRole.Coder, "Direct ticket", TicketState.New,
            null, "MAIL/CODER/IN/direct.md", 1, createdAt, createdAt);
        Assert.Equal(expectedTask, upgraded.FindTask(taskId));
        Assert.Equal(expectedTicket, upgraded.FindTicket(ticketNumber));

        SqliteTrackingStore reopened = SqliteTrackingStore.Open(_database.FilePath);

        Assert.Equal(schema, _database.ReadSchema());
        Assert.Equal(expectedTask, reopened.FindTask(taskId));
        Assert.Equal(expectedTicket, reopened.FindTicket(ticketNumber));
    }

    [Fact]
    public void Open_MissingDirectory_ThrowsAndCreatesNothing()
    {
        string missingDirectory = Path.Combine(_database.DirectoryPath, "missing");

        Assert.Throws<DirectoryNotFoundException>(() => SqliteTrackingStore.Open(Path.Combine(missingDirectory, "state.db")));

        Assert.False(Directory.Exists(missingDirectory));
    }

    private static bool IsAppliedMigration(string line) => line.StartsWith("applied ", StringComparison.Ordinal);

    private static void AssertAppliedMigrations(IReadOnlyList<string> schema) =>
        Assert.Collection(schema.Where(IsAppliedMigration),
            line => Assert.StartsWith($"applied {InitialMigration} at ", line, StringComparison.Ordinal),
            line => Assert.StartsWith($"applied {ImmutableIdMigration} at ", line, StringComparison.Ordinal));
}
