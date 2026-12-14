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

    private const string DefaultDatabaseName = "state.db";
    private const string ImportIndexName = "--import-index";

    /// <summary>
    /// Reads <c>--runtime-root</c> (required, an existing directory) and <c>--db</c> (optional, the file
    /// <c>state.db</c> in the runtime root by default). The server creates the database file but never its directory.
    /// <c>--import-index</c> (optional) names an existing file; if it is given, its value must not be empty.
    /// </summary>
    public static bool TryParse(
        string[] args,
        [NotNullWhen(true)] out ServerArguments? arguments,
        [NotNullWhen(false)] out string? error)
    {
        string? runtimeRoot = ValueOf(args, "--runtime-root");
        string? databasePath = ValueOf(args, "--db");
        arguments = null;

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

        string fullDatabasePath = string.IsNullOrWhiteSpace(databasePath)
            ? Path.Combine(fullRoot, DefaultDatabaseName)
            : Path.GetFullPath(databasePath);
        string? databaseDirectory = Path.GetDirectoryName(fullDatabasePath);
        if (databaseDirectory is null || !Directory.Exists(databaseDirectory))
        {
            error = $"The directory of --db does not exist: '{databaseDirectory}'.";
            return false;
        }

        string? fullIndexPath = null;
        if (args.Contains(ImportIndexName))
        {
            string? indexPath = ValueOf(args, ImportIndexName);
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

    private static string? ValueOf(string[] args, string name)
    {
        string? value = null;
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i] == name)
            {
                value = args[i + 1];
            }
        }

        return value;
    }
}
