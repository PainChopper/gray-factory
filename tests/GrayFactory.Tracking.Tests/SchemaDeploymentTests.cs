using Dapper;
using DbUp;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

namespace GrayFactory.Tracking.Tests;

public sealed class SchemaDeploymentTests : IDisposable
{
    private const string SchemaScript0001 = "GrayFactory.Tracking.Sqlite.Scripts.0001_CreateSchema.sql";
    private const string SchemaScript0002 = "GrayFactory.Tracking.Sqlite.Scripts.0002_AddTicketCreatorSession.sql";
    private const string SchemaScript0003 = "GrayFactory.Tracking.Sqlite.Scripts.0003_AddTaskAndJournalClient.sql";
    private const string SchemaScript0004 = "GrayFactory.Tracking.Sqlite.Scripts.0004_RequireTicketTask.sql";
    private const string SchemaScript0005 = "GrayFactory.Tracking.Sqlite.Scripts.0005_AddTaskDescriptionAndLinks.sql";
    private const string SchemaScript0006 = "GrayFactory.Tracking.Sqlite.Scripts.0006_AddReturnsAndFullJournal.sql";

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

    /// <summary>
    /// A newer version may upgrade the database while this store is open: from then on the store reads but writes
    /// nothing, and the change does not even run.
    /// </summary>
    [Fact]
    public void Write_DatabaseUpgradedAfterTheStoreWasOpened_IsRefusedAndReadsGoOn()
    {
        const string NewerScript = "GrayFactory.Tracking.Sqlite.Scripts.9999_FromNewerServer.sql";
        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);
        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        TaskRecord task = runner.Execute(new GetOrCreateTask(null, "Before the upgrade")).Record!;
        IReadOnlyList<JournalRow> journal = _database.ReadJournal();
        ExecuteSql($"INSERT INTO SchemaVersions (ScriptName, Applied) VALUES ('{NewerScript}', '2026-12-14 01:21:00')");

        DatabaseSchemaTooNewException refusal =
            Assert.Throws<DatabaseSchemaTooNewException>(() => runner.Execute(new RenameTask(null, task.Id, "After")));

        Assert.Contains($"'{_database.FilePath}'", refusal.Message, StringComparison.Ordinal);
        Assert.Contains(NewerScript, refusal.Message, StringComparison.Ordinal);
        Assert.Contains("restart the session", refusal.Message, StringComparison.Ordinal);
        Assert.Equal([task], store.ListOpenTasks());
        Assert.Equal(journal, _database.ReadJournal());
    }

    [Fact]
    public void Open_MissingDirectory_ThrowsAndCreatesNothing()
    {
        string missingDirectory = Path.Combine(_database.DirectoryPath, "missing");

        Assert.Throws<DirectoryNotFoundException>(() => SqliteTrackingStore.Open(Path.Combine(missingDirectory, "state.db")));

        Assert.False(Directory.Exists(missingDirectory));
    }

    [Fact]
    public void Open_DatabaseAt0001WithRealData_MigratesToCurrentPreservingOldRowsAndAcceptingNewWrites()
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
        Assert.Equal("Тикеты до миграции", Assert.Single(store.ListTasks(TaskState.Done)).Title);
        Assert.Equal((2, 2, TicketRole.Analyst, "legacy-done", TicketState.Done, "Done"),
            (legacyClosed.Number, legacyClosed.TaskId, legacyClosed.Role, legacyClosed.Name, legacyClosed.State, legacyClosed.Outcome));
        Assert.Null(legacyClosed.CreatedByClient);
        Assert.Null(legacyClosed.CreatedInSessionId);
        IReadOnlyList<JournalRow> journal = _database.ReadJournal();
        Assert.Equal(2, journal.Count);
        JournalRow legacyJournal = journal[0];
        Assert.Null(legacyJournal.Client);
        Assert.Equal(TrackingHarness.SessionA, legacyJournal.SessionId);
        Assert.Equal(new EntityLastActivity(null, TrackingHarness.SessionA), store.ReadSnapshot().Activities.Tasks[1]);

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
        LastActivities activities = store.ReadSnapshot().Activities;
        Assert.Equal(new EntityLastActivity("claude-code", TrackingHarness.SessionC), activities.Tasks[newTask.Record.Id]);
        Assert.Equal(new EntityLastActivity("antigravity", TrackingHarness.SessionA), activities.Tickets[created.Record.Ticket.Number]);

        IReadOnlyList<string> schemaBeforeReopen = _database.ReadSchema();
        SqliteTrackingStore.Open(_database.FilePath);
        Assert.Equal(schemaBeforeReopen, _database.ReadSchema());
    }

    [Fact]
    public void Open_DatabaseAt0002WithRealData_MigratesToCurrentPreservingOldDataAndAcceptingNewWrites()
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

        LastActivities initialActivities = store.ReadSnapshot().Activities;
        Assert.Equal(new EntityLastActivity(null, TrackingHarness.SessionA), initialActivities.Tasks[1]);
        Assert.Equal(new EntityLastActivity(null, TrackingHarness.SessionA), initialActivities.Tickets[1]);

        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        TaskRecord createdTask = runner.Execute(new GetOrCreateTask(TrackingHarness.SessionB, "Fresh 0003 task", null, "antigravity")).Record!;
        TaskRecord claimedTask = runner.Execute(new ChangeTaskState(TrackingHarness.SessionC, createdTask.Id, TaskState.InProgress, "claude-code")).Record!;
        TicketRecord closedOldTicket = runner.Execute(new ChangeTicketState(TrackingHarness.SessionB, oldTicket.Number, TicketState.Done, "ok", "antigravity")).Record!;

        Assert.Equal(("antigravity", TrackingHarness.SessionB, "claude-code", TrackingHarness.SessionC),
            (claimedTask.CreatedByClient, claimedTask.CreatedInSessionId, claimedTask.ClaimedByClient, claimedTask.ClaimedInSessionId));
        Assert.Equal(("claude-code", TrackingHarness.SessionA), (closedOldTicket.CreatedByClient, closedOldTicket.CreatedInSessionId));
        LastActivities updatedActivities = store.ReadSnapshot().Activities;
        Assert.Equal(new EntityLastActivity("claude-code", TrackingHarness.SessionC), updatedActivities.Tasks[createdTask.Id]);
        Assert.Equal(new EntityLastActivity("antigravity", TrackingHarness.SessionB), updatedActivities.Tickets[oldTicket.Number]);
    }

    [Fact]
    public void OpenExisting_DeployedDatabase_ReadsWithoutModifyingDatabaseFile()
    {
        SqliteTrackingStore initial = SqliteTrackingStore.Open(_database.FilePath);
        CommandRunner runner = new(initial, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.True(runner.Execute(new GetOrCreateTicket(TrackingHarness.SessionA, TicketRole.Coder, "existing", _database.InsertTask(TaskState.New, null), "claude-code")).IsExecuted);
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

    [Fact]
    public void Open_Empty0003_OnlyServerUpgradesAndNoTaskIsCreated()
    {
        CreateDatabaseAt0003();
        byte[] before = File.ReadAllBytes(_database.FilePath);
        var error = Assert.Throws<DatabaseSchemaTooOldException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));
        Assert.Contains(SchemaScript0004, error.Message, StringComparison.Ordinal);
        Assert.Equal(before, File.ReadAllBytes(_database.FilePath));

        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);
        AssertDeployedAll(_database.ReadSchema());
        Assert.All(Enum.GetValues<TaskState>(), state => Assert.Empty(store.ListTasks(state)));
        Assert.Empty(_database.ReadJournal());
    }

    [Fact]
    public void Open_Mixed0003_PreservesTicketsHistoryAndSequenceAndGroupsOnlyUnassignedTickets()
    {
        CreateDatabaseAt0003();
        using (SqliteConnection connection = _database.Open())
        using (SqliteCommand seed = connection.CreateCommand())
        {
            seed.CommandText = """
                INSERT INTO Tasks (Title, State, CreatedAt, UpdatedAt)
                VALUES ('Тикеты до миграции', 'NEW', $at, $at), ('Тикеты до миграции (2)', 'DONE', $at, $at);
                INSERT INTO Tickets (Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId)
                VALUES (1, 1, 'CODER', 'shared', 'NEW', NULL, NULL, $at, $at, 'codex', $session),
                       (4, NULL, 'TESTER', 'old', 'REJECTED', 'reason', 'test.md', $at, $later, 'claude-code', $session),
                       (8, NULL, 'CODER', 'shared', 'IN_PROGRESS', NULL, 'work.md', $later, $later, NULL, NULL),
                       (12, NULL, 'CODER', 'deleted', 'NEW', NULL, NULL, $at, $at, NULL, NULL);
                DELETE FROM Tickets WHERE Number = 12;
                INSERT INTO Journal (At, Client, SessionId, Event, Entity, EntityKey, StateBefore, StateAfter, Outcome, TicketPath)
                VALUES ($later, 'claude-code', $session, 'STATE_CHANGED', 'TICKET', 4, 'IN_PROGRESS', 'REJECTED', 'reason', 'test.md');
                """;
            seed.Parameters.AddWithValue("$at", TrackingHarness.Start.UtcDateTime.ToString("O"));
            seed.Parameters.AddWithValue("$later", TrackingHarness.Start.AddHours(1).UtcDateTime.ToString("O"));
            seed.Parameters.AddWithValue("$session", TrackingHarness.SessionA);
            seed.ExecuteNonQuery();
        }

        JournalRow original = Assert.Single(_database.ReadJournal());
        SqliteTrackingStore.Open(_database.FilePath);
        SqliteTrackingStore.Open(_database.FilePath);
        SqliteTrackingStore store = SqliteTrackingStore.OpenExisting(_database.FilePath);

        AssertDeployedAll(_database.ReadSchema());
        TaskRecord group = Assert.Single(store.ListTasks(TaskState.InProgress));
        DateTimeOffset at = TrackingHarness.Start;
        DateTimeOffset later = at.AddHours(1);
        Assert.Equal(new TaskRecord(3, null, "Тикеты до миграции (3)", null, TaskState.InProgress, at, group.UpdatedAt, null, null, null), group);
        Assert.Equal(new TicketRecord(1, 1, TicketRole.Coder, "shared", TicketState.New, null, null, at, at, "codex", TrackingHarness.SessionA), store.FindTicket(1));
        Assert.Equal(new TicketRecord(4, 3, TicketRole.Tester, "old", TicketState.Rejected, "reason", "test.md", at, later, "claude-code", TrackingHarness.SessionA), store.FindTicket(4));
        Assert.Equal(new TicketRecord(8, 3, TicketRole.Coder, "shared", TicketState.InProgress, null, "work.md", later, later), store.FindTicket(8));
        Assert.Equal([original, new JournalRow(2, group.UpdatedAt.UtcDateTime.ToString("O"), null, null, "CREATED", "TASK", 3, null, "IN_PROGRESS", null, null)],
            _database.ReadJournal());
        CommandRunner runner = new(store, new ManualTimeProvider(at, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.Equal(13, runner.Execute(new GetOrCreateTicket(null, TicketRole.Tester, "next", 2)).Record!.Ticket.Number);
    }

    [Fact]
    public void Open_0003WithoutUnassignedTickets_CreatesNoTaskAndKeepsNumbersAndJournal()
    {
        CreateDatabaseAt0003();
        ExecuteSql("""
            INSERT INTO Tasks (Title, State, CreatedAt, UpdatedAt) VALUES ('Work', 'IN_PROGRESS', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z');
            INSERT INTO Tickets (Number, TaskId, Role, Name, State, TicketPath, CreatedAt, UpdatedAt)
            VALUES (5, 1, 'CODER', 'one', 'IN_PROGRESS', 'one.md', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z'),
                   (9, 1, 'CODER', 'gone', 'NEW', NULL, '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z');
            DELETE FROM Tickets WHERE Number = 9;
            INSERT INTO Journal (At, Event, Entity, EntityKey, StateAfter) VALUES ('2026-12-13T00:00:00.0000000Z', 'CREATED', 'TASK', 1, 'IN_PROGRESS');
            """);
        IReadOnlyList<JournalRow> journalBefore = _database.ReadJournal();

        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);

        Assert.Equal("Work", Assert.Single(store.ListTasks(TaskState.InProgress)).Title);
        Assert.Equal(journalBefore, _database.ReadJournal());
        Assert.Equal(1, Assert.Single(store.ListTickets(null, TicketState.InProgress)).TaskId);
        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.Equal(10, runner.Execute(new GetOrCreateTicket(null, TicketRole.Coder, "next", 1)).Record!.Ticket.Number);
    }

    [Fact]
    public void Open_0003WhereEveryTicketWasDeleted_KeepsTheNextNumber()
    {
        CreateDatabaseAt0003();
        ExecuteSql("""
            INSERT INTO Tickets (Number, Role, Name, State, CreatedAt, UpdatedAt)
            VALUES (41, 'CODER', 'gone', 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z');
            DELETE FROM Tickets;
            INSERT INTO Tasks (Title, State, CreatedAt, UpdatedAt) VALUES ('Work', 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z');
            """);

        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);

        Assert.Single(store.ListTasks(TaskState.New));
        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.Equal(42, runner.Execute(new GetOrCreateTicket(null, TicketRole.Coder, "next", 1)).Record!.Ticket.Number);
    }

    [Fact]
    public void Open_Mixed0003_LeavesARequiredCheckedTaskReferenceWithIntactForeignKeys()
    {
        CreateDatabaseAt0003();
        ExecuteSql("""
            INSERT INTO Tickets (Number, Role, Name, State, TicketPath, CreatedAt, UpdatedAt)
            VALUES (3, 'CODER', 'orphan', 'IN_PROGRESS', 'o.md', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z');
            """);

        SqliteTrackingStore.Open(_database.FilePath);

        using SqliteConnection connection = _database.Open();
        Assert.Equal(1L, connection.ExecuteScalar<long>("SELECT \"notnull\" FROM pragma_table_info('Tickets') WHERE name = 'TaskId'"));
        Assert.Equal("Tasks", connection.ExecuteScalar<string>("SELECT \"table\" FROM pragma_foreign_key_list('Tickets') WHERE \"from\" = 'TaskId'"));
        Assert.Equal(0L, connection.ExecuteScalar<long>("SELECT count(*) FROM pragma_foreign_key_check"));
        Assert.Equal(1L, connection.ExecuteScalar<long>("SELECT \"unique\" FROM pragma_index_list('Tickets') WHERE name = 'Tickets_TaskIdName'"));
        Assert.Equal(0L, connection.ExecuteScalar<long>("SELECT count(*) FROM pragma_index_list('Tickets') WHERE name = 'Tickets_NameWithoutTask'"));
        Assert.Equal(0L, connection.ExecuteScalar<long>("SELECT count(*) FROM Tickets WHERE TaskId IS NULL"));
        using SqliteCommand insert = connection.CreateCommand();
        insert.CommandText = "INSERT INTO Tickets (Role, Name, State, CreatedAt, UpdatedAt) VALUES ('CODER', 'x', 'NEW', 'a', 'a')";
        Assert.Throws<SqliteException>(() => insert.ExecuteNonQuery());
        insert.CommandText = "INSERT INTO Tickets (TaskId, Role, Name, State, CreatedAt, UpdatedAt) VALUES (999, 'CODER', 'x', 'NEW', 'a', 'a')";
        Assert.Throws<SqliteException>(() => insert.ExecuteNonQuery());
    }

    [Fact]
    public void Open_Failure0004On0003_RollsBackSchemaTicketsTasksAndJournalAndExplainsTheCause()
    {
        CreateDatabaseAt0003();
        using (SqliteConnection connection = _database.Open())
        {
            // A ticket of a task that does not exist can only be written with the checks off; the copy into the new table refuses it.
            connection.Execute("PRAGMA foreign_keys = OFF");
            connection.Execute("""
                INSERT INTO Tickets (Number, TaskId, Role, Name, State, CreatedAt, UpdatedAt)
                VALUES (1, NULL, 'CODER', 'orphan', 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z'),
                       (2, 999, 'CODER', 'dangling', 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
                """);
        }

        IReadOnlyList<string> schemaBefore = _database.ReadSchema();
        (long Number, long? TaskId)[] ticketsBefore = ReadTicketTasks();

        InvalidOperationException error = Assert.Throws<InvalidOperationException>(() => SqliteTrackingStore.Open(_database.FilePath));

        Assert.Contains(SchemaScript0004, error.Message, StringComparison.Ordinal);
        Assert.Contains("FOREIGN KEY constraint failed", error.Message, StringComparison.Ordinal);
        Assert.Equal(schemaBefore, _database.ReadSchema());
        Assert.Equal(ticketsBefore, ReadTicketTasks());
        Assert.Equal(0, ReadTaskCount());
        Assert.Empty(_database.ReadJournal());
    }

    [Fact]
    public async Task Open_ManyStoresAtOnceOn0003WithAnUnassignedTicket_CreateOneMigrationTaskAndOneJournalLine()
    {
        CreateDatabaseAt0003();
        ExecuteSql("""
            INSERT INTO Tickets (Number, Role, Name, State, TicketPath, CreatedAt, UpdatedAt)
            VALUES (1, 'CODER', 'orphan', 'IN_PROGRESS', 'o.md', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z')
            """);

        SqliteTrackingStore[] stores = await Concurrently.RunAsync(8, _ => SqliteTrackingStore.Open(_database.FilePath));

        AssertDeployedAll(_database.ReadSchema());
        TaskRecord task = Assert.Single(stores[0].ListTasks(TaskState.InProgress));
        Assert.Equal("Тикеты до миграции", task.Title);
        Assert.Equal(1, ReadTaskCount());
        Assert.Equal([(1L, (long?)task.Id)], ReadTicketTasks());
        JournalRow line = Assert.Single(_database.ReadJournal());
        Assert.Equal(("CREATED", "TASK", (long)task.Id), (line.Event, line.Entity, line.EntityKey));
    }

    /// <summary>Migration 0005 only adds: every column and row that was there stays, no task gets a description and there are no links.</summary>
    [Fact]
    public void Open_DatabaseAt0004WithRealData_KeepsEveryOldValueAndAddsEmptyDescriptionsAndNoLinks()
    {
        CreateDatabaseAt(SchemaScript0001, SchemaScript0002, SchemaScript0003, SchemaScript0004);
        ExecuteSql($"""
            INSERT INTO Tasks (ExternalId, Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId, ClaimedByClient)
            VALUES ('GF-1', 'Первая', '{TrackingHarness.SessionA}', 'IN_PROGRESS', '2026-12-13T00:00:00.0000000Z', '2026-12-13T01:00:00.0000000Z', 'codex', '{TrackingHarness.SessionB}', 'claude-code'),
                   (NULL, 'Closed', NULL, 'CANCELLED', '2026-12-13T00:00:00.0000000Z', '2026-12-13T02:00:00.0000000Z', NULL, NULL, NULL),
                   (NULL, 'Deleted', NULL, 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z', NULL, NULL, NULL);
            DELETE FROM Tasks WHERE Title = 'Deleted';
            INSERT INTO Tickets (Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId)
            VALUES (7, 1, 'CODER', 'done', 'DONE', 'ok', 'done.md', '2026-12-13T00:00:00.0000000Z', '2026-12-13T01:00:00.0000000Z', 'codex', '{TrackingHarness.SessionB}');
            INSERT INTO Journal (At, SessionId, Client, Event, Entity, EntityKey, StateBefore, StateAfter)
            VALUES ('2026-12-13T01:00:00.0000000Z', '{TrackingHarness.SessionA}', 'claude-code', 'STATE_CHANGED', 'TASK', 1, 'NEW', 'IN_PROGRESS');
            """);
        string[] tables = ["Tasks", "Tickets", "Journal"];
        string[] columns = [.. tables.Select(table => string.Join(", ", ReadColumnNames(table)))];
        string[][] before = [.. tables.Zip(columns, ReadRows)];
        byte[] bytesBefore = File.ReadAllBytes(_database.FilePath);
        DatabaseSchemaTooOldException refusal =
            Assert.Throws<DatabaseSchemaTooOldException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));
        Assert.Contains(SchemaScript0005, refusal.Message, StringComparison.Ordinal);
        Assert.Equal(bytesBefore, File.ReadAllBytes(_database.FilePath));

        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);

        AssertDeployedAll(_database.ReadSchema());
        Assert.All(before, rows => Assert.NotEmpty(rows));
        Assert.Equal(before, tables.Zip(columns, ReadRows));
        TrackingSnapshot snapshot = store.ReadSnapshot();
        Assert.Equal([null, null], snapshot.Tasks.Select(task => task.Description));
        Assert.Empty(snapshot.TaskLinks);
        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.Equal(4, runner.Execute(new GetOrCreateTask(null, "Next", Description: "Text")).Record!.Id);
        Assert.True(runner.Execute(new LinkTasks(null, 1, TaskLinkKind.Blocks, 4)).IsExecuted);
    }

    /// <summary>
    /// Migration 0006 builds the journal anew: every line, every other table and all counters stay, also the counter of a
    /// journal whose last line is gone, and the journal then takes the new events.
    /// </summary>
    [Fact]
    public void Open_DatabaseAt0005WithRealData_KeepsEveryRowAndCounterAndTheJournalTakesTheNewEvents()
    {
        CreateDatabaseAt0005WithData();
        string[] tables = ["Tasks", "Tickets", "TaskLinks", "Journal"];
        string[] columns = [.. tables.Select(table => string.Join(", ", ReadColumnNames(table)))];
        string[][] before = [.. tables.Zip(columns, ReadRows)];
        string[] countersBefore = ReadCounters();
        DatabaseSchemaTooOldException refusal =
            Assert.Throws<DatabaseSchemaTooOldException>(() => SqliteTrackingStore.OpenExisting(_database.FilePath));
        Assert.Contains(SchemaScript0006, refusal.Message, StringComparison.Ordinal);

        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);

        AssertDeployedAll(_database.ReadSchema());
        Assert.All(before, rows => Assert.NotEmpty(rows));
        Assert.Equal(before, tables.Zip(columns, ReadRows));
        Assert.Equal(["name=Journal | seq=9", "name=Tasks | seq=8", "name=Tickets | seq=7"], countersBefore);
        Assert.Equal(countersBefore, ReadCounters());
        Assert.All(_database.ReadJournal(), line => Assert.Null(line.Detail));
        Assert.Contains(_database.ReadSchema(), line => line.StartsWith("index Journal_Entity_Id:", StringComparison.Ordinal));
        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.True(runner.Execute(new ReturnTask(null, 1, "Remark")).IsExecuted);
        Assert.Equal((10L, "RETURNED", "Remark"), _database.ReadJournal().Select(line => (line.Id, line.Event, line.Detail)).Last());
    }

    /// <summary>
    /// If script 0006 runs again, for example after its row in <c>SchemaVersions</c> was removed, it fails and rolls back
    /// instead of copying the journal without its details.
    /// </summary>
    [Fact]
    public void Open_Script0006RunsAgain_FailsAndKeepsTheJournalWithItsDetails()
    {
        CreateDatabaseAt0005WithData();
        SqliteTrackingStore store = SqliteTrackingStore.Open(_database.FilePath);
        CommandRunner runner = new(store, new ManualTimeProvider(TrackingHarness.Start, TimeZoneInfo.Utc), _database.DirectoryPath);
        Assert.True(runner.Execute(new RenameTask(null, 1, "Renamed")).IsExecuted);
        ExecuteSql($"DELETE FROM SchemaVersions WHERE ScriptName = '{SchemaScript0006}'");
        IReadOnlyList<string> schema = _database.ReadSchema();
        IReadOnlyList<JournalRow> journal = _database.ReadJournal();

        InvalidOperationException error = Assert.Throws<InvalidOperationException>(() => SqliteTrackingStore.Open(_database.FilePath));

        Assert.Contains(SchemaScript0006, error.Message, StringComparison.Ordinal);
        Assert.Equal(schema, _database.ReadSchema());
        Assert.Equal(journal, _database.ReadJournal());
    }

    /// <summary>Reads the given columns of every row as text, one string per row.</summary>
    private string[] ReadRows(string table, string columns)
    {
        using SqliteConnection connection = _database.Open();
        return [.. connection.Query($"SELECT {columns} FROM {table} ORDER BY 1")
            .Select(row => string.Join(" | ", ((IDictionary<string, object?>)row).Select(cell => $"{cell.Key}={cell.Value ?? "NULL"}")))];
    }

    /// <summary>Reads the last issued number of every table but the one of the applied scripts, which grows with every migration.</summary>
    private string[] ReadCounters() => ReadRows("sqlite_sequence WHERE name <> 'SchemaVersions'", "name, seq");

    private long ReadTaskCount()
    {
        using SqliteConnection connection = _database.Open();
        return connection.ExecuteScalar<long>("SELECT count(*) FROM Tasks");
    }

    private (long Number, long? TaskId)[] ReadTicketTasks()
    {
        using SqliteConnection connection = _database.Open();
        return [.. connection.Query<(long, long?)>("SELECT Number, TaskId FROM Tickets ORDER BY Number")];
    }

    private void ExecuteSql(string sql)
    {
        using SqliteConnection connection = _database.Open();
        connection.Execute(sql);
    }

    private void CreateDatabaseAt0003() => CreateDatabaseAt(SchemaScript0001, SchemaScript0002, SchemaScript0003);

    /// <summary>
    /// Fills every table and every column of the journal. Task 1 is in review. The last journal line, number 9, is
    /// deleted, so the next one is number 10.
    /// </summary>
    private void CreateDatabaseAt0005WithData()
    {
        CreateDatabaseAt(SchemaScript0001, SchemaScript0002, SchemaScript0003, SchemaScript0004, SchemaScript0005);
        ExecuteSql($"""
            INSERT INTO Tasks (Id, ExternalId, Title, ClaimedInSessionId, State, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId, ClaimedByClient, Description)
            VALUES (1, 'GF-1', 'Первая', '{TrackingHarness.SessionA}', 'IN_REVIEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T03:00:00.0000000Z', 'codex', '{TrackingHarness.SessionB}', 'claude-code', 'Зачем' || char(10) || 'Готово'),
                   (5, NULL, 'Closed', NULL, 'CANCELLED', '2026-12-13T00:00:00.0000000Z', '2026-12-13T02:00:00.0000000Z', NULL, NULL, NULL, NULL),
                   (8, NULL, 'Deleted', NULL, 'NEW', '2026-12-13T00:00:00.0000000Z', '2026-12-13T00:00:00.0000000Z', NULL, NULL, NULL, NULL);
            DELETE FROM Tasks WHERE Id = 8;
            INSERT INTO Tickets (Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId)
            VALUES (7, 1, 'CODER', 'done', 'DONE', 'ok', 'done.md', '2026-12-13T00:00:00.0000000Z', '2026-12-13T01:00:00.0000000Z', 'codex', '{TrackingHarness.SessionB}');
            INSERT INTO TaskLinks (Kind, FromTaskId, ToTaskId) VALUES ('BLOCKS', 5, 1);
            INSERT INTO Journal (Id, At, SessionId, Client, Event, Entity, EntityKey, StateBefore, StateAfter, Outcome, TicketPath)
            VALUES (1, '2026-12-13T00:00:00.0000000Z', NULL, NULL, 'CREATED', 'TASK', 1, NULL, 'NEW', NULL, NULL),
                   (3, '2026-12-13T00:30:00.0000000Z', '{TrackingHarness.SessionA}', 'claude-code', 'PUBLISHED', 'TICKET', 7, 'NEW', 'IN_PROGRESS', NULL, 'done.md'),
                   (4, '2026-12-13T01:00:00.0000000Z', '{TrackingHarness.SessionA}', NULL, 'STATE_CHANGED', 'TICKET', 7, 'IN_PROGRESS', 'DONE', 'ok', 'done.md'),
                   (6, '2026-12-13T03:00:00.0000000Z', '{TrackingHarness.SessionB}', 'codex', 'STATE_CHANGED', 'TASK', 1, 'IN_PROGRESS', 'IN_REVIEW', NULL, NULL),
                   (9, '2026-12-13T04:00:00.0000000Z', NULL, NULL, 'CREATED', 'TASK', 8, NULL, 'NEW', NULL, NULL);
            DELETE FROM Journal WHERE Id = 9;
            """);
    }

    private void CreateDatabaseAt(params string[] scripts)
    {
        var upgrade = DeployChanges.To
            .SqliteDatabase(new SqliteConnectionStringBuilder { DataSource = _database.FilePath, Pooling = false }.ToString())
            .WithScriptsEmbeddedInAssembly(typeof(SqliteTrackingStore).Assembly,
                scripts.Contains)
            .LogToNowhere()
            .Build()
            .PerformUpgrade();
        Assert.True(upgrade.Successful, upgrade.Error?.ToString());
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
        Assert.Equal(6, applied.Length);
        Assert.StartsWith($"applied {SchemaScript0001} at ", applied[0], StringComparison.Ordinal);
        Assert.StartsWith($"applied {SchemaScript0002} at ", applied[1], StringComparison.Ordinal);
        Assert.StartsWith($"applied {SchemaScript0003} at ", applied[2], StringComparison.Ordinal);
        Assert.StartsWith($"applied {SchemaScript0004} at ", applied[3], StringComparison.Ordinal);
        Assert.StartsWith($"applied {SchemaScript0005} at ", applied[4], StringComparison.Ordinal);
        Assert.StartsWith($"applied {SchemaScript0006} at ", applied[5], StringComparison.Ordinal);
    }
}
