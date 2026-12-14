# Moving a project from `00_STATE.md` to the `gray-factory` server

This instruction is for `LEAD`. Carry it out once per project, on the owner's command. It moves the ticket index from the file `RUNTIME_ROOT/00_STATE.md` into the database of the `gray-factory` MCP server. Ticket numbers are kept, and new tickets continue the numbering.

During the move you have no tools of the server: they appear only in a session started after the project has its `.mcp.json`. Do the move with file tools and the shell. Do not open the database file `state.db` yourself, neither to read nor to write.

## Before you start

- The owner names the directory of the published server. It holds `GrayFactory.Mcp.Server.exe`.
- If `RUNTIME_ROOT/state.db` already exists, the project has been moved: stop and tell the owner.
- If `RUNTIME_ROOT/00_STATE.md` does not exist, there is nothing to move: stop and tell the owner.
- Do not issue tickets and do not launch subagents until the move is finished and a new session has checked it.

## Steps

1. Create the file `.mcp.json` in the project directory, next to `AGENTS.md`. Use absolute paths with forward slashes:

   ```json
   {
     "mcpServers": {
       "gray-factory": {
         "command": "<server directory>/GrayFactory.Mcp.Server.exe",
         "args": ["--runtime-root", "<absolute path of RUNTIME_ROOT>"]
       }
     }
   }
   ```

   The file holds paths of this machine. If the project directory is a Git repository, add the line `.mcp.json` to `.git/info/exclude` and check that `git status` does not show the file. Do not commit it.

2. Load the index. Run in the shell:

   ```text
   <server directory>/GrayFactory.Mcp.Server.exe --runtime-root <absolute path of RUNTIME_ROOT> --import-index <absolute path of RUNTIME_ROOT>/00_STATE.md
   ```

   - Exit code 0: the index is loaded. The output names the number of tickets, the highest number and the number of the next ticket.
   - Exit code 1: nothing is loaded. The output lists every problem line with its line number.
   - Exit code 2: the command itself is wrong. Read the message and fix the command.

3. If the import was rejected, do not change `00_STATE.md`. Copy it to `RUNTIME_ROOT/BUILD/00_STATE.import.md` and work on the copy.
   - A line whose role the server does not accept: the server keeps tickets only for `ANALYST`, `CODER`, `TESTER` and `REVIEWER`. Remove such lines from the copy and list them in your report.
   - Any other problem: do not guess a fix. Stop, show the owner the list of problem lines and wait for a decision.

   Run the import again with `--import-index` pointing at the copy. The import always loads everything or nothing, so a rejected run leaves the database empty.

4. Move `RUNTIME_ROOT/00_STATE.md` to `RUNTIME_ROOT/ARCHIVE/00_STATE.md` without changing it. It stays as the history, including the lines you left out of the copy.

5. Search the project's own documents in `RUNTIME_ROOT` and the project's `AGENTS.md` for instructions that send agents to `00_STATE.md`. Do not edit them. List each place with the file and the line in your report.

6. Do not delete anything. If you see files that look like leftovers of the old way of working, list them in your report and let the owner decide.

## Report to the owner

- How many tickets were loaded, the highest number and the number of the next ticket.
- The lines you left out of the import, each with its ticket number and the reason.
- The tickets from the `Active` section of the old index: they are the open tickets the new session must see.
- The places that still send agents to `00_STATE.md`.
- Where the old index is now.
- Ask the owner to start a new session in the project: only a new session gets the tools of the server.

## Check in the new session

The first `LEAD` session started after the move checks it before any other work.

1. Call `probe`. The answer must have `agentId` = `main`. If `agentId` is `null`, the hook of the server is not connected in the owner's Claude Code settings: tell the owner and stop.
2. Call `list_tickets` without arguments. Compare the tickets with the `Active` section of `RUNTIME_ROOT/ARCHIVE/00_STATE.md`: the same tickets in the same states.
3. If the tools of the server are missing, tell the owner and stop. Do not open `state.db` yourself.
4. Tell the owner the result of the check. From this point keep tickets by the [`LEAD` rules](../rules/lead.md#state-lifecycle).
