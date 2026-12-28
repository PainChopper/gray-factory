namespace GrayFactory.Board;

/// <summary>The outcome of reading the documents of a ticket.</summary>
public sealed record DocumentsResult(DocumentsOutcome Outcome, TicketDocuments? Documents)
{
    public static DocumentsResult InvalidId { get; } = new(DocumentsOutcome.InvalidId, null);

    public static DocumentsResult NotFound { get; } = new(DocumentsOutcome.NotFound, null);

    public static DocumentsResult Found(TicketDocuments documents) => new(DocumentsOutcome.Found, documents);
}
