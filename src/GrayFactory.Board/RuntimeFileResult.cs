namespace GrayFactory.Board;

/// <summary>The outcome of resolving a read-only image file inside the runtime root.</summary>
internal sealed record RuntimeFileResult(RuntimeFileOutcome Outcome, string? FullPath, string? ContentType)
{
    public static RuntimeFileResult InvalidPath { get; } = new(RuntimeFileOutcome.InvalidPath, null, null);

    public static RuntimeFileResult NotFound { get; } = new(RuntimeFileOutcome.NotFound, null, null);

    public static RuntimeFileResult Found(string fullPath, string contentType) =>
        new(RuntimeFileOutcome.Found, fullPath, contentType);
}
