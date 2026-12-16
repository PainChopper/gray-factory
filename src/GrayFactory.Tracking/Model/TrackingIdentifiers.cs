namespace GrayFactory.Tracking;

/// <summary>Checks the format of session hashes and client slugs accepted by the tracking model and schema.</summary>
public static class TrackingIdentifiers
{
    public const int SessionHashLength = 64;
    public const int MaxClientLength = 64;

    /// <summary>Returns <c>true</c> if <paramref name="value"/> is a 64-character lowercase hexadecimal SHA-256 hash.</summary>
    public static bool IsValidSessionHash(string? value) =>
        value is not null && value.Length == SessionHashLength && value.All(char.IsAsciiHexDigitLower);

    /// <summary>Returns <c>true</c> if <paramref name="value"/> is 1 to 64 characters from <c>[a-z0-9-]</c>.</summary>
    public static bool IsValidClient(string? value) =>
        value is not null
        && value.Length is >= 1 and <= MaxClientLength
        && value.All(static character => char.IsAsciiLetterLower(character) || char.IsAsciiDigit(character) || character == '-');
}
