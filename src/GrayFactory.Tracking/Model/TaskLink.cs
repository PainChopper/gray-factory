namespace GrayFactory.Tracking;

/// <summary>A link between two tasks, as stored. A pair of tasks has at most one.</summary>
/// <param name="Kind">What the link means.</param>
/// <param name="FromTaskId">The blocking task; for <see cref="TaskLinkKind.Related"/>, the smaller number.</param>
/// <param name="ToTaskId">The blocked task; for <see cref="TaskLinkKind.Related"/>, the larger number.</param>
public sealed record TaskLink(TaskLinkKind Kind, int FromTaskId, int ToTaskId)
{
    /// <summary>The link in words, for example <c>5 BLOCKS 9</c>.</summary>
    internal string ToPhrase() => $"{FromTaskId} {ModelNames.ToText(Kind)} {ToTaskId}";
}
