namespace GrayFactory.Tracking;

/// <summary>What a link between two tasks means.</summary>
public enum TaskLinkKind
{
    /// <summary>The second task cannot be started until the first one is closed.</summary>
    Blocks,

    /// <summary>The tasks belong to one context; the link holds nothing and has no direction.</summary>
    Related,
}
