namespace GrayFactory.Tracking;

/// <summary>The rules for the text of a task description. The text is trimmed before it is checked and stored.</summary>
internal static class TaskDescription
{
    private const int MaxLength = 2000;

    /// <summary>Says what is wrong with <paramref name="trimmed"/>; <c>null</c> if it can be stored.</summary>
    public static string? Validate(string trimmed)
    {
        if (trimmed.Length == 0)
        {
            return "The task description is empty.";
        }

        return trimmed.Length > MaxLength
            ? $"The task description has {trimmed.Length} characters; at most {MaxLength} are allowed."
            : null;
    }
}
