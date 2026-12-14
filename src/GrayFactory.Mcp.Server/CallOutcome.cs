using System.Text.Json.Serialization;

namespace GrayFactory.Mcp.Server;

/// <summary>How a tool call ended, as written to the call journal.</summary>
/// <param name="Result"><c>success</c>, <c>rejected</c> or <c>error</c>.</param>
/// <param name="Code">The rejection code of the core or the server; only for <c>rejected</c>.</param>
/// <param name="Message">The text of the error of the call; only for <c>error</c>.</param>
public sealed record CallOutcome(
    string Result,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Code = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Message = null)
{
    public static CallOutcome Success { get; } = new("success");

    public static CallOutcome Rejected(string code) => new("rejected", Code: code);

    public static CallOutcome Failed(string message) => new("error", Message: message);
}
