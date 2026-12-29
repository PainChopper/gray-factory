namespace GrayFactory.Tracking.Tests;

public sealed class TicketIdTests
{
    [Theory]
    [InlineData("T0000", 0)]
    [InlineData("T0001", 1)]
    [InlineData("T0049", 49)]
    [InlineData("T9999", 9999)]
    public void TryParse_TAndFourDigits_GivesTheNumber(string text, int expected)
    {
        Assert.True(TicketId.TryParse(text, out int number));
        Assert.Equal(expected, number);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("T")]
    [InlineData("T049")]
    [InlineData("T00049")]
    [InlineData("0049")]
    [InlineData("t0049")]
    [InlineData("X0049")]
    [InlineData(" T0049")]
    [InlineData("T0049 ")]
    [InlineData("T0049\n")]
    [InlineData("T004\0")]
    [InlineData("T-049")]
    [InlineData("T+049")]
    [InlineData("T00A9")]
    [InlineData("T\u0660\u0660\u0664\u0669")]
    public void TryParse_AnythingElse_IsRefused(string? text)
    {
        Assert.False(TicketId.TryParse(text, out int number));
        Assert.Equal(0, number);
    }
}
