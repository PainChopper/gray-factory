namespace GrayFactory.Tracking;

/// <summary>One link of a task together with the task at its other end.</summary>
/// <param name="Link">The link as stored.</param>
/// <param name="Task">The task at the other end.</param>
public sealed record LinkedTask(TaskLink Link, TaskRecord Task);
