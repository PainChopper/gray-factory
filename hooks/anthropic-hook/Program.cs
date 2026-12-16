using System.Text;
using GrayFactory.Mcp.Hook;

string client = AgentIdHook.Client;
if (args.Length == 2 && args[0] == "--client" && args[1].Length > 0)
{
    client = args[1];
}
else if (args.Length != 0)
{
    await Console.Error.WriteLineAsync("Usage: GrayFactory.Mcp.Hook [--client <name>]; the name must not be empty.");
    return 1;
}

using StreamReader reader = new(Console.OpenStandardInput(), new UTF8Encoding(false));
string input = await reader.ReadToEndAsync();

if (!AgentIdHook.TryBuildReply(input, client, out string? reply, out string? error))
{
    await Console.Error.WriteLineAsync(error);
    return 1;
}

await using Stream output = Console.OpenStandardOutput();
await output.WriteAsync(new UTF8Encoding(false).GetBytes(reply));
return 0;
