namespace GrayFactory.Board;

/// <summary>The body of <c>POST /api/tasks/{taskId}/review</c>.</summary>
/// <param name="Decision"><c>accept</c> or <c>return</c>.</param>
/// <param name="Note">What has to be done; only for <c>return</c>.</param>
/// <param name="Files">Attachments of the note; only for <c>return</c>.</param>
internal sealed record ReviewRequest(string? Decision, string? Note, IReadOnlyList<ReviewFile?>? Files);
