using System.Globalization;
using System.Text;
using GrayFactory.Tracking;

namespace GrayFactory.Mcp.Server;

/// <summary>
/// The one-time import mode of the server, <c>--import-index</c>: loads the old ticket index into the database, prints
/// the outcome and ends without starting the protocol. Exit code 0: loaded; 1: the index was rejected and nothing was
/// stored; 2: the index file could not be read.
/// </summary>
public static class IndexImportRun
{
    public static int Run(ServerArguments arguments, ITrackingStore store, TimeProvider timeProvider, TextWriter output, TextWriter error)
    {
        string indexText;
        try
        {
            indexText = File.ReadAllText(arguments.ImportIndexPath!, Encoding.UTF8);
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
            error.WriteLine($"Cannot read the index '{arguments.ImportIndexPath}': {exception.Message}");
            return 2;
        }

        IndexImportResult result = new TicketIndexImporter(store, timeProvider, arguments.RuntimeRoot).Import(indexText);
        if (!result.IsImported)
        {
            error.WriteLine(string.Create(CultureInfo.InvariantCulture, $"The index was not imported and nothing was stored: {result.Problems.Count} problem(s)."));
            foreach (IndexProblem problem in result.Problems)
            {
                error.WriteLine(problem);
            }

            return 1;
        }

        output.WriteLine(string.Create(
            CultureInfo.InvariantCulture,
            $"Imported {result.Imported} tickets. The highest number is {TicketRecord.FormatTicketId(result.HighestNumber)}; the next ticket will be {TicketRecord.FormatTicketId(result.HighestNumber + 1)}."));
        if (result.TicketsWithTask.Count > 0)
        {
            output.WriteLine(string.Create(
                CultureInfo.InvariantCulture,
                $"{result.TicketsWithTask.Count} records named a task; the tickets were stored without it: {string.Join(", ", result.TicketsWithTask)}."));
        }

        return 0;
    }
}
