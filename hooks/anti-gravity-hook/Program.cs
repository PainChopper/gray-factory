using System.Text;
using GrayFactory.AntiGravityHook;

string input;
try
{
    using StreamReader reader = new(Console.OpenStandardInput(), new UTF8Encoding(false));
    input = await reader.ReadToEndAsync();
}
catch (IOException exception)
{
    await Console.Error.WriteLineAsync($"Cannot read hook input: {exception.Message}");
    await WriteReplyAsync(PreToolUseHook.AllowDecisionJson);
    return 0;
}

string reply = PreToolUseHook.BuildReply(input, out string? error);
if (error is not null)
{
    await Console.Error.WriteLineAsync(error);
}

await WriteReplyAsync(reply);
return 0;

static async Task WriteReplyAsync(string reply)
{
    await using Stream output = Console.OpenStandardOutput();
    await output.WriteAsync(new UTF8Encoding(false).GetBytes(reply + "\n"));
}
