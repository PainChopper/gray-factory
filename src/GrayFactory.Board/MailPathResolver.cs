namespace GrayFactory.Board;

/// <summary>Resolves paths strictly inside the <c>MAIL/</c> directory of a runtime root.</summary>
internal sealed class MailPathResolver
{
    private readonly string _runtimeRoot;
    private readonly string _mailPrefix;
    private readonly StringComparison _comparison;

    public MailPathResolver(string runtimeRoot)
    {
        _runtimeRoot = Path.GetFullPath(runtimeRoot);
        string mailRoot = Path.TrimEndingDirectorySeparator(Path.Combine(_runtimeRoot, "MAIL"));
        _mailPrefix = mailRoot + Path.DirectorySeparatorChar;
        _comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
    }

    public string MailRoot => _mailPrefix[..^1];

    /// <summary>Returns the full path when <paramref name="path"/> lies strictly inside <c>MAIL/</c>; otherwise <c>null</c>.</summary>
    public string? TryResolvePath(string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return null;
        }

        string full = Path.GetFullPath(Path.Combine(_runtimeRoot, path));
        return full.StartsWith(_mailPrefix, _comparison) ? full : null;
    }

    /// <summary>Returns the full path of an existing file strictly inside <c>MAIL/</c>; otherwise <c>null</c>.</summary>
    public string? ResolveExistingFile(string? path)
    {
        string? full = TryResolvePath(path);
        return full is not null && File.Exists(full) ? full : null;
    }

    public string RelativeToRoot(string fullPath) => Path.GetRelativePath(_runtimeRoot, fullPath).Replace('\\', '/');
}
