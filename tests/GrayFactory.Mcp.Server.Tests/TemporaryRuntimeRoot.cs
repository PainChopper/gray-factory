namespace GrayFactory.Mcp.Server.Tests;

/// <summary>A runtime directory in the system temp directory. Dispose deletes it with everything in it.</summary>
public sealed class TemporaryRuntimeRoot : IDisposable
{
    public string DirectoryPath { get; } = Directory.CreateDirectory(
        Path.Combine(Path.GetTempPath(), $"gf-runtime-test-{Guid.NewGuid():N}")).FullName;

    /// <summary>The database file the server uses by default.</summary>
    public string DefaultDatabasePath => Path.Combine(DirectoryPath, "state.db");

    /// <summary>Writes a file at <paramref name="relativePath"/>, creating its directories.</summary>
    public void WriteFile(string relativePath, string content)
    {
        string path = Path.Combine(DirectoryPath, relativePath);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, content);
    }

    public void Dispose() => Directory.Delete(DirectoryPath, recursive: true);
}
