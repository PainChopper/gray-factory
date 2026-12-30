using GrayFactory.Tracking;
using GrayFactory.Tracking.Sqlite;

namespace GrayFactory.Board;

/// <summary>
/// Records the decision of the owner on a task. The attachments of a return are saved before the command runs, because
/// the return names them; if the command is rejected or anything fails, the files of this request are deleted.
/// If a newer version has upgraded the database, the answer is 503: this board can then only read it.
/// </summary>
internal sealed class TaskReviewer(CommandRunner runner, string runtimeRoot, TimeProvider timeProvider, ILogger<TaskReviewer> logger)
{
    private const string OwnerClient = "owner";
    private const int MaxFiles = 4;
    private const int MaxFileBytes = 5 * 1_048_576;

    public async Task<IResult> ReviewAsync(int taskId, ReviewRequest request)
    {
        try
        {
            switch (request.Decision)
            {
                case "accept":
                    return Answer(runner.Execute(new ChangeTaskState(null, taskId, TaskState.Done, OwnerClient)));
                case "return":
                    return await ReturnAsync(taskId, request.Note ?? string.Empty, request.Files ?? []);
                default:
                    return Refuse(RejectionCodes.InvalidArgument, "The decision is 'accept' or 'return'.");
            }
        }
        catch (DatabaseSchemaTooNewException exception)
        {
            logger.LogError(exception, "The review of task {TaskId} was not recorded.", taskId);
            return Results.Json(
                new { error = "The database was upgraded by a newer version of Gray Factory, so this board can only read it. Start the board of that version." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    private async Task<IResult> ReturnAsync(int taskId, string note, IReadOnlyList<ReviewFile?> files)
    {
        if (files.Count > MaxFiles)
        {
            return Refuse(RejectionCodes.InvalidArgument, $"At most {MaxFiles} files can be attached.");
        }

        if (files.Any(file => file is not { Name: not null, Content.Length: <= MaxFileBytes }))
        {
            return Refuse(RejectionCodes.InvalidArgument, $"Every file needs a name and a content of at most {MaxFileBytes} bytes.");
        }

        using ReviewAttachments attachments = new(runtimeRoot, taskId, timeProvider.GetLocalNow());
        foreach (ReviewFile? file in files)
        {
            await attachments.SaveAsync(file!.Name!, file.Content!);
        }

        CommandResult<TaskRecord> result = runner.Execute(new ReturnTask(null, taskId, note, attachments.Paths, OwnerClient));
        if (result.IsExecuted)
        {
            attachments.Keep();
        }

        return Answer(result);
    }

    private static IResult Answer(CommandResult<TaskRecord> result) => result.IsExecuted
        ? Results.Ok(new { taskId = result.Record.Id, state = ModelNames.ToText(result.Record.State) })
        : Refuse(result.RejectionCode!, result.Rejection!);

    private static IResult Refuse(string code, string reason) => Results.Json(
        new { code, error = reason },
        statusCode: code switch
        {
            RejectionCodes.NotFound => StatusCodes.Status404NotFound,
            RejectionCodes.InvalidTransition => StatusCodes.Status409Conflict,
            _ => StatusCodes.Status400BadRequest,
        });
}
