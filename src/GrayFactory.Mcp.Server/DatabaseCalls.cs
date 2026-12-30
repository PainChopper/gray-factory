using GrayFactory.Tracking.Sqlite;
using Microsoft.Data.Sqlite;
using ModelContextProtocol;

namespace GrayFactory.Mcp.Server;

/// <summary>Turns a failure of the database into a tool error, so the caller sees what failed instead of a generic message.</summary>
internal static class DatabaseCalls
{
    public static TResult Run<TResult>(Func<TResult> call)
    {
        try
        {
            return call();
        }
        catch (SqliteException exception)
        {
            throw new McpException($"The tracking database failed the call: {exception.Message}", exception);
        }
        catch (DatabaseSchemaTooNewException exception)
        {
            throw new McpException(exception.Message, exception);
        }
    }
}
