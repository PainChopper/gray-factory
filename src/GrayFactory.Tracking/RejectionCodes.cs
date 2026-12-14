namespace GrayFactory.Tracking;

/// <summary>Stable codes returned for rejected tracking commands.</summary>
public static class RejectionCodes
{
    public const string InvalidArgument = "INVALID_ARGUMENT";
    public const string NotFound = "NOT_FOUND";
    public const string RoleMismatch = "ROLE_MISMATCH";
    public const string VersionConflict = "VERSION_CONFLICT";
    public const string ClaimRequired = "CLAIM_REQUIRED";
    public const string NotClaimable = "NOT_CLAIMABLE";
    public const string InvalidTransition = "INVALID_TRANSITION";
    public const string TicketNumbersExhausted = "TICKET_NUMBERS_EXHAUSTED";
    public const string ExternalIdMismatch = "EXTERNAL_ID_MISMATCH";
}
