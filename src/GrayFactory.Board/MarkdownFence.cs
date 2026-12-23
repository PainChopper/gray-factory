namespace GrayFactory.Board;

/// <summary>Follows the fenced code blocks of a Markdown document line by line.</summary>
internal struct MarkdownFence
{
    private char _fenceChar;
    private int _fenceLength;

    /// <summary>Whether the last line taken left the reader inside a fenced block.</summary>
    public readonly bool IsOpen => _fenceLength > 0;

    /// <summary>Takes the next line; returns <c>true</c> when it opens or closes a fenced block.</summary>
    public bool TryTakeDelimiter(ReadOnlySpan<char> line)
    {
        ReadOnlySpan<char> trimmedStart = line.TrimStart();
        if (trimmedStart.Length < 3 || (trimmedStart[0] != '`' && trimmedStart[0] != '~'))
        {
            return false;
        }

        char candidate = trimmedStart[0];
        int length = trimmedStart.IndexOfAnyExcept(candidate);
        length = length < 0 ? trimmedStart.Length : length;
        ReadOnlySpan<char> rest = trimmedStart[length..];

        if (IsOpen)
        {
            if (candidate != _fenceChar || length < _fenceLength || !rest.IsWhiteSpace())
            {
                return false;
            }

            _fenceLength = 0;
            return true;
        }

        if (length < 3 || (candidate == '`' && rest.Contains('`')))
        {
            return false;
        }

        _fenceChar = candidate;
        _fenceLength = length;
        return true;
    }
}
