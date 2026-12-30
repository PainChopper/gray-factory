using GrayFactory.Tracking;
using ModelContextProtocol.Server;

namespace GrayFactory.Mcp.Server;

/// <summary>Builds the server options with the diagnostic, reading and lead tools registered.</summary>
public static class ServerOptions
{
    private const string LeadOnly = " Only the main chat of the lead can change tasks and tickets, and the project must have the Gray Factory hook connected: "
        + "a subagent, or a call the hook did not mark, is rejected with LEAD_REQUIRED.";
    private const string EmptyWithCode = " An empty items with a filled rejectionCode means the call was rejected, not that nothing was found.";

    public static McpServerOptions Create(string? sessionHash, ITrackingReader reader, CommandRunner runner, CallJournal journal)
    {
        ProbeTool probeTool = new(sessionHash);
        TrackingReadTools read = new(reader);
        TrackingLeadTools lead = new(sessionHash, runner);

        ToolCallFilter filter = new(sessionHash, journal);

        return new McpServerOptions
        {
            Filters = new() { Request = new() { CallToolFilters = [filter.Wrap] } },
            ServerInfo = new() { Name = "gray-factory-mcp", Version = "0.1.0" },
            ToolCollection =
            [
                McpServerTool.Create(
                    probeTool.Probe,
                    ReadingTool(
                        "probe",
                        "Reports the process ID, the client slug and SHA-256 session hash of this call (from the hook or, when the hook did not pass a client, from the startup CLAUDE_CODE_SESSION_ID), and the agent ID of this call as the hook set it (main for the main chat), or null if the hook did not run. Takes no arguments and changes nothing. Has no rejection codes.")),
                McpServerTool.Create(
                    read.ShowTicket,
                    ReadingTool("show_ticket", "Shows the ticket with the given number, for example T0049: role, name, state, outcome, file path, creator client and creator session hash. "
                        + "Rejections: INVALID_ARGUMENT (malformed number), NOT_FOUND.")),
                McpServerTool.Create(
                    read.ListTickets,
                    ReadingTool("list_tickets", "Lists tickets ordered by number. Both arguments are optional: without role, the tickets of all roles; "
                        + "without state, the tickets in NEW and IN_PROGRESS, that is, all that are not closed. "
                        + "Rejections: INVALID_ARGUMENT (unknown role or state)." + EmptyWithCode)),
                McpServerTool.Create(
                    read.SearchTickets,
                    ReadingTool("search_tickets", "Finds the tickets whose name contains a fragment, ignoring case, ordered by number. Rejections: INVALID_ARGUMENT (blank fragment)."
                        + EmptyWithCode)),
                McpServerTool.Create(
                    read.ListTaskTickets,
                    ReadingTool("list_task_tickets", "Lists all tickets of one task in any state, ordered by number. Rejections: NOT_FOUND (no such task)."
                        + EmptyWithCode)),
                McpServerTool.Create(
                    read.ShowTask,
                    ReadingTool("show_task", "Shows the task with the given number: title, description, external number, creator client and creator session hash, claiming client and claiming session hash, and state. "
                        + "links holds its links to other tasks as seen from this one: BLOCKED_BY (this task cannot be started until that one is closed), BLOCKS or RELATED, with the number, title and state of the other task. "
                        + "returns holds the remarks with which the owner returned the task from review, the newest first: note is the remark, and below it are the paths of the attached files, relative to RUNTIME_ROOT. "
                        + "Rejections: NOT_FOUND.")),
                McpServerTool.Create(
                    read.ListTasks,
                    ReadingTool("list_tasks", "Lists tasks ordered by number. The argument is optional: without state, the tasks that are not closed (any state except DONE and CANCELLED), "
                        + "so one call without arguments lists the open tasks. Descriptions and links are not listed, show_task has them. Rejections: INVALID_ARGUMENT (unknown state)."
                        + EmptyWithCode)),
                McpServerTool.Create(
                    lead.GetOrCreateTask,
                    ChangingTool(
                        "get_or_create_task",
                        "Returns the task with the given title, creating it in state NEW if there is none. "
                        + "First call list_tasks without arguments; if an open task already covers this work, use it instead of creating a new one. Only tasks that are not closed (any state except DONE and CANCELLED) are looked at: "
                        + "a closed task with the same title does not count, and a new task is created beside it. "
                        + "The external number and the description are stored only when the task is created; an existing task is returned as it is, "
                        + "and a filled notice says that the description of this call was not stored. "
                        + "Rejections: INVALID_ARGUMENT (no title, or an empty or too long description), LEAD_REQUIRED." + LeadOnly,
                        idempotent: true,
                        destructive: false)),
                McpServerTool.Create(
                    lead.ChangeTaskState,
                    ChangingTool(
                        "change_task_state",
                        "Moves a task to another state along an allowed transition. Moving a NEW task to IN_PROGRESS takes it into work and stores the client slug and session hash of this call in the task; "
                        + "a task that is already IN_PROGRESS cannot be taken again, and a NEW task cannot be started while a task that blocks it is not closed (DONE or CANCELLED). "
                        + "Rejections: INVALID_ARGUMENT (unknown state), NOT_FOUND, INVALID_TRANSITION (the answer carries the current task and lists the allowed states), "
                        + "BLOCKED_BY_TASK (the answer names the blocking tasks that are still open; the task stays NEW), LEAD_REQUIRED." + LeadOnly,
                        idempotent: false,
                        destructive: false)),
                McpServerTool.Create(
                    lead.RenameTask,
                    ChangingTool(
                        "rename_task",
                        "Changes the title of an existing task, in any state; nothing else about the task changes. Use it when the goal of the task has changed along the way "
                        + "(for example, a study has turned into a fix): rename this task instead of creating a new one. "
                        + "The title is trimmed and compared exactly; the same title again changes nothing. "
                        + "A task that is not closed cannot take the title of another task that is not closed. "
                        + "Rejections: INVALID_ARGUMENT (blank title, or the title is held by another task that is not closed; the answer names that task), NOT_FOUND, LEAD_REQUIRED." + LeadOnly,
                        idempotent: true,
                        destructive: true)),
                McpServerTool.Create(
                    lead.SetTaskDescription,
                    ChangingTool(
                        "set_task_description",
                        "Replaces the whole description of a task. First read the current text with show_task and send it back with your changes: lines you leave out are lost. "
                        + "The description says what the task is for, when it counts as done and what must not be touched. The state and the update time of the task do not change. "
                        + "Rejections: INVALID_ARGUMENT (empty text, more than 2000 characters, or a closed task: its description no longer changes), NOT_FOUND, LEAD_REQUIRED." + LeadOnly,
                        idempotent: true,
                        destructive: true)),
                McpServerTool.Create(
                    lead.LinkTasks,
                    ChangingTool(
                        "link_tasks",
                        "Links two tasks; read the arguments as a phrase: taskId 5, kind BLOCKS, otherTaskId 9 means that task 9 cannot be started until task 5 is DONE or CANCELLED. "
                        + "There is no BLOCKED_BY kind here: to record that a task waits for another one, give the blocking task first, as taskId. "
                        + "RELATED only shows that the tasks belong together and has no direction. The tasks may be in any state, and a link never changes a state. "
                        + "A pair of tasks has one link: the same link again changes nothing, and to replace a link, remove it first with unlink_tasks. The answer shows the first task with all its links. "
                        + "Rejections: INVALID_ARGUMENT (unknown kind, a task with itself, another link on this pair, or a cycle of blocking links; the answer names the link or the cycle), "
                        + "NOT_FOUND (no such task), LEAD_REQUIRED." + LeadOnly,
                        idempotent: true,
                        destructive: false)),
                McpServerTool.Create(
                    lead.UnlinkTasks,
                    ChangingTool(
                        "unlink_tasks",
                        "Removes the link between two tasks, whatever its kind; the order of the numbers does not matter. The answer shows the first task with the links it still has. "
                        + "Rejections: NOT_FOUND (no such task, or the tasks are not linked), LEAD_REQUIRED." + LeadOnly,
                        idempotent: true,
                        destructive: true)),
                McpServerTool.Create(
                    lead.GetOrCreateTicket,
                    ChangingTool(
                        "get_or_create_ticket",
                        "Returns the ticket with the given task and name, creating it in state NEW if there is none. Only tickets that are not closed (NEW or IN_PROGRESS) are looked at: "
                        + "a closed ticket with the same name does not count, and a new ticket is created beside it. "
                        + "The answer carries ticketPath, the full path of the ticket file relative to the runtime root: write the statement file there, "
                        + "then publish it with commit_ticket. "
                        + "Rejections: INVALID_ARGUMENT (unknown role, or an empty name or one with spaces, path separators or characters not allowed in a file name), "
                        + "ROLE_MISMATCH (the ticket with this task and name is addressed to another role), "
                        + "NOT_FOUND (no such task), LEAD_REQUIRED." + LeadOnly,
                        idempotent: true,
                        destructive: false)),
                McpServerTool.Create(
                    lead.CommitTicket,
                    ChangingTool(
                        "commit_ticket",
                        "Publishes the written statement of a NEW ticket: the ticket gets the file path and moves to IN_PROGRESS. "
                        + "The file must already exist under the runtime root at the ticketPath that get_or_create_ticket returned. "
                        + "Rejections: INVALID_ARGUMENT (malformed number, or a missing file; the explanation names the expected path), "
                        + "NOT_FOUND, INVALID_TRANSITION (the ticket is not NEW; the answer lists the allowed states), LEAD_REQUIRED." + LeadOnly,
                        idempotent: false,
                        destructive: false)),
                McpServerTool.Create(
                    lead.ChangeTicketState,
                    ChangingTool(
                        "change_ticket_state",
                        "Moves a ticket to another state along an allowed transition and optionally records its outcome. "
                        + "A NEW ticket is taken into work by commit_ticket. "
                        + "Rejections: INVALID_ARGUMENT (malformed number or unknown state), NOT_FOUND, INVALID_TRANSITION (the answer lists the allowed states), LEAD_REQUIRED." + LeadOnly,
                        idempotent: false,
                        destructive: false)),
            ],
        };
    }

    private static McpServerToolCreateOptions ReadingTool(string name, string description) =>
        new()
        {
            Name = name,
            Description = description,
            ReadOnly = true,
            OpenWorld = false,
            UseStructuredContent = true,
        };

    // Destructive: the call replaces or removes a value, and no tool brings the earlier one back, although the journal of
    // the database keeps it. Otherwise the tool only adds or moves a state.
    private static McpServerToolCreateOptions ChangingTool(string name, string description, bool idempotent, bool destructive) =>
        new()
        {
            Name = name,
            Description = description,
            ReadOnly = false,
            Destructive = destructive,
            Idempotent = idempotent,
            OpenWorld = false,
            UseStructuredContent = true,
        };
}
