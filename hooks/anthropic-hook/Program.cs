using System.Text;
using GrayFactory.Mcp.Hook;

using StreamReader reader = new(Console.OpenStandardInput(), new UTF8Encoding(false));
string input = await reader.ReadToEndAsync();

if (!AgentIdHook.TryBuildReply(input, out string? reply, out string? error))
{
    await Console.Error.WriteLineAsync(error);
    return 1;
}

await using Stream output = Console.OpenStandardOutput();
await output.WriteAsync(new UTF8Encoding(false).GetBytes(reply));
return 0;
