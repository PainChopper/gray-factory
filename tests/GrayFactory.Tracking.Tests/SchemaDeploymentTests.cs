using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

public sealed class SchemaDeploymentTests : IDisposable
{
    private const string SchemaScript = "GrayFactory.Tracking.Sqlite.Scripts.0001_CreateSchema.sql";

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
        Assert.Contains(schema, line => line.StartsWith("table Journal:", StringComparison.Ordinal));
        Assert.Contains(schema, line => line.StartsWith("trigger Tasks_IdImmutable:", StringComparison.Ordinal));
        AssertDeployedOnce(schema);
        Assert.Equal("wal", _database.ReadJournalMode());
        Assert.Empty(store.ListTasks(TaskState.New));
        Assert.Empty(_database.ReadJournal());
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
    public async Task Open_ManyStoresAtOnceOnEmptyDirectory_AllOpenOneDeployedDatabase()
    {
        SqliteTrackingStore[] stores = await Concurrently.RunAsync(8, _ => SqliteTrackingStore.Open(_database.FilePath));

        AssertDeployedOnce(_database.ReadSchema());
        Assert.Equal("wal", _database.ReadJournalMode());
        Assert.All(stores, store => Assert.Empty(store.ListTasks(TaskState.New)));
    }

    [Fact]
    public void Open_DatabaseWithScriptUnknownToThisBuild_ThrowsAndChangesNothing()
    {
        const string NewerScript = "GrayFactory.Tracking.Sqlite.Scripts.0002_FromNewerServer.sql";
        SqliteTrackingStore.Open(_database.FilePath);
        using (SqliteConnection connection = _database.Open())
        using (SqliteCommand command = connection.CreateCommand())
        {
            command.CommandText = "INSERT INTO SchemaVersions (ScriptName, Applied) VALUES ($name, '2026-12-14 01:21:00')";
            command.Parameters.AddWithValue("$name", NewerScript);
            command.ExecuteNonQuery();
        }

        IReadOnlyList<string> upgraded = _database.ReadSchema();

        DatabaseSchemaTooNewException exception =
            Assert.Throws<DatabaseSchemaTooNewException>(() => SqliteTrackingStore.Open(_database.FilePath));

        Assert.Equal(
            $"The database '{_database.FilePath}' has a newer schema than this server knows: it has the schema scripts {NewerScript} "
            + "applied. A newer version of the server has upgraded it; restart the session to use that version.",
            exception.Message);
        Assert.Equal(upgraded, _database.ReadSchema());
    }

    [Fact]
    public void Open_MissingDirectory_ThrowsAndCreatesNothing()
    {
        string missingDirectory = Path.Combine(_database.DirectoryPath, "missing");

        Assert.Throws<DirectoryNotFoundException>(() => SqliteTrackingStore.Open(Path.Combine(missingDirectory, "state.db")));

        Assert.False(Directory.Exists(missingDirectory));
    }

    private static void AssertDeployedOnce(IReadOnlyList<string> schema)
    {
        string applied = Assert.Single(schema, line => line.StartsWith("applied ", StringComparison.Ordinal));
        Assert.StartsWith($"applied {SchemaScript} at ", applied, StringComparison.Ordinal);
    }
}
