namespace GrayFactory.Mcp.Server;

/// <summary>
/// The answer of a tool that lists records. A rejected call is an ordinary answer with an empty list and a filled
/// rejection code: an empty list with a code is a rejection, not "nothing found".
/// </summary>
/// <typeparam name="TView">The kind of record the tool returns.</typeparam>
/// <param name="Items">The records found.</param>
/// <param name="RejectionCode">The stable code of the rejection; <c>null</c> if the call succeeded.</param>
/// <param name="Rejection">The explanation of the rejection; <c>null</c> if the call succeeded.</param>
public sealed record ListResponse<TView>(IReadOnlyList<TView> Items, string? RejectionCode, string? Rejection)
{
    public static ListResponse<TView> Rejected(string code, string reason) => new([], code, reason);
}
