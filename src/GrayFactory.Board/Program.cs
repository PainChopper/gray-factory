using GrayFactory.Board;
using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;

if (!BoardArguments.TryParse(args, out BoardArguments? arguments, out string? error))
{
    await Console.Error.WriteLineAsync(error);
    return 2;
}

SqliteTrackingStore store;
try
{
    store = SqliteTrackingStore.OpenExisting(arguments.DatabasePath);
}
catch (Exception exception) when (exception is DatabaseSchemaTooNewException or DatabaseSchemaTooOldException)
{
    await Console.Error.WriteLineAsync(exception.Message);
    return 2;
}
catch (Exception exception) when (exception is SqliteException or InvalidOperationException or IOException)
{
    await Console.Error.WriteLineAsync($"Cannot open the database '{arguments.DatabasePath}': {exception.Message}");
    return 2;
}

WebApplication app = BoardHost.Build(store, arguments.DatabasePath, arguments.RuntimeRoot, Path.Combine(AppContext.BaseDirectory, "wwwroot"), string.Create(System.Globalization.CultureInfo.InvariantCulture, $"http://127.0.0.1:{arguments.Port}"), TimeProvider.System);
await app.RunAsync();
return 0;
