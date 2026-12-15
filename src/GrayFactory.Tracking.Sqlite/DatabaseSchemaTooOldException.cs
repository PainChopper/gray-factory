namespace GrayFactory.Tracking.Sqlite;

/// <summary>
/// The database is missing schema scripts required by this build: an older schema has not yet been upgraded by the
/// MCP server.
/// </summary>
public sealed class DatabaseSchemaTooOldException(string databasePath, IReadOnlyList<string> missingScripts)
    : Exception(
        missingScripts.Count == 0
            ? $"The database '{databasePath}' has an older or uninitialized schema (SchemaVersions is missing). Start the Gray Factory MCP server to initialize or upgrade the database."
            : $"The database '{databasePath}' has an older schema than this build requires: it is missing the schema scripts "
              + $"{string.Join(", ", missingScripts)}. Start the Gray Factory MCP server to upgrade the database.");
