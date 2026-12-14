using System.Globalization;

namespace GrayFactory.Tracking;

/// <summary>
/// Creates a ticket in <see cref="TicketState.New"/> under the next free number and computes the path of its file:
/// <c>MAIL/&lt;ROLE&gt;/IN/&lt;TicketId&gt;_&lt;YYYYMMDD-HHMM&gt;_&lt;ROLE&gt;_&lt;slug&gt;.md</c> in local time.
/// The caller creates the file itself.
/// </summary>
/// <param name="Caller">Who sends the command.</param>
/// <param name="Role">The role the ticket is addressed to.</param>
/// <param name="Title">Short goal of the ticket.</param>
/// <param name="Slug">Short name for the file name, without spaces.</param>
/// <param name="TaskId">The task the ticket belongs to, if any.</param>
public sealed record CreateTicket(string Caller, TicketRole Role, string Title, string Slug, int? TaskId = null)
    : TrackingCommand<TicketRecord>(Caller)
{
    private static readonly char[] InvalidFileNameChars = Path.GetInvalidFileNameChars();

    private protected override CommandResult<TicketRecord> ExecuteCore(ITrackingStore store, TimeProvider timeProvider)
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            return CommandResult<TicketRecord>.Rejected(RejectionCodes.InvalidArgument, "The ticket title is required.");
        }

        if (Slug.Length == 0 || Slug.Any(char.IsWhiteSpace) || Slug.IndexOfAny(InvalidFileNameChars) >= 0)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.InvalidArgument,
                $"The slug '{Slug}' cannot be part of a file name: it must be non-empty, without spaces and characters invalid in file names.");
        }

        if (TaskId is int taskId && store.FindTask(taskId) is null)
        {
            return CommandResult<TicketRecord>.Rejected(RejectionCodes.NotFound, $"Task {taskId} does not exist.");
        }

        int number = store.ReadLastTicketNumber() + 1;
        if (number > TicketRecord.MaxNumber)
        {
            return CommandResult<TicketRecord>.Rejected(
                RejectionCodes.TicketNumbersExhausted,
                $"Ticket numbers are exhausted: {TicketRecord.FormatTicketId(TicketRecord.MaxNumber)} is the last one.");
        }

        DateTimeOffset now = timeProvider.GetUtcNow();
        TicketRecord ticket = new(number, TaskId, Role, Title, TicketState.New, null, BuildPath(number, now, timeProvider), 1, now, now);
        store.InsertTicket(ticket);
        return CommandResult<TicketRecord>.Executed(ticket);
    }

    private string BuildPath(int number, DateTimeOffset now, TimeProvider timeProvider)
    {
        string role = ModelNames.ToText(Role);
        DateTimeOffset localNow = TimeZoneInfo.ConvertTime(now, timeProvider.LocalTimeZone);
        return string.Create(
            CultureInfo.InvariantCulture,
            $"MAIL/{role}/IN/{TicketRecord.FormatTicketId(number)}_{localNow:yyyyMMdd-HHmm}_{role}_{Slug}.md");
    }
}
