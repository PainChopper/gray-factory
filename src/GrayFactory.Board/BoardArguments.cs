using System.Diagnostics.CodeAnalysis;

namespace GrayFactory.Board;

/// <summary>The command-line arguments of the board host.</summary>
/// <param name="RuntimeRoot">Full path of the runtime directory; it exists.</param>
/// <param name="DatabasePath">Full path of the database file, <c>state.db</c> in the runtime root.</param>
public sealed record BoardArguments(string RuntimeRoot, string DatabasePath)
{
    public const string Usage = "Usage: GrayFactory.Board --runtime-root <path>";

    private const string RuntimeRootName = "--runtime-root";
    private const string DatabaseName = "state.db";

    /// <summary>Reads <c>--runtime-root</c>, an existing directory; the database is <c>state.db</c> in it.</summary>
    public static bool TryParse(
        string[] args,
        [NotNullWhen(true)] out BoardArguments? arguments,
        [NotNullWhen(false)] out string? error)
    {
        arguments = null;
        string? runtimeRoot = null;
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i] == RuntimeRootName)
            {
                runtimeRoot = args[i + 1];
            }
        }

        if (string.IsNullOrWhiteSpace(runtimeRoot))
        {
            error = $"Missing or empty {RuntimeRootName} <path>. {Usage}";
            return false;
        }

        string fullRoot = Path.GetFullPath(runtimeRoot);
        if (!Directory.Exists(fullRoot))
        {
            error = $"The directory of {RuntimeRootName} does not exist: '{fullRoot}'.";
            return false;
        }

        arguments = new BoardArguments(fullRoot, Path.Combine(fullRoot, DatabaseName));
        error = null;
        return true;
    }
}
