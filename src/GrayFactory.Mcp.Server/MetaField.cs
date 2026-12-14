namespace GrayFactory.Mcp.Server;

/// <summary>Status of an identifier field and, only when present, the SHA-256 of its UTF-8 bytes.</summary>
public readonly record struct MetaField(MetaFieldStatus Status, string? Sha256);
