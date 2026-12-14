using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The answer of a tool that works on one record. A rejection is an ordinary answer, not a tool error: the code and
/// the explanation are filled in, and the record is the current stored one when there is one.
/// </summary>
/// <typeparam name="TView">The kind of record the tool returns.</typeparam>
/// <param name="Record">The record after the change or the lookup; after a rejection, the current record if known.</param>
/// <param name="RejectionCode">The stable code of the rejection; <c>null</c> if the call succeeded.</param>
/// <param name="Rejection">The explanation of the rejection; <c>null</c> if the call succeeded.</param>
public sealed record ToolResponse<TView>(TView? Record, string? RejectionCode, string? Rejection)
    where TView : class
{
    public static ToolResponse<TView> Rejected(string code, string reason) => new(null, code, reason);

    public static ToolResponse<TView> From<TRecord>(CommandResult<TRecord> result, Func<TRecord, TView> toView)
        where TRecord : class =>
        new(result.Record is null ? null : toView(result.Record), result.RejectionCode, result.Rejection);
}
