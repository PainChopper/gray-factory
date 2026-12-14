namespace GrayFactory.Tracking.Tests;

public sealed class TicketCommandTests : IAsyncLifetime
{
    private readonly TrackingHarness _harness = new();

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _harness.DisposeAsync();

    [Fact]
    public async Task CreateTicket_WithAndWithoutTask_IssuesConsecutiveNumbersAndProjectPaths()
    {
        TaskRecord task = await _harness.CreateClaimedTaskAsync("lead-a");

        CommandResult<TicketRecord> first = await _harness.Queue.SubmitAsync(
            new CreateTicket("lead-a", TicketRole.Coder, "Ядро: модель задач", "core", task.Id));
        _harness.Clock.Advance(TimeSpan.FromMinutes(70));
        CommandResult<TicketRecord> second = await _harness.Queue.SubmitAsync(
            new CreateTicket("lead-a", TicketRole.Analyst, "Storage", "storage"));

        DateTimeOffset later = TrackingHarness.Start.AddMinutes(70);
        TicketRecord expectedFirst = new(
            1, task.Id, TicketRole.Coder, "Ядро: модель задач", TicketState.New, null,
            "MAIL/CODER/IN/T0001_20261213-2052_CODER_core.md", 1, TrackingHarness.Start, TrackingHarness.Start);
        TicketRecord expectedSecond = new(
            2, null, TicketRole.Analyst, "Storage", TicketState.New, null,
            "MAIL/ANALYST/IN/T0002_20261213-2202_ANALYST_storage.md", 1, later, later);
        Assert.Equal(expectedFirst, first.Record);
        Assert.Equal(expectedSecond, second.Record);
        Assert.Equal(expectedFirst, _harness.Store.FindTicket(1));
        Assert.Equal(expectedSecond, _harness.Store.FindTicket(2));
    }

    [Fact]
    public async Task CreateTicket_AfterLastTicketWasDeleted_DoesNotReuseItsNumber()
    {
        await CreateTicketAsync();
        int deleted = (await CreateTicketAsync()).Number;
        _harness.Database.DeleteTicket(deleted);

        TicketRecord next = await CreateTicketAsync();

        Assert.Equal(deleted + 1, next.Number);
    }

    [Fact]
    public async Task CreateTicket_AfterT9999_RejectedAndNothingStored()
    {
        _harness.Database.InsertTicket(TicketState.New, TicketRecord.MaxNumber);

        CommandResult<TicketRecord> result = await _harness.Queue.SubmitAsync(
            new CreateTicket("lead-a", TicketRole.Coder, "One too many", "overflow"));

        Assert.False(result.IsExecuted);
        Assert.Equal("TICKET_NUMBERS_EXHAUSTED", result.RejectionCode);
        Assert.Equal("Ticket numbers are exhausted: T9999 is the last one.", result.Rejection);
        Assert.Equal(1, _harness.Database.CountTickets());
    }

    [Theory]
    [InlineData("Title", "slug", 42, "NOT_FOUND", "Task 42 does not exist.")]
    [InlineData("", "slug", null, "INVALID_ARGUMENT", "The ticket title is required.")]
    [InlineData("Title", "", null, "INVALID_ARGUMENT", "The slug '' cannot be part of a file name")]
    [InlineData("Title", "two words", null, "INVALID_ARGUMENT", "The slug 'two words' cannot be part of a file name")]
    [InlineData("Title", "sub/dir", null, "INVALID_ARGUMENT", "The slug 'sub/dir' cannot be part of a file name")]
    public async Task CreateTicket_InvalidInputOrMissingTask_RejectedAndNothingStored(
        string title, string slug, int? taskId, string code, string reasonPrefix)
    {
        CommandResult<TicketRecord> result = await _harness.Queue.SubmitAsync(
            new CreateTicket("lead-a", TicketRole.Coder, title, slug, taskId));

        Assert.False(result.IsExecuted);
        Assert.Equal(code, result.RejectionCode);
        Assert.StartsWith(reasonPrefix, result.Rejection, StringComparison.Ordinal);
        Assert.Equal(0, _harness.Database.CountTickets());
    }

    [Fact]
    public async Task ChangeTicketState_ThroughWorkToDone_RecordsOutcome()
    {
        TicketRecord created = await CreateTicketAsync();

        CommandResult<TicketRecord> started = await _harness.Queue.SubmitAsync(
            new ChangeTicketState("lead-a", created.Number, TicketRole.Coder, 1, TicketState.InProgress));
        _harness.Clock.Advance(TimeSpan.FromHours(1));
        CommandResult<TicketRecord> done = await _harness.Queue.SubmitAsync(
            new ChangeTicketState("lead-a", created.Number, TicketRole.Coder, 2, TicketState.Done, "Accepted"));

        Assert.True(started.IsExecuted);
        TicketRecord expected = created with
        {
            State = TicketState.Done,
            Outcome = "Accepted",
            Version = 3,
            UpdatedAt = TrackingHarness.Start.AddHours(1),
        };
        Assert.Equal(expected, done.Record);
        Assert.Equal(expected, _harness.Store.FindTicket(created.Number));
    }

    [Theory]
    [InlineData(2, TicketRole.Coder, "NOT_FOUND", "Ticket T0002 does not exist.")]
    [InlineData(1, TicketRole.Tester, "ROLE_MISMATCH", "Ticket T0001 is addressed to CODER, not TESTER.")]
    public async Task ChangeTicketState_UnknownNumberOrOtherRole_RejectedAndNothingWritten(
        int number, TicketRole role, string code, string reason)
    {
        TicketRecord created = await CreateTicketAsync();

        CommandResult<TicketRecord> result = await _harness.Queue.SubmitAsync(
            new ChangeTicketState("lead-a", number, role, 1, TicketState.InProgress));

        Assert.False(result.IsExecuted);
        Assert.Equal(code, result.RejectionCode);
        Assert.Equal(reason, result.Rejection);
        Assert.Null(result.Record);
        Assert.Equal(1, _harness.Database.CountTickets());
        Assert.Equal(created, _harness.Store.FindTicket(created.Number));
    }

    [Fact]
    public async Task ChangeTicketState_StaleVersion_RejectedWithFreshState()
    {
        TicketRecord created = await CreateTicketAsync();
        TicketRecord started = (await _harness.Queue.SubmitAsync(
            new ChangeTicketState("lead-a", created.Number, TicketRole.Coder, 1, TicketState.InProgress))).Record!;

        CommandResult<TicketRecord> result = await _harness.Queue.SubmitAsync(
            new ChangeTicketState("lead-b", created.Number, TicketRole.Coder, 1, TicketState.Cancelled));

        Assert.False(result.IsExecuted);
        Assert.Equal("VERSION_CONFLICT", result.RejectionCode);
        Assert.Equal("Ticket T0001 has changed: expected version 1, current version 2.", result.Rejection);
        Assert.Equal(started, result.Record);
        Assert.Equal(started, _harness.Store.FindTicket(created.Number));
    }

    [Fact]
    public async Task ChangeTicketState_NewTicketToDone_RejectedWithCurrentRecord()
    {
        TicketRecord created = await CreateTicketAsync();

        CommandResult<TicketRecord> result = await _harness.Queue.SubmitAsync(
            new ChangeTicketState("lead-a", created.Number, created.Role, created.Version, TicketState.Done));

        Assert.False(result.IsExecuted);
        Assert.Equal("INVALID_TRANSITION", result.RejectionCode);
        Assert.Equal("Ticket T0001 cannot move from NEW to DONE.", result.Rejection);
        Assert.Equal(created, result.Record);
    }

    private async Task<TicketRecord> CreateTicketAsync() =>
        (await _harness.Queue.SubmitAsync(new CreateTicket("lead-a", TicketRole.Coder, "Ticket", "ticket"))).Record!;
}
