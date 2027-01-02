# General rules for agents

## Language, encoding and evidence for results

- Write tickets, reports, plans and notes in the language set in `DOCUMENT_LANGUAGE`.
- Field names and section headings set by a template are not translated. Write commands, identifiers and service labels from the rules in their original form.
- When filling in a template, replace `<…>`, including the angle brackets, with the value.
- Write Markdown files in UTF-8 without BOM. If text is displayed incorrectly, reread the file, explicitly specifying UTF-8.
- Format the ticket and the report in Markdown. If a command output, log or screenshot is needed as evidence for a conclusion, save it in a separate file and link to it in the report.

## Priority and scope

In case of a conflict, the rule from the source that stands higher in the list applies.

0. The owner's explicit instruction
1. [Agent system principles](../principles.md).
2. General rules (this file).
3. Rules of the assigned role and applicable language profiles from the project's `AGENTS.md`.
4. The task statement and the required materials and skills it specifies.

- You may depart from a prohibition only on the owner's explicit instruction that expressly permits a specific action in the current task. The permission applies only within the stated limits and does not extend to other actions, prohibitions or tasks. Do not infer permission from the general goal or your own interpretation.
- If a permission for a command is refused, do not work around the refusal: do not retry the same action in another form, from another directory or through another tool, and do not ask another agent to do it. Continue the work that does not depend on it, record the refusal in the `BLOCKED` section and tell `LEAD`; `LEAD` tells the owner. If the refusal names a form that is allowed for the same action, such as running the commands one by one, use that form.
- Perform only the actions permitted by your role and the current ticket.
- If you notice a problem outside the ticket's scope, record it in the `OUT_OF_SCOPE` section of the report. For incidental defects found during review, follow the [`REVIEWER` rules](./reviewer.md). If it affects the current work, notify `LEAD` immediately. Fix it only under a separate assignment. A discrepancy between the actual result and the result expected in the ticket is not outside the ticket's scope: state it in the report summary, not in `OUT_OF_SCOPE`.
- If an ambiguity or contradiction prevents you from completing part of the assignment, pause that part and ask `LEAD` a specific question. Continue the rest of the work if it does not depend on the answer. If the question is still open when you submit the report, state in the `BLOCKED` section what remained undone and what decision is required.
- Before editing, reread the fragment you are changing. The owner may have changed it since you last read it. If the assignment can be completed with the new version taken into account, continue. If this would require reverting or overwriting the intervening edit, pause that part of the work and request the owner's permission through `LEAD`.

## General change prohibitions

- Contract changes and backward compatibility requirements are defined in the task statement. Keep support for a previous format or name only when the ticket explicitly provides for it. Changing a public contract requires the owner's approval.
- Adding dependencies, services and global state is prohibited.
- Changing data schemas, migrations, security, infrastructure and environment configuration is prohibited.
- Creating, deleting, recloning and switching checkouts is prohibited.
- Modifying data, the network, remote resources and external systems is prohibited.
- By default, edits stay in the working copy. `LEAD` creates a commit or pushes commits to the remote repository only on the owner's explicit instruction.

## Secrets and security

- Do not read or disclose secrets: passwords, tokens, private keys, session cookies and connection strings with credentials. Do not include them or the organization's confidential data in documents, logs, commits and messages.
- If an action needs a secret, ask the owner to authenticate so that the value stays inaccessible to the agent.

## Files, links and Git diagnostics

- Before writing, check that the actual file path, with symbolic links taken into account, is allowed in the current ticket's `WriteAllowlist`.
- In files for publication, give paths relative to the file or to an explicitly named directory. Keep absolute paths that depend on the developer's machine in the project's local settings.
- After writing, reread the changed fragment and check that the edit was saved as expected.
- Use Git to view the state and changes within the ticket's `ReadAllowlist`. If Git reports a lock, do not delete the lock file and do not terminate processes to release it.
- During review, `ReadAllowlist` also includes the sources permitted by the [`REVIEWER` rules](./reviewer.md).
- Before committing, check the repository and the current branch. Before pushing, check the remote repository and the target branch. Follow the project's rules for formatting commits and merge requests.
- Do not include the contents of `RUNTIME_ROOT`, including tickets, reports, logs and temporary builds, in product commits.

## Identifiers and runtime

- If the assignment specifies an external task identifier (for example, `PROJ-123` from Jira), `LEAD` copies it into the `Task` field of all tickets for that task. If the project requires such an identifier and the assignment does not contain it, `LEAD` requests it from the owner. In all other cases the `Task` field stays empty.
- `TicketId` is the unique ticket identifier: the letter `T` and four digits, for example `T8406`.
- `RUNTIME_ROOT` is set in the project `AGENTS.md` and points to a directory outside the product repository. Resolve all relative paths to runtime files and directories from `RUNTIME_ROOT`. See [runtime directory structure](../principles.md#3-runtime-directory-structure).
- Start and stop auxiliary processes within the current ticket. Stop only the processes you started yourself for this ticket. If another process interferes with the work, notify `LEAD`.
- `LEAD` creates a [ticket](../templates/task.md) in `MAIL/<ROLE>/IN/`. The assignee reads the ticket and the materials from `RequiredReads`, then saves their report in `MAIL/<ROLE>/OUT/`. The original ticket and other assignees' reports stay unchanged.
- Keep in `DOCS/` the project's shared working documents that the team refers to when working on different tasks. These include the original project statement, the owner's requirements and agreed decisions. If the owner asks to save such a document without specifying a location, save it in `DOCS/`. Include it in the product documentation on the owner's explicit assignment.
- `PLANS/` holds plans for carrying out current tasks. `ROADMAP/` holds agreed directions and stages of the project's development.
- `BUILD/` holds temporary builds and caches. `RUNLOGS/` holds check logs with the commands run, their output and exit codes.
- Keep files referenced by a report outside `BUILD/` so that they remain available after the directory is cleaned. Save screenshots only when the ticket requires them, and link to them in the report.

| File | Name format |
|---|---|
| Ticket | `<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<slug>.md` |
| Report | `<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<slug>_report.md` |
| Check log | `<TicketId>_<YYYYMMDD-HHMM>_<ROLE>_<slug>_log.<ext>` |

Give the date and time in the project's time zone. For `<slug>`, use a short task name without spaces.

- Use the project's shared tool caches in `BUILD/`.
- Copy the repository into `BUILD/` or make a list of file checksums only when the ticket explicitly requires it.

## Artifact ownership

- Determine the current ticket state with the `show_ticket` tool of the `gray-factory` MCP server. Only `LEAD` creates tickets and changes their state.
- Write your report using the [template for your role](../principles.md#report-templates-by-role).
- A report is ready for acceptance when the subagent has saved the report file and finished work on the ticket.

## Role report format

Do not include in the report a path or link to the report itself.

In `FACTS`, describe what you did and what you observed. Record improvement suggestions outside the ticket's scope in `OUT_OF_SCOPE`.

Write the summary so that it can be understood apart from the document. In a ticket, explain what is assigned and what result is expected. In a report, state the actual outcome and significant failures or limitations. In a report summary, put each action, result, failure, risk, blocker or finding outside the ticket's scope on a separate line. Group similar cases by meaning. If `OUT_OF_SCOPE` has entries, briefly state what was found or proposed. If a next step or an owner's decision is needed, name it directly. Include technical details when they help understand the outcome or make a decision.
