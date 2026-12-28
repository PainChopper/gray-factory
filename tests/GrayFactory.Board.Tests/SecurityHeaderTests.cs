using System.Net;

namespace GrayFactory.Board.Tests;

public sealed class SecurityHeaderTests
{
    private const string NoFraming = "frame-ancestors 'none'";

    [Theory]
    [InlineData("/", HttpStatusCode.OK)]
    [InlineData("/api/board", HttpStatusCode.OK)]
    [InlineData("/api/tickets/T9999/documents", HttpStatusCode.NotFound)]
    [InlineData("/no-such-page", HttpStatusCode.NotFound)]
    public async Task Forbids_framing_and_restricts_nothing_else(string url, HttpStatusCode expectedStatus)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        await File.WriteAllTextAsync(Path.Combine(board.WebRoot, "index.html"), "<!doctype html>");

        using HttpResponseMessage response = await board.Client.GetAsync(url);

        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.Equal(NoFraming, Header(response, "Content-Security-Policy"));
    }

    [Fact]
    public async Task Sandboxes_runtime_files_and_forbids_type_sniffing()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        await File.WriteAllTextAsync(
            Path.Combine(board.Directory, "diagram.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>");

        using HttpResponseMessage response = await board.Client.GetAsync("/api/runtime-file?path=diagram.svg");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal($"{NoFraming}; sandbox", Header(response, "Content-Security-Policy"));
        Assert.Equal("nosniff", Header(response, "X-Content-Type-Options"));
    }

    private static string? Header(HttpResponseMessage response, string name) =>
        response.Headers.TryGetValues(name, out IEnumerable<string>? values) ? string.Join(", ", values) : null;
}
