namespace GrayFactory.Tracking.Tests;

public sealed class ClosedStateTests
{
    [Fact]
    public void IsClosed_OverAllTaskStates_OnlyDoneAndCancelled() =>
        Assert.Equal(
            [TaskState.Done, TaskState.Cancelled],
            Enum.GetValues<TaskState>().Where(state => state.IsClosed()));
}
