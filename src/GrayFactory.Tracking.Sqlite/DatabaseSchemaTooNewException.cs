namespace GrayFactory.Tracking.Sqlite;

/// <summary>
/// The database has schema scripts applied that this build does not know: a newer version of the server has upgraded
/// it. This version does not open it and, if it had it open before the upgrade, only reads it; the session has to be
/// restarted to run the newer server.
/// </summary>
public sealed class DatabaseSchemaTooNewException(string databasePath, IReadOnlyList<string> unknownScripts)
    : Exception(
        $"The database '{databasePath}' has a newer schema than this server knows: it has the schema scripts "
        + $"{string.Join(", ", unknownScripts)} applied. A newer version of the server has upgraded it; restart the session to use that version.");
