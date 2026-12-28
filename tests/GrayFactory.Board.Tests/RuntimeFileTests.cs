using System.Net;
using System.Text;

namespace GrayFactory.Board.Tests;

public sealed class RuntimeFileTests
{
    [Theory]
    [InlineData("DOCS/board/screen.png", "image/png")]
    [InlineData("DOCS/board/UPPER.PNG", "image/png")]
    [InlineData("MAIL/ANALYST/OUT/photo.jpg", "image/jpeg")]
    [InlineData("MAIL/CODER/OUT/photo.jpeg", "image/jpeg")]
    [InlineData("DOCS/board/anim.gif", "image/gif")]
    [InlineData("DOCS/board/pic.webp", "image/webp")]
    [InlineData("DOCS/board/diagram.svg", "image/svg+xml")]
    public async Task Serves_allowed_images_inside_runtime_root_with_content_type_and_no_cache(
        string relativePath,
        string expectedContentType)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        byte[] payload = expectedContentType == "image/svg+xml"
            ? Encoding.UTF8.GetBytes("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"10\" height=\"10\"></svg>")
            : [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        WriteFile(board.Directory, relativePath, payload);

        using HttpResponseMessage response = await board.Client.GetAsync(
            $"/api/runtime-file?path={Uri.EscapeDataString(relativePath)}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(expectedContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoCache);
        Assert.Equal("no-cache", response.Headers.CacheControl?.ToString());
        Assert.Equal(payload, await response.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task Serves_updated_image_contents_without_stale_caching()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        string relativePath = "DOCS/board/live.png";
        byte[] first = [1, 2, 3, 4];
        byte[] second = [5, 6, 7, 8, 9];
        WriteFile(board.Directory, relativePath, first);

        using (HttpResponseMessage firstResponse = await board.Client.GetAsync(
                   $"/api/runtime-file?path={Uri.EscapeDataString(relativePath)}"))
        {
            Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);
            Assert.Equal("no-cache", firstResponse.Headers.CacheControl?.ToString());
            Assert.Equal(first, await firstResponse.Content.ReadAsByteArrayAsync());
        }

        WriteFile(board.Directory, relativePath, second);

        using (HttpResponseMessage secondResponse = await board.Client.GetAsync(
                   $"/api/runtime-file?path={Uri.EscapeDataString(relativePath)}"))
        {
            Assert.Equal(HttpStatusCode.OK, secondResponse.StatusCode);
            Assert.Equal("no-cache", secondResponse.Headers.CacheControl?.ToString());
            Assert.Equal(second, await secondResponse.Content.ReadAsByteArrayAsync());
        }
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("state.db")]
    [InlineData("state.db-wal")]
    [InlineData("state.db-shm")]
    [InlineData("MAIL/../state.db")]
    [InlineData("DOCS/board/requirements.md")]
    [InlineData("MAIL/CODER/IN/T0001.md")]
    [InlineData("DOCS/notes.txt")]
    [InlineData("DOCS/index.html")]
    [InlineData("DOCS/script.js")]
    [InlineData("DOCS/noext")]
    [InlineData("DOCS/board/screen.png.")]
    [InlineData("DOCS/board/screen.png ")]
    [InlineData("../outside.png")]
    [InlineData(@"..\outside.png")]
    [InlineData("DOCS/../../outside.png")]
    [InlineData("MAIL/CODER/OUT/../../../../outside.png")]
    [InlineData("/DOCS/board/screen.png")]
    [InlineData(@"C:\temp\screen.png")]
    [InlineData("DOCS/board/screen.png::$DATA")]
    [InlineData(".")]
    [InlineData("..")]
    public async Task Rejects_disallowed_paths_traversal_and_non_image_files_with_bad_request(string? queryPath)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        WriteFile(board.Directory, "state.db-wal", [1]);
        WriteFile(board.Directory, "state.db-shm", [1]);
        WriteFile(board.Directory, "DOCS/board/requirements.md", "# docs"u8.ToArray());
        WriteFile(board.Directory, "MAIL/CODER/IN/T0001.md", "# ticket"u8.ToArray());
        WriteFile(board.Directory, "DOCS/notes.txt", "txt"u8.ToArray());
        WriteFile(board.Directory, "DOCS/index.html", "<html/>"u8.ToArray());
        WriteFile(board.Directory, "DOCS/script.js", "console.log(1)"u8.ToArray());
        WriteFile(board.Directory, "DOCS/noext", [1, 2]);
        WriteFile(board.Directory, "DOCS/board/screen.png", [1, 2, 3]);

        string outsideImage = Path.Combine(Directory.GetParent(board.Directory)!.FullName, $"outside-{Guid.NewGuid():N}.png");
        await File.WriteAllBytesAsync(outsideImage, [1, 2, 3]);
        string siblingDir = $"{board.Directory}-sibling";
        WriteFile(siblingDir, "secret.png", [1, 2, 3]);

        try
        {
            string url = queryPath is null
                ? "/api/runtime-file"
                : $"/api/runtime-file?path={Uri.EscapeDataString(queryPath)}";

            using HttpResponseMessage response = await board.Client.GetAsync(url);

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

            string siblingEscape = $"../{Path.GetFileName(siblingDir)}/secret.png";
            using HttpResponseMessage siblingResponse = await board.Client.GetAsync(
                $"/api/runtime-file?path={Uri.EscapeDataString(siblingEscape)}");
            Assert.Equal(HttpStatusCode.BadRequest, siblingResponse.StatusCode);
        }
        finally
        {
            File.Delete(outsideImage);
            Directory.Delete(siblingDir, recursive: true);
        }
    }

    [Fact]
    public async Task Returns_not_found_when_valid_image_does_not_exist()
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        Directory.CreateDirectory(Path.Combine(board.Directory, "DOCS", "board", "folder.png"));

        using HttpResponseMessage missingResponse = await board.Client.GetAsync(
            "/api/runtime-file?path=DOCS%2Fboard%2Fmissing.png");
        using HttpResponseMessage folderResponse = await board.Client.GetAsync(
            "/api/runtime-file?path=DOCS%2Fboard%2Ffolder.png");

        Assert.Equal(HttpStatusCode.NotFound, missingResponse.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, folderResponse.StatusCode);
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("PATCH")]
    [InlineData("DELETE")]
    public async Task Runtime_file_route_accepts_only_reading(string method)
    {
        await using BoardHarness board = await BoardHarness.StartAsync();
        WriteFile(board.Directory, "DOCS/board/screen.png", [1, 2, 3]);

        using HttpResponseMessage response = await board.Client.SendAsync(
            new HttpRequestMessage(new HttpMethod(method), "/api/runtime-file?path=DOCS%2Fboard%2Fscreen.png"));

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
    }

    private static void WriteFile(string root, string relativePath, byte[] bytes)
    {
        string fullPath = Path.Combine(root, relativePath);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        File.WriteAllBytes(fullPath, bytes);
    }
}
