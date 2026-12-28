using GrayFactory.Tracking;

namespace GrayFactory.Board;

/// <summary>A link between two tasks in the snapshot: the kind in the text of the model, <c>BLOCKS</c> or <c>RELATED</c>.</summary>
public sealed record BoardTaskLink(string Kind, int FromTaskId, int ToTaskId)
{
    public static BoardTaskLink From(TaskLink link) => new(ModelNames.ToText(link.Kind), link.FromTaskId, link.ToTaskId);
}
