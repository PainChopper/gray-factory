using DbUp;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

public sealed class SchemaDeploymentTests : IDisposable
{
    private const string SchemaScript0001 = "GrayFactory.Tracking.Sqlite.Scripts.0001_CreateSchema.sql";
    private const string SchemaScript0002 = "GrayFactory.Tracking.Sqlite.Scripts.0002_AddTicketCreatorSession.sql";
    private const string SchemaScript0003 = "GrayFactory.Tracking.Sqlite.Scripts.0003_AddTaskAndJournalClient.sql";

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
        Assert.Contains(schema, line => line.StartsWith("index Journal_Entity_Id:", StringComparison.Ordinal));
        Assert.DoesNotContain(schema, line => line.StartsWith("trigger ", StringComparison.Ordinal));
        AssertDeployedAll(schema);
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

        AssertDeployedAll(_database.ReadSchema());
        Assert.Equal("wal", _database.ReadJournalMode());
        Assert.All(stores, store => Assert.Empty(store.ListTasks(TaskState.New)));
    }

    [Fact]
    public void Open_DatabaseWithScriptUnknownToThisBuild_ThrowsAndChangesNothing()
    {
        const string NewerScript = "GrayFactory.Tracking.Sqlite.Scripts.0004_FromNewerServer.sql";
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

    [Fact]
    public void Open_DatabaseAt0001WithRealData_MigratesTo0003PreservingOldRowsAndAcceptingNewWrites()
    {
        CreateDatabaseAt0001WithData();
        Assert.Equal(
            ["Number", "TaskId", "Role", "Name", "State", "Outcome", "TicketPath", "CreatedAt", "UpdatedAt"],
            ReadColumnNames("Tickets"));

        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);

        AssertDeployedAll(_database.ReadSchema());
        Assert.Contains("CreatedByClient", ReadColumnNames("Tickets"));
        Assert.Contains("CreatedInSessionId", ReadColumnNames("Tickets"));
        Assert.Contains("CreatedByClient", ReadColumnNames("Tasks"));
        Assert.Contains("CreatedInSessionId", ReadColumnNames("Tasks"));
        Assert.Contains("ClaimedByClient", ReadColumnNames("Tasks"));
        Assert.Contains("Client", ReadColumnNames("Journal"));
        Assert.Contains(_database.ReadSchema(), line => line.StartsWith("index Journal_Entity_Id:", StringComparison.Ordinal));

        TaskRecord legacyTask = Assert.Single(store.ListTasks(TaskState.InProgress));
        Assert.Equal((1, "GF-1", "Legacy task", TrackingHarness.SessionA), (legacyTask.Id, legacyTask.ExternalId, legacyTask.Title, legacyTask.ClaimedInSessionId));
        Assert.Null(legacyTask.CreatedByClient);
        Assert.Null(legacyTask.CreatedInSessionId);
        Assert.Null(legacyTask.ClaimedByClient);

        TicketRecord legacyOpen = Assert.Single(store.ListTickets(null, null));
        Assert.Equal((1, 1, TicketRole.Coder, "legacy-open", TicketState.InProgress, null, "MAIL/CODER/IN/T0001_20261213-2052_CODER_legacy-open.md"),
            (legacyOpen.Number, legacyOpen.TaskId, legacyOpen.Role, legacyOpen.Name, legacyOpen.State, legacyOpen.Outcome, legacyOpen.TicketPath));
        Assert.Null(legacyOpen.CreatedByClient);
        Assert.Null(legacyOpen.CreatedInSessionId);

        TicketRecord legacyClosed = Assert.Single(store.ListTickets(null, TicketState.Done));
        Assert.Equal((2, null, TicketRole.Analyst, "legacy-done", TicketState.Done, "Done"),
            (legacyClosed.Number, legacyClosed.TaskId, legacyClosed.Role, legacyClosed.Name, legacyClosed.State, legacyClosed.Outcome));
        Assert.Null(legacyClosed.CreatedByClient);
        Assert.Null(legacyClosed.CreatedInSessionId);
        JournalRow legacyJournal = Assert.Single(_database.ReadJournal());
        Assert.Null(legacyJournal.Client);
        Assert.Equal(TrackingHarness.SessionA, legacyJournal.SessionId);
        Assert.Equal(new EntityLastActivity(null, TrackingHarness.SessionA), store.ReadLastActivities().Tasks[1]);

        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        CommandResult<TaskRecord> newTask = runner.Execute(
            new GetOrCreateTask(TrackingHarness.SessionB, "Task after 0003", null, "antigravity"));
        Assert.True(newTask.IsExecuted, newTask.Rejection);
        Assert.Equal(("antigravity", TrackingHarness.SessionB, (string?)null, (string?)null),
            (newTask.Record.CreatedByClient, newTask.Record.CreatedInSessionId, newTask.Record.ClaimedByClient, newTask.Record.ClaimedInSessionId));

        CommandResult<TaskRecord> claimedTask = runner.Execute(
            new ChangeTaskState(TrackingHarness.SessionC, newTask.Record.Id, TaskState.InProgress, "claude-code"));
        Assert.True(claimedTask.IsExecuted, claimedTask.Rejection);
        Assert.Equal(("antigravity", TrackingHarness.SessionB, "claude-code", TrackingHarness.SessionC),
            (claimedTask.Record.CreatedByClient, claimedTask.Record.CreatedInSessionId, claimedTask.Record.ClaimedByClient, claimedTask.Record.ClaimedInSessionId));

        CommandResult<IssuedTicket> created = runner.Execute(
            new GetOrCreateTicket(TrackingHarness.SessionA, TicketRole.Tester, "after-0003", 1, "antigravity"));
        Assert.True(created.IsExecuted, created.Rejection);
        Assert.Equal("antigravity", created.Record.Ticket.CreatedByClient);
        Assert.Equal(TrackingHarness.SessionA, created.Record.Ticket.CreatedInSessionId);

        Assert.Equal(claimedTask.Record, store.FindTask(newTask.Record.Id));
        Assert.Equal(created.Record.Ticket, store.FindTicket(created.Record.Ticket.Number));
        LastActivities activities = store.ReadLastActivities();
        Assert.Equal(new EntityLastActivity("claude-code", TrackingHarness.SessionC), activities.Tasks[newTask.Record.Id]);
        Assert.Equal(new EntityLastActivity("antigravity", TrackingHarness.SessionA), activities.Tickets[created.Record.Ticket.Number]);

        IReadOnlyList<string> schemaBeforeReopen = _database.ReadSchema();
        SqliteTrackingStore.Open(_database.FilePath);
        Assert.Equal(schemaBeforeReopen, _database.ReadSchema());
    }

    [Fact]
    public void Open_DatabaseAt0002WithRealData_MigratesTo0003PreservingOldDataAndAcceptingNewWrites()
    {
        CreateDatabaseAt0002WithData();
        Assert.DoesNotContain("CreatedByClient", ReadColumnNames("Tasks"));
        Assert.DoesNotContain("Client", ReadColumnNames("Journal"));

        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);

        AssertDeployedAll(_database.ReadSchema());
        Assert.Contains("CreatedByClient", ReadColumnNames("Tasks"));
        Assert.Contains("CreatedInSessionId", ReadColumnNames("Tasks"));
        Assert.Contains("ClaimedByClient", ReadColumnNames("Tasks"));
        Assert.Contains("Client", ReadColumnNames("Journal"));
        Assert.Contains(_database.ReadSchema(), line => line.StartsWith("index Journal_Entity_Id:", StringComparison.Ordinal));

        TaskRecord oldTask = Assert.Single(store.ListTasks(TaskState.InProgress));
        Assert.Equal((1, "Legacy 0002 task", TrackingHarness.SessionA), (oldTask.Id, oldTask.Title, oldTask.ClaimedInSessionId));
        Assert.Null(oldTask.CreatedByClient);
        Assert.Null(oldTask.CreatedInSessionId);
        Assert.Null(oldTask.ClaimedByClient);

        TicketRecord oldTicket = Assert.Single(store.ListTickets(null, null));
        Assert.Equal(("claude-code", TrackingHarness.SessionA), (oldTicket.CreatedByClient, oldTicket.CreatedInSessionId));

        IReadOnlyList<JournalRow> oldJournal = _database.ReadJournal();
        Assert.Equal(2, oldJournal.Count);
        Assert.All(oldJournal, row =>
        {
            Assert.Null(row.Client);
            Assert.Equal(TrackingHarness.SessionA, row.SessionId);
        });

        LastActivities initialActivities = store.ReadLastActivities();
        Assert.Equal(new EntityLastActivity(null, TrackingHarness.SessionA), initialActivities.Tasks[1]);
        Assert.Equal(new EntityLastActivity(null, TrackingHarness.SessionA), initialActivities.Tickets[1]);

        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        TaskRecord createdTask = runner.Execute(new GetOrCreateTask(TrackingHarness.SessionB, "Fresh 0003 task", null, "antigravity")).Record!;
        TaskRecord claimedTask = runner.Execute(new ChangeTaskState(TrackingHarness.SessionC, createdTask.Id, TaskState.InProgress, "claude-code")).Record!;
        TicketRecord closedOldTicket = runner.Execute(new ChangeTicketState(TrackingHarness.SessionB, oldTicket.Number, TicketState.Done, "ok", "antigravity")).Record!;

        Assert.Equal(("antigravity", TrackingHarness.SessionB, "claude-code", TrackingHarness.SessionC),
            (claimedTask.CreatedByClient, claimedTask.CreatedInSessionId, claimedTask.ClaimedByClient, claimedTask.ClaimedInSessionId));
        Assert.Equal(("claude-code", TrackingHarness.SessionA), (closedOldTicket.CreatedByClient, closedOldTicket.CreatedInSessionId));
        LastActivities updatedActivities = store.ReadLastActivities();
        Assert.Equal(new EntityLastActivity("claude-code", TrackingHarness.SessionC), updatedActivities.Tasks[createdTask.Id]);
        Assert.Equal(new EntityLastActivity("antigravity", TrackingHarness.SessionB), updatedActivities.Tickets[oldTicket.Number]);
    }

    [Fact]
    public void OpenExisting_DeployedDatabase_ReadsWithoutModifyingDatabaseFile()
    {
        SqliteTrackingStore initial = SqliteTrackingStore.Open(_database.FilePath);
        CommandRunner runner = new(initial, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.True(runner.Execute(new GetOrCreateTicket(TrackingHarness.SessionA, TicketRole.Coder, "existing", null, "claude-code")).IsExecuted);
        byte[] before = File.ReadAllBytes(_database.FilePath);

        SqliteTrackingStore existing = SqliteTrackingStore.OpenExisting(_database.FilePath);
        TicketRecord? ticket = existing.FindTicket(1);

        Assert.NotNull(ticket);
        Assert.Equal("claude-code", ticket.CreatedByClient);
        Assert.Equal(before, File.ReadAllBytes(_database.FilePath));
    }

    [Fact]
    public void OpenExisting_DatabaseAt0001_ThrowsTooOldAndDoesNotModifyDatabaseOrSchemaVersions()
    {
        CreateDatabaseAt0001WithData();
        IReadOnlyList<string> schemaBefore = _database.ReadSchema();
        IReadOnlyList<string> columnsBefore = ReadColumnNames("Tickets");
        byte[] bytesBefore = File.ReadAllBytes(_database.FilePath);

        DatabaseSchemaTooOldException exception =
            Assert.Throws<DatabaseSchemaTooOldException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));

        Assert.Contains(SchemaScript0002, exception.Message, StringComparison.Ordinal);
        Assert.Contains(SchemaScript0003, exception.Message, StringComparison.Ordinal);
        Assert.Contains("MCP server", exception.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(schemaBefore, _database.ReadSchema());
        Assert.Equal(columnsBefore, ReadColumnNames("Tickets"));
        Assert.Equal(bytesBefore, File.ReadAllBytes(_database.FilePath));
    }

    [Fact]
    public void OpenExisting_DatabaseAt0002_ThrowsTooOldAndDoesNotModifyDatabaseOrSchemaVersions()
    {
        CreateDatabaseAt0002WithData();
        IReadOnlyList<string> schemaBefore = _database.ReadSchema();
        IReadOnlyList<string> taskColumnsBefore = ReadColumnNames("Tasks");
        IReadOnlyList<string> journalColumnsBefore = ReadColumnNames("Journal");
        byte[] bytesBefore = File.ReadAllBytes(_database.FilePath);

        DatabaseSchemaTooOldException exception =
            Assert.Throws<DatabaseSchemaTooOldException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));

        Assert.Contains(SchemaScript0003, exception.Message, StringComparison.Ordinal);
        Assert.DoesNotContain(SchemaScript0002, exception.Message, StringComparison.Ordinal);
        Assert.Contains("MCP server", exception.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(schemaBefore, _database.ReadSchema());
        Assert.Equal(taskColumnsBefore, ReadColumnNames("Tasks"));
        Assert.Equal(journalColumnsBefore, ReadColumnNames("Journal"));
        Assert.Equal(bytesBefore, File.ReadAllBytes(_database.FilePath));
    }

    [Fact]
    public void OpenExisting_DatabaseWithoutSchemaVersions_ThrowsTooOldAndDoesNotCreateTable()
    {
        using (SqliteConnection connection = new(new SqliteConnectionStringBuilder
        {
            DataSource = _database.FilePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            Pooling = false,
        }.ToString()))
        {
            connection.Open();
            using SqliteCommand command = connection.CreateCommand();
            command.CommandText = "CREATE TABLE Scratch (Id INTEGER PRIMARY KEY)";
            command.ExecuteNonQuery();
        }

        byte[] bytesBefore = File.ReadAllBytes(_database.FilePath);

        DatabaseSchemaTooOldException exception =
            Assert.Throws<DatabaseSchemaTooOldException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));

        Assert.Contains("SchemaVersions", exception.Message, StringComparison.Ordinal);
        Assert.Equal(bytesBefore, File.ReadAllBytes(_database.FilePath));
        using SqliteConnection verify = _database.Open();
        using SqliteCommand check = verify.CreateCommand();
        check.CommandText = "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'SchemaVersions'";
        Assert.Equal(0L, (long)check.ExecuteScalar()!);
    }

    [Fact]
    public void OpenExisting_DatabaseWithNewerScript_ThrowsTooNewAndChangesNothing()
    {
        const string NewerScript = "GrayFactory.Tracking.Sqlite.Scripts.0004_FromNewerServer.sql";
        SqliteTrackingStore.Open(_database.FilePath);
        using (SqliteConnection connection = _database.Open())
        using (SqliteCommand command = connection.CreateCommand())
        {
            command.CommandText = "INSERT INTO SchemaVersions (ScriptName, Applied) VALUES ($name, '2026-12-14 01:21:00')";
            command.Parameters.AddWithValue("$name", NewerScript);
            command.ExecuteNonQuery();
        }

        byte[] bytesBefore = File.ReadAllBytes(_database.FilePath);
        IReadOnlyList<string> schemaBefore = _database.ReadSchema();

        DatabaseSchemaTooNewException exception =
            Assert.Throws<DatabaseSchemaTooNewException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));

        Assert.Contains(NewerScript, exception.Message, StringComparison.Ordinal);
        Assert.Equal(schemaBefore, _database.ReadSchema());
        Assert.Equal(bytesBefore, File.ReadAllBytes(_database.FilePath));
    }

    [Fact]
    public void OpenExisting_MissingDatabaseFile_ThrowsFileNotFoundAndCreatesNothing()
    {
        Assert.False(File.Exists(_database.FilePath));

        Assert.Throws<FileNotFoundException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));

        Assert.False(File.Exists(_database.FilePath));
    }

    private void CreateDatabaseAt0001WithData()
    {
        string connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = _database.FilePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            ForeignKeys = true,
            Pooling = false,
        }.ToString();
        var upgrade = DeployChanges.To
            .SqliteDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(typeof(SqliteTrackingStore).Assembly, name => name == SchemaScript0001)
            .LogToNowhere()
            .Build()
            .PerformUpgrade();
        Assert.True(upgrade.Successful, upgrade.Error?.ToString());

        using SqliteConnection connection = _database.Open();
        using SqliteCommand seed = connection.CreateCommand();
        seed.CommandText = """
            INSERT INTO Tasks (ExternalId, Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt)
            VALUES ('GF-1', 'Legacy task', $session, 'IN_PROGRESS', '2026-12-13T17:52:00.0000000Z', '2026-12-13T17:52:00.0000000Z');

            INSERT INTO Tickets (Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt)
            VALUES
                (1, 1, 'CODER', 'legacy-open', 'IN_PROGRESS', NULL, 'MAIL/CODER/IN/T0001_20261213-2052_CODER_legacy-open.md', '2026-12-13T17:52:00.0000000Z', '2026-12-13T17:52:00.0000000Z'),
                (2, NULL, 'ANALYST', 'legacy-done', 'DONE', 'Done', 'MAIL/ANALYST/IN/T0002_20261213-2052_ANALYST_legacy-done.md', '2026-12-13T17:52:00.0000000Z', '2026-12-13T17:53:00.0000000Z');

            INSERT INTO Journal (At, SessionId, Event, Entity, EntityKey, StateBefore, StateAfter, Outcome, TicketPath)
            VALUES ('2026-12-13T17:52:00.0000000Z', $session, 'CREATED', 'TASK', 1, NULL, 'NEW', NULL, NULL);
            """;
        seed.Parameters.AddWithValue("$session", TrackingHarness.SessionA);
        seed.ExecuteNonQuery();
    }

    private void CreateDatabaseAt0002WithData()
    {
        string connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = _database.FilePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            ForeignKeys = true,
            Pooling = false,
        }.ToString();
        var upgrade = DeployChanges.To
            .SqliteDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(
                typeof(SqliteTrackingStore).Assembly,
                name => name is SchemaScript0001 or SchemaScript0002)
            .LogToNowhere()
            .Build()
            .PerformUpgrade();
        Assert.True(upgrade.Successful, upgrade.Error?.ToString());

        using SqliteConnection connection = _database.Open();
        using SqliteCommand seed = connection.CreateCommand();
        seed.CommandText = """
            INSERT INTO Tasks (ExternalId, Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt)
            VALUES ('GF-2', 'Legacy 0002 task', $session, 'IN_PROGRESS', '2026-12-13T17:52:00.0000000Z', '2026-12-13T17:52:00.0000000Z');

            INSERT INTO Tickets (Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId)
            VALUES (1, 1, 'CODER', 'open-0002', 'IN_PROGRESS', NULL, 'MAIL/CODER/IN/T0001_20261213-2052_CODER_open-0002.md',
                    '2026-12-13T17:52:00.0000000Z', '2026-12-13T17:52:00.0000000Z', 'claude-code', $session);

            INSERT INTO Journal (At, SessionId, Event, Entity, EntityKey, StateBefore, StateAfter, Outcome, TicketPath)
            VALUES
                ('2026-12-13T17:52:00.0000000Z', $session, 'STATE_CHANGED', 'TASK', 1, 'NEW', 'IN_PROGRESS', NULL, NULL),
                ('2026-12-13T17:52:00.0000000Z', $session, 'PUBLISHED', 'TICKET', 1, 'NEW', 'IN_PROGRESS', NULL, 'MAIL/CODER/IN/T0001_20261213-2052_CODER_open-0002.md');
            """;
        seed.Parameters.AddWithValue("$session", TrackingHarness.SessionA);
        seed.ExecuteNonQuery();
    }

    private IReadOnlyList<string> ReadColumnNames(string tableName)
    {
        using SqliteConnection connection = _database.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = "SELECT name FROM pragma_table_info($tableName)";
        command.Parameters.AddWithValue("$tableName", tableName);
        using SqliteDataReader reader = command.ExecuteReader();
        List<string> columns = [];
        while (reader.Read())
        {
            columns.Add(reader.GetString(0));
        }

        return columns;
    }

    private static void AssertDeployedAll(IReadOnlyList<string> schema)
    {
        string[] applied = [.. schema.Where(line => line.StartsWith("applied ", StringComparison.Ordinal))];
        Assert.Equal(3, applied.Length);
        Assert.StartsWith($"applied {SchemaScript0001} at ", applied[0], StringComparison.Ordinal);
        Assert.StartsWith($"applied {SchemaScript0002} at ", applied[1], StringComparison.Ordinal);
        Assert.StartsWith($"applied {SchemaScript0003} at ", applied[2], StringComparison.Ordinal);
    }
}
