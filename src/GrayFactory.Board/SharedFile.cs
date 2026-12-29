namespace GrayFactory.Board;

/// <summary>
/// The one way the board reads a Markdown file of the runtime: the agents and editors that write these files may keep
/// them open, so a reader lets others write, rename and delete the file while it reads.
/// </summary>
public static class SharedFile
{
    /// <summary>Opens <paramref name="path"/> for reading as text; the caller disposes the reader.</summary>
    public static StreamReader OpenText(string path) =>
        new(new FileStream(
            path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, bufferSize: 4096, FileOptions.SequentialScan));

    /// <summary>The whole text of the file; <c>null</c> if there is no file, also when it was removed just now.</summary>
    public static string? TryReadAllText(string path)
    {
        try
        {
            using StreamReader reader = OpenText(path);
            return reader.ReadToEnd();
        }
        catch (Exception exception) when (exception is FileNotFoundException or DirectoryNotFoundException)
        {
            return null;
        }
    }
}
