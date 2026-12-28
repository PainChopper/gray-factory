namespace GrayFactory.Board;

/// <summary>How a request for the documents of a ticket ended.</summary>
public enum DocumentsOutcome
{
    /// <summary>The ticket is in the database.</summary>
    Found,

    /// <summary>The number is not <c>T</c> and four digits.</summary>
    InvalidId,

    /// <summary>The number is well formed, but the database has no such ticket.</summary>
    NotFound,
}
