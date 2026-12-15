using GrayFactory.Board;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

const string Url = "http://127.0.0.1:5180";

if (!BoardArguments.TryParse(args, out BoardArguments? arguments, out string? error))
{
    await Console.Error.WriteLineAsync(error);
    return 2;
}

SqliteTrackingStore store;
try
{
    store = SqliteTrackingStore.Open(arguments.DatabasePath);
}
catch (DatabaseSchemaTooNewException exception)
{
    await Console.Error.WriteLineAsync(exception.Message);
    return 2;
}
catch (Exception exception) when (exception is SqliteException or InvalidOperationException)
{
    await Console.Error.WriteLineAsync($"Cannot open the database '{arguments.DatabasePath}': {exception.Message}");
    return 2;
}

WebApplication app = BoardHost.Build(store, arguments.DatabasePath, Path.Combine(AppContext.BaseDirectory, "wwwroot"), Url, TimeProvider.System);
await app.RunAsync();
return 0;
