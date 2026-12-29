using System.Diagnostics.CodeAnalysis;

namespace GrayFactory.Mcp.Server;

/// <summary>The command-line arguments of the server.</summary>
/// <param name="RuntimeRoot">Full path of the runtime directory that ticket paths are relative to; it exists.</param>
/// <param name="DatabasePath">Full path of the database file; the directory of the file exists.</param>
/// <param name="ImportIndexPath">
/// Full path of the old ticket index file to load into the database instead of serving the protocol; the file exists.
/// <c>null</c> for an ordinary start.
/// </param>
public sealed record ServerArguments(string RuntimeRoot, string DatabasePath, string? ImportIndexPath = null)
{
    public const string Usage = "Usage: GrayFactory.Mcp.Server --runtime-root <path> [--db <path>] [--import-index <path>]";

    private const string RuntimeRootName = "--runtime-root";
    private const string DatabaseName = "--db";
    private const string DefaultDatabaseName = "state.db";
    private const string ImportIndexName = "--import-index";

    /// <summary>
    /// Reads <c>--runtime-root</c> (required, an existing directory) and <c>--db</c> (optional, the file
    /// <c>state.db</c> in the runtime root by default). The server creates the database file but never its directory.
    /// <c>--import-index</c> (optional) names an existing file. Every argument is a name followed by its value, which
    /// must not be empty; an unknown name and a name without a value are errors.
    /// </summary>
    public static bool TryParse(
        string[] args,
        [NotNullWhen(true)] out ServerArguments? arguments,
        [NotNullWhen(false)] out string? error)
    {
        arguments = null;
        if (!TryReadValues(args, out Dictionary<string, string>? values, out error))
        {
            return false;
        }

        string? runtimeRoot = values.GetValueOrDefault(RuntimeRootName);
        if (string.IsNullOrWhiteSpace(runtimeRoot))
        {
            error = $"Missing or empty --runtime-root <path>. {Usage}";
            return false;
        }

        string fullRoot = Path.GetFullPath(runtimeRoot);
        if (!Directory.Exists(fullRoot))
        {
            error = $"The directory of --runtime-root does not exist: '{fullRoot}'.";
            return false;
        }

        string? databasePath = values.GetValueOrDefault(DatabaseName);
        if (databasePath is not null && string.IsNullOrWhiteSpace(databasePath))
        {
            error = $"Missing or empty {DatabaseName} <path>. {Usage}";
            return false;
        }

        string fullDatabasePath = databasePath is null
            ? Path.Combine(fullRoot, DefaultDatabaseName)
            : Path.GetFullPath(databasePath);
        string? databaseDirectory = Path.GetDirectoryName(fullDatabasePath);
        if (databaseDirectory is null || !Directory.Exists(databaseDirectory))
        {
            error = $"The directory of --db does not exist: '{databaseDirectory}'.";
            return false;
        }

        string? fullIndexPath = null;
        if (values.TryGetValue(ImportIndexName, out string? indexPath))
        {
            if (string.IsNullOrWhiteSpace(indexPath))
            {
                error = $"Missing or empty {ImportIndexName} <path>. {Usage}";
                return false;
            }

            fullIndexPath = Path.GetFullPath(indexPath);
            if (!File.Exists(fullIndexPath))
            {
                error = $"The file of {ImportIndexName} does not exist: '{fullIndexPath}'.";
                return false;
            }
        }

        arguments = new ServerArguments(fullRoot, fullDatabasePath, fullIndexPath);
        error = null;
        return true;
    }

    /// <summary>The value of every given argument by its name; the last one wins.</summary>
    private static bool TryReadValues(
        string[] args,
        [NotNullWhen(true)] out Dictionary<string, string>? values,
        [NotNullWhen(false)] out string? error)
    {
        values = null;
        Dictionary<string, string> read = new(StringComparer.Ordinal);
        for (int i = 0; i < args.Length; i += 2)
        {
            string name = args[i];
            if (name is not (RuntimeRootName or DatabaseName or ImportIndexName))
            {
                error = $"Unknown argument '{name}'. {Usage}";
                return false;
            }

            // A path never starts with two hyphens: that is the next name, and this one has no value.
            if (i + 1 == args.Length || args[i + 1].StartsWith("--", StringComparison.Ordinal))
            {
                error = $"Missing value of {name}. {Usage}";
                return false;
            }

            read[name] = args[i + 1];
        }

        values = read;
        error = null;
        return true;
    }
}
