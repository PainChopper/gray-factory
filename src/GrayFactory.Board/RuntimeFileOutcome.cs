namespace GrayFactory.Board;

/// <summary>How a request for a read-only image file inside the runtime root ended.</summary>
internal enum RuntimeFileOutcome
{
    /// <summary>An allowed image file exists inside the runtime root.</summary>
    Found,

    /// <summary>The path is empty, escapes the runtime root, or has a disallowed extension.</summary>
    InvalidPath,

    /// <summary>The path is valid and allowed, but no file exists at that location.</summary>
    NotFound,
}
