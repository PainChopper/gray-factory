namespace GrayFactory.Mcp.Server;

/// <summary>Typed result of <c>bind_lead</c>: the outcome and the binding that is in the table after the call.</summary>
/// <param name="Status">What the call did.</param>
/// <param name="LeadName">The lead the session hash is bound to after the call; on conflict, the existing lead.</param>
/// <param name="BoundAt">When the stored binding was made, in UTC.</param>
public sealed record BindLeadResult(LeadBindingStatus Status, string LeadName, DateTimeOffset BoundAt);
