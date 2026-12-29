using System.Diagnostics.CodeAnalysis;
using System.Globalization;

namespace GrayFactory.Board;

/// <summary>The command-line arguments of the board host.</summary>
/// <param name="RuntimeRoot">Full path of the runtime directory; it exists.</param>
/// <param name="DatabasePath">Full path of the database file, <c>state.db</c> in the runtime root.</param>
/// <param name="Port">The loopback port the host listens on.</param>
public sealed record BoardArguments(string RuntimeRoot, string DatabasePath, int Port)
{
    public const int DefaultPort = 5180;
    public const string Usage = "Usage: GrayFactory.Board --runtime-root <path> [--port <1-65535>]";

    private const string RuntimeRootName = "--runtime-root";
    private const string PortName = "--port";
    private const string DatabaseName = "state.db";

    /// <summary>
    /// Reads <c>--runtime-root</c>, an existing directory (the database is <c>state.db</c> in it), and the optional
    /// <c>--port</c>. Every argument is a name followed by its value; an unknown name and a name without a value are
    /// errors.
    /// </summary>
    public static bool TryParse(
        string[] args,
        [NotNullWhen(true)] out BoardArguments? arguments,
        [NotNullWhen(false)] out string? error)
    {
        arguments = null;
        string? runtimeRoot = null;
        string? portText = null;
        for (int i = 0; i < args.Length; i += 2)
        {
            string name = args[i];
            if (name is not (RuntimeRootName or PortName))
            {
                error = $"Unknown argument '{name}'. {Usage}";
                return false;
            }

            // A path or a port never starts with two hyphens: that is the next name, and this one has no value.
            if (i + 1 == args.Length || args[i + 1].StartsWith("--", StringComparison.Ordinal))
            {
                error = $"Missing value of {name}. {Usage}";
                return false;
            }

            if (name == RuntimeRootName)
            {
                runtimeRoot = args[i + 1];
            }
            else
            {
                portText = args[i + 1];
            }
        }

        if (string.IsNullOrWhiteSpace(runtimeRoot))
        {
            error = $"Missing or empty {RuntimeRootName} <path>. {Usage}";
            return false;
        }

        int port = DefaultPort;
        if (portText is not null && (!int.TryParse(portText, NumberStyles.None, CultureInfo.InvariantCulture, out port) || port is < 1 or > 65535))
        {
            error = $"The value of {PortName} is not a port number from 1 to 65535: '{portText}'. {Usage}";
            return false;
        }

        string fullRoot = Path.GetFullPath(runtimeRoot);
        if (!Directory.Exists(fullRoot))
        {
            error = $"The directory of {RuntimeRootName} does not exist: '{fullRoot}'.";
            return false;
        }

        arguments = new BoardArguments(fullRoot, Path.Combine(fullRoot, DatabaseName), port);
        error = null;
        return true;
    }
}
