namespace GrayFactory.Board;

/// <summary>
/// Resolves read-only image files strictly inside a runtime root, rejecting directory traversal,
/// database artifacts, and any non-image extensions.
/// </summary>
internal sealed class RuntimeFileResolver
{
    private static readonly Dictionary<string, string> AllowedImageContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".gif"] = "image/gif",
        [".webp"] = "image/webp",
        [".svg"] = "image/svg+xml",
    };

    private static readonly string[] DatabaseSuffixes = [".db", ".db-wal", ".db-shm"];

    private readonly string _runtimeRoot;
    private readonly string _rootPrefix;
    private readonly StringComparison _comparison;

    public RuntimeFileResolver(string runtimeRoot)
    {
        _runtimeRoot = Path.TrimEndingDirectorySeparator(Path.GetFullPath(runtimeRoot));
        _rootPrefix = _runtimeRoot.EndsWith(Path.DirectorySeparatorChar)
            ? _runtimeRoot
            : _runtimeRoot + Path.DirectorySeparatorChar;
        _comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
    }

    /// <summary>
    /// Validates <paramref name="path"/> against <see cref="_runtimeRoot"/> and the allowed image extensions,
    /// returning the full path and MIME type when the file exists.
    /// </summary>
    public RuntimeFileResult Resolve(string? path)
    {
        if (string.IsNullOrWhiteSpace(path) ||
            path.Length != path.Trim().Length ||
            path.Contains(':') ||
            path.IndexOfAny(Path.GetInvalidPathChars()) >= 0)
        {
            return RuntimeFileResult.InvalidPath;
        }

        string normalizedRelative = path.Replace('\\', '/');
        if (normalizedRelative.StartsWith('/') ||
            normalizedRelative.EndsWith('/') ||
            normalizedRelative.EndsWith('.') ||
            Path.IsPathRooted(normalizedRelative) ||
            Path.IsPathRooted(path))
        {
            return RuntimeFileResult.InvalidPath;
        }

        string full = Path.GetFullPath(Path.Combine(_runtimeRoot, normalizedRelative));
        if (!full.StartsWith(_rootPrefix, _comparison) || IsDatabasePath(full))
        {
            return RuntimeFileResult.InvalidPath;
        }

        string extension = Path.GetExtension(full);
        if (!AllowedImageContentTypes.TryGetValue(extension, out string? contentType))
        {
            return RuntimeFileResult.InvalidPath;
        }

        return File.Exists(full)
            ? RuntimeFileResult.Found(full, contentType)
            : RuntimeFileResult.NotFound;
    }

    private static bool IsDatabasePath(string fullPath)
    {
        foreach (string suffix in DatabaseSuffixes)
        {
            if (fullPath.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }
}
