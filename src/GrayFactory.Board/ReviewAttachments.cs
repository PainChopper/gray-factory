using System.Globalization;

namespace GrayFactory.Board;

/// <summary>
/// The files of one return, written to <c>MAIL/LEAD/IN/task{number}_{yyyyMMdd-HHmm}_{name}</c>. No existing file is
/// overwritten: a taken name gets <c>-2</c>, <c>-3</c> and so on before the extension. Dispose deletes the files
/// written here unless <see cref="Keep"/> was called.
/// </summary>
internal sealed class ReviewAttachments(string runtimeRoot, int taskId, DateTimeOffset now) : IDisposable
{
    private const string Folder = "MAIL/LEAD/IN";
    private const int MaxStemLength = 80;
    private const int MaxExtensionLength = 16;

    // The characters that Windows does not allow in a file name; control characters are removed too.
    private const string ForbiddenCharacters = "<>:\"/\\|?*";

    private readonly string _prefix = string.Create(CultureInfo.InvariantCulture, $"task{taskId}_{now:yyyyMMdd-HHmm}_");
    private readonly List<string> _paths = [];
    private bool _keep;

    /// <summary>The paths of the written files relative to the runtime root, in the order they were saved.</summary>
    public IReadOnlyList<string> Paths => _paths;

    public async Task SaveAsync(string name, byte[] content)
    {
        Directory.CreateDirectory(Path.Combine(runtimeRoot, Folder));
        (string stem, string extension) = Clean(name);
        for (int copy = 1; ; copy++)
        {
            string suffix = copy == 1 ? string.Empty : string.Create(CultureInfo.InvariantCulture, $"-{copy}");
            string path = $"{Folder}/{_prefix}{stem}{suffix}{extension}";
            string fullPath = Path.Combine(runtimeRoot, path);
            FileStream stream;
            try
            {
                stream = new FileStream(fullPath, FileMode.CreateNew, FileAccess.Write);
            }
            catch (IOException) when (File.Exists(fullPath))
            {
                continue;
            }

            _paths.Add(path);
            await using (stream)
            {
                await stream.WriteAsync(content);
            }

            return;
        }
    }

    public void Keep() => _keep = true;

    public void Dispose()
    {
        if (_keep)
        {
            return;
        }

        foreach (string path in _paths)
        {
            File.Delete(Path.Combine(runtimeRoot, path));
        }
    }

    /// <summary>Takes the file name without directories and forbidden characters and splits off its extension.</summary>
    private static (string Stem, string Extension) Clean(string name)
    {
        string last = name[(name.LastIndexOfAny(['/', '\\']) + 1)..];
        string safe = string.Concat(last.Where(character => !char.IsControl(character) && !ForbiddenCharacters.Contains(character)))
            .Trim()
            .TrimEnd('.', ' ');
        string extension = Path.GetExtension(safe);
        if (extension.Length > MaxExtensionLength)
        {
            extension = string.Empty;
        }

        string stem = safe[..^extension.Length];
        if (stem.Length > MaxStemLength)
        {
            stem = stem[..(char.IsHighSurrogate(stem[MaxStemLength - 1]) ? MaxStemLength - 1 : MaxStemLength)];
        }

        return (stem.Length == 0 || stem == "." ? "file" : stem, extension);
    }
}
