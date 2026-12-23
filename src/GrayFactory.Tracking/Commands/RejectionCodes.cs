namespace GrayFactory.Tracking;

/// <summary>Stable codes returned for rejected tracking commands.</summary>
public static class RejectionCodes
{
    public const string InvalidArgument = "INVALID_ARGUMENT";
    public const string NotFound = "NOT_FOUND";
    public const string RoleMismatch = "ROLE_MISMATCH";
    public const string InvalidTransition = "INVALID_TRANSITION";

    /// <summary>A new task cannot be started while a task that blocks it is not closed.</summary>
    public const string BlockedByTask = "BLOCKED_BY_TASK";
}
