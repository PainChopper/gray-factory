using System.Globalization;
using System.Text.Json;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The journal of calls of this server process: one JSON line per tool call in its own file, so no two processes
/// share a file. The directory is created on the first line. A failure to write is reported on stderr and never reaches
/// the caller of the tool.
/// </summary>
public sealed class CallJournal
{
    private readonly object _gate = new();
    private readonly string _directory;
    private readonly string _filePath;
    private readonly TimeProvider _time;

    /// <param name="directory">The directory of the journal files of all processes.</param>
    /// <param name="time">The clock for the name of the file and the time of every line.</param>
    /// <param name="processId">The process ID that makes the name of the file unique among processes.</param>
    public CallJournal(string directory, TimeProvider time, int processId)
    {
        _directory = directory;
        _time = time;
        // The name promises a Gregorian date, whatever calendar the system uses.
        _filePath = Path.Combine(
            directory, string.Create(CultureInfo.InvariantCulture, $"{time.GetUtcNow():yyyyMMdd'T'HHmmss'Z'}_{processId}.jsonl"));
    }

    /// <summary>The directory <c>calls</c> next to the database file.</summary>
    public static string DirectoryNextTo(string databasePath) =>
        Path.Combine(Path.GetDirectoryName(Path.GetFullPath(databasePath))!, "calls");

    /// <summary>Appends one line for a finished call.</summary>
    public void Append(
        string? client,
        string? sessionHash,
        string? agentId,
        string tool,
        IDictionary<string, JsonElement>? arguments,
        CallOutcome outcome)
    {
        CallLine line = new(_time.GetUtcNow(), client, sessionHash, agentId, tool, arguments, outcome);
        string text = JsonSerializer.Serialize(line, JsonSerializerOptions.Web) + "\n";
        try
        {
            lock (_gate)
            {
                Directory.CreateDirectory(_directory);
                File.AppendAllText(_filePath, text);
            }
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
            Console.Error.WriteLine($"Cannot write the call journal '{_filePath}': {exception.Message}");
        }
    }

    private sealed record CallLine(
        DateTimeOffset Time,
        string? Client,
        string? SessionHash,
        string? AgentId,
        string Tool,
        IDictionary<string, JsonElement>? Arguments,
        CallOutcome Outcome);
}
