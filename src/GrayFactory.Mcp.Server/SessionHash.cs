namespace GrayFactory.Mcp.Server;

/// <summary>Status of the session ID and, only when present, the SHA-256 of its UTF-8 bytes.</summary>
public readonly record struct SessionHash(SessionHashStatus Status, string? Sha256);
