namespace GrayFactory.Board;

/// <summary>An attachment of a <see cref="ReviewRequest"/>.</summary>
/// <param name="Name">The file name as the browser gave it.</param>
/// <param name="Content">The bytes of the file; base64 in JSON.</param>
internal sealed record ReviewFile(string? Name, byte[]? Content);
