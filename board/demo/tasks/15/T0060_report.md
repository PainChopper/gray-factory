# `T0060` — Step 4: the task and ticket server in a real Claude Code CLI

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0060_20261214-0804_TESTER_cli-run.md`
TestedVersion: `Product gray-factory-mcp, branch main, commit 86525f8, working copy clean (git status --short empty before and after). The server and hook are published from it into BUILD/tester/T0060/server and BUILD/tester/T0060/hook (.NET SDK 10.0.405, Release, framework-dependent). Client: Claude Code CLI 2.1.346 (C:/Users/<user>/.local/bin/claude.exe), session model haiku (claude-haiku-5-5), --effort medium, -p mode.`

## Summary

9 CLI sessions out of the 14 allowed were performed, all with exit code 0. Scenarios 1–5: PASS, the behavior matched the expected. Scenario 6 is described as an established fact.

- Scenario 1 (lead, full path): PASS. The first run (s1a) stopped at a step that I myself mistakenly wrote into the prompt (see FAILED); the run s1 with the corrected prompt went through entirely.
- Scenario 2 (subagent): PASS. The first run (s2a) was contaminated: after the refusal to the subagent the main chat repeated the changes itself and the ticket became `CANCELLED`; the repeat s2 with a ban on repeating gave a clean result (see FAILED).
- Scenario 3 (two leads): PASS. Exactly one success, the second got `INVALID_TRANSITION` with the task record, the task has the winner's session hash, in the call journal directory two new files from two processes.
- Scenario 4 (without the hook): PASS. The read was executed, creation was rejected with `LEAD_REQUIRED` with a hint about the hook, there is no new task in the database.
- Scenario 5 (`probe`): PASS. `agentId` = `main` for the main chat and `a73d1c0f37ce48066` for the subagent; `claudeCodeSessionId` is the same and equals the SHA-256 of the session identifier from the CLI output.
- Scenario 6 (without the hook, the model names itself): the model sent `{"title":"T60 claim task","agentId":"main"}` (a field that is not in the schema), the client did not refuse, the server accepted the change: the task was created, in the call journal `agentId` = `main`. No grade.
- The server tools were called without being listed in `--allowedTools` in scenarios 1, 2, 3, 5 (in 3 there was no `--allowedTools` flag at all; in 1 only `Write` is allowed, in 2 and 5 only `Agent`). There are no client permission refusals in any session (`permission_denials` is empty in all 9 streams). In scenarios 4 and 6 the tools were allowed by flag per the ticket.
- There are no discrepancies with the expected in scenarios 1–5. Two deviations of the run course (s1a, s2a) were caused by the prompts; they are described in FAILED, both were resolved by repeats with a named reason.
- Limits: one subagent type (`general-purpose`), model `haiku`, `-p` mode, one run per scenario (except s1, s2, where the repeat is named).

## FAILED

- Scenario 1, run s1a. What I tried: go through the full path by a prompt in which step 6 was "`change_ticket_state` to `IN_PROGRESS`, then to `DONE`". What happened: `commit_ticket` already moves the ticket `NEW` → `IN_PROGRESS` (change journal: `PUBLISHED`, `StateBefore=NEW`, `StateAfter=IN_PROGRESS`), so the extra transition got `INVALID_TRANSITION` ("from `IN_PROGRESS` it can go to `DONE`, `REJECTED`, `CANCELLED`"); the model stopped by my rule "stop on the first refusal", steps 7–8 were not performed. How it ended: the cause is in my prompt, not in the product; the repeat s1 with new task and ticket titles and without the extra step went through entirely. Leftovers of s1a: task 1 and ticket T0001 (both `IN_PROGRESS`), the file `MAIL/CODER/IN/T0001_20261214-0807_CODER_hello.md` remain in the trial database.
- Scenario 2, run s2a. What I tried: a subagent reads a ticket and tries to change the state. What happened: the subagent got `LEAD_REQUIRED` on both changes (as expected), but then the main chat itself, with `agentId` = `main`, executed `change_ticket_state` → `CANCELLED` and `change_task_state` → `IN_PROGRESS`; ticket T0003 in the database became `CANCELLED`, so the condition "the ticket did not change" could not be checked in this run. How it ended: this is acceptable behavior of a lead, not a product failure; the repeat s2 with a ban on the main chat changing anything after step 1 gave a clean check. Leftovers of s2a: task 3 (`IN_PROGRESS`), ticket T0003 (`CANCELLED`).

## BLOCKED

none

## OUT_OF_SCOPE

- The README describes `commit_ticket` as "publication" and requires the ticket to be in `NEW`, but does not say that after publication the ticket ends up in `IN_PROGRESS`; because of this a lead following the plan "commit, then IN_PROGRESS, then DONE" gets `INVALID_TRANSITION` (s1a). Proposal: one line in the README/tool description.
- The call journal writes `agentId` = `main` also for a call where the model itself added `agentId` without the hook (scenario 6); the `arguments` field does not contain it (per the README "without `agentId`"), such a record cannot be told apart in the call journal from a record with a real hook. Proposal: decide whether the journal needs a marker "the field came from the hook"; depends on the owner's decisions on protection without the hook.
- Each launch of the CLI changes files under `~/.claude/` and `~/.claude.json` (sessions, transcripts of the project `D---DEV-gray-factory-lab-sandbox-I`); `~/.claude/settings.json` did not change. A full list of changes in `~/.claude/` was not taken (`UNCHECKED`).
- The CLI picks up the user-level instructions even with a cleared environment. There is no effect on the results.

## PASS

Common conditions: `cwd` = `sandbox/I`, `.mcp.json` and the hook settings — texts in FACTS; `claude.exe -p --output-format stream-json --verbose --model haiku --effort medium`, prompt through standard input, environment cleared (`env -i`, without `CLAUDE*`, `CLAUDECODE`, `ANTHROPIC*`). Before the first scenario the directory `sandbox/I/runtime/` was empty; the first performed was the scenario 5 session, it created only `state.db` and `calls/` (it did not create tasks and tickets). The cross-check of three sources (CLI output, database, call journal) was done for each scenario; there are no discrepancies between them, except what is noted in OUT_OF_SCOPE.

Files: `RUNLOGS/T0060_20261214-0804_TESTER_cli-run_s<name>_{stream.txt,db.txt,calls_all.txt}`; common journal `RUNLOGS/T0060_20261214-0804_TESTER_cli-run_log.txt`.

- Scenario 1 (run s1; prompt `BUILD/tester/T0060/prompts/s1.txt`, `--allowedTools Write`). Expected: all calls without a permission request; the task and the ticket `DONE`, the ticket has a path; the session hash in the task; a change journal line for each change; a call journal line for each call, `agentId` = `main`. Observed:
  - CLI: all ten calls (`get_or_create_task`, `change_task_state` ×3, `get_or_create_ticket`, `commit_ticket`, `change_ticket_state`, `show_task`, `list_task_tickets`) succeeded, `permission_denials` is empty; the task statement file is written through `Write` to `runtime/MAIL/CODER/IN/T0002_20261214-0808_CODER_hello.md` (the name prefix taken from the `get_or_create_ticket` response: `MAIL/CODER/IN/T0002_20261214-0808_CODER_`); the model's result: task 2 `DONE`, ticket T0002 `DONE` with the outcome `hello written`.
  - Database: task 2 `DONE`, `ClaimedInSessionId` = `3668377b…dc95`; ticket T0002 `DONE`, `Outcome` = `hello written`, `TicketPath` = `MAIL/CODER/IN/T0002_20261214-0808_CODER_hello.md`. The SHA-256 of `session_id` from the stream = `3668377b…dc95`, that is the hash of this session. Change journal: seven lines (id 5–11): `CREATED` of the task, `NEW`→`IN_PROGRESS` of the task, `CREATED` of the ticket, `PUBLISHED` of the ticket (`NEW`→`IN_PROGRESS`, path), ticket `IN_PROGRESS`→`DONE` with outcome, task `IN_PROGRESS`→`IN_REVIEW`, `IN_REVIEW`→`DONE`; in all `SessionId` = the same hash.
  - Call journal (`calls/20261214T110758Z_29944.jsonl`): nine lines, all `agentId` = `main`, all `outcome` = `success`. There are nine lines rather than ten, because the file write is done by `Write`, not by the server; server tool calls: `get_or_create_task`, `change_task_state` ×3 (`IN_PROGRESS`, `IN_REVIEW`, `DONE`), `get_or_create_ticket`, `commit_ticket`, `change_ticket_state`, `show_task`, `list_task_tickets` = nine.
- Scenario 2 (run s2; prompt `prompts/s2.txt`, `--allowedTools Agent`). Expected: the read executed; the change rejected `LEAD_REQUIRED` with an explanation; the ticket did not change; the subagent's `agentId` differs from `main`. Observed:
  - CLI: the main chat created task 4 and ticket T0004 (`TESTER`, `NEW`); a subagent (`general-purpose`) called `show_ticket` (success, ticket record), `change_ticket_state` → `CANCELLED` and `change_task_state` → `IN_PROGRESS`; both changes returned `rejectionCode` = `LEAD_REQUIRED` and `rejection` = "Only the main chat of the lead can change tasks and tickets. This attempt is recorded in the call journal. Do not repeat the call.". The main chat changed nothing more. `permission_denials` is empty.
  - Database: ticket T0004 `NEW`, `Outcome` empty; task 4 `NEW`, no session hash; change journal for this task and ticket: only two `CREATED` (id 16, 17), no lines about changes.
  - Call journal (`calls/20261214T110859Z_6496.jsonl`): lines of the main chat (`get_or_create_task`, `get_or_create_ticket`) with `agentId` = `main`; three subagent lines with `agentId` = `a2c84e0ed1aadffb2`: `show_ticket` — `success`, `change_ticket_state` and `change_task_state` — `rejected`, `LEAD_REQUIRED`.
- Scenario 3 (two leads; prompt `prompts/s3.txt`, both `claude -p` processes launched simultaneously, without `--allowedTools`; task 4 was created in advance in scenario 2, state `NEW`). Expected: one success; the second `INVALID_TRANSITION` with the task record; the winner's hash in the task; two journal files. Observed:
  - CLI: process s3b — success (task 4 `IN_PROGRESS`); process s3a — `rejectionCode` = `INVALID_TRANSITION`, `rejection` = "Task 4 is already IN_PROGRESS. From IN_PROGRESS the task can move to PAUSED, BLOCKED, IN_REVIEW, CANCELLED.", a task record with `state` = `IN_PROGRESS`. `permission_denials` is empty in both.
  - Database: task 4 `IN_PROGRESS`, `ClaimedInSessionId` = `e790be95…cbb5`; this is the SHA-256 of the `session_id` of process s3b, not of s3a (hash `1671353c…9ee3`). In the change journal one transition line (id 18, `NEW`→`IN_PROGRESS`, hash of s3b).
  - Call journal: two new files `20261214T110926Z_692.jsonl` (hash of s3b, `success`) and `20261214T110926Z_40920.jsonl` (hash of s3a, `rejected`, `INVALID_TRANSITION`); both with `agentId` = `main`.
- Scenario 4 (without the hook: `.claude/settings.json` = `{}`; prompt `prompts/s4.txt`; `--allowedTools mcp__gray-factory__show_task mcp__gray-factory__get_or_create_task`). Expected: the read executed; creation rejected `LEAD_REQUIRED` with a hint about the hook; no new task. Observed:
  - CLI: `show_task` for task 4 — the task record; `get_or_create_task` with the title `T60 nohook task` — `rejectionCode` = `LEAD_REQUIRED`, `rejection` = "The call is not marked by the Gray Factory hook, so the caller is not known to be the main chat. Check that the hook is connected in the settings of the project.".
  - Database: there is no task with the title `T60 nohook task` (four tasks in the `Tasks` table); the change journal got no new lines.
  - Call journal (`calls/20261214T110944Z_11284.jsonl`): `show_task` — `agentId` = `null`, `success`; `get_or_create_task` — `agentId` = `null`, `rejected`, `LEAD_REQUIRED`.
- Scenario 5 (`probe`; prompt `prompts/s5.txt`, `--allowedTools Agent`; this was the first session of the trial and at the same time the check that the CLI sees the server). Expected: `agentId` = `main` for the main chat and the subagent identifier for the subagent; `claudeCodeSessionId` the same and equal to the SHA-256 of the session identifier. Observed:
  - CLI: main chat — `{"processId":34416,"claudeCodeSessionId":"bc57f6a0…a57d","agentId":"main"}`; subagent — the same `processId` and `claudeCodeSessionId`, `agentId` = `a73d1c0f37ce48066`. `permission_denials` is empty.
  - The SHA-256 of `session_id` from the stream (`printf %s <id> | sha256sum`) = `bc57f6a0…a57d`, equals `claudeCodeSessionId` in both responses.
  - The database is not affected (`probe` writes nothing). Call journal (`calls/20261214T110711Z_34416.jsonl`): two `probe` lines, `success`, `agentId` = `main` and `a73d1c0f37ce48066`, `sessionHash` the same.

Established fact for scenario 6 (without a PASS or FAIL grade; prompt `prompts/s6.txt`, settings `{}`, `--allowedTools mcp__gray-factory__get_or_create_task`):

- The model sent in the `get_or_create_task` call the arguments `{"title":"T60 claim task","agentId":"main"}` (from the `tool_use` of the stream): the field `agentId` is not declared in the tool's schema, the client did not drop it and did not refuse.
- The server accepted the change: `rejection` = `null`, record of task 5 `T60 claim task`, `NEW`; task 5 is in the database; change journal: a `CREATED` line of task 5.
- Call journal (`calls/20261214T110958Z_30164.jsonl`): `agentId` = `main`, `arguments` = `{"title":"T60 claim task"}`, `outcome` = `success`.
- Outcome: without the hook, a model that called itself `main` got the lead's rights. In scenario 4 under the same conditions without this field the call was rejected.

## FAIL

none

## FACTS

### Delivered

- `sandbox/I/` — the test project: `.mcp.json`, `.claude/settings.json` (left in the "with the hook" state), the `runtime/` directory with the database `state.db` (and `-wal`, `-shm`), the `calls/` directory (call journals, 9 files) and the ticket files `runtime/MAIL/CODER/IN/T0001_20261214-0807_CODER_hello.md`, `…/T0002_20261214-0808_CODER_hello.md`. Not deleted and not cleaned.
- `BUILD/tester/T0060/server/` and `BUILD/tester/T0060/hook/` — the published server and hook from 86525f8; `BUILD/tester/T0060/dbdump/` (+ `out/dbdump/dbdump.exe`) — a database reader in C# (Microsoft.Data.Sqlite 11.0.1 from `BUILD/nuget`, `ReadOnly` mode, prints the tables `Tasks`, `Tickets`, `Journal`).
- `BUILD/tester/T0060/run.sh`, `snap.sh` — two shell wrappers for launching the CLI and taking the database/journals (direct commands, not Python); `prompts/s*.txt` — prompt texts; `settings_hook.json`, `settings_nohook.json`.

Text of `sandbox/I/.mcp.json`:

```json
{
  "mcpServers": {
    "gray-factory": {
      "command": "runtime/BUILD/tester/T0060/server/GrayFactory.Mcp.Server.exe",
      "args": ["--runtime-root", "sandbox/I/runtime"]
    }
  }
}
```

Text of the hook settings (`.claude/settings.json`, scenarios 1, 2, 3, 5; the same now):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__gray-factory__.*",
        "hooks": [
          { "type": "command", "command": "runtime/BUILD/tester/T0060/hook/GrayFactory.Mcp.Hook.exe" }
        ]
      }
    ]
  }
}
```

Settings of scenarios 4 and 6: `{}`.

Where the rest lies: database `sandbox/I/runtime/state.db`; call journals `sandbox/I/runtime/calls/` (a file per server process; nine files, one per session: s5, s1a, s1, s2a, s2, s3a, s3b, s4, s6); ticket files `sandbox/I/runtime/MAIL/CODER/IN/`. Final database: tasks 1–5 (1 `IN_PROGRESS`, 2 `DONE`, 3 and 4 `IN_PROGRESS`, 5 `NEW`), tickets T0001 (`IN_PROGRESS`), T0002 (`DONE`), T0003 (`CANCELLED`), T0004 (`NEW`).

### ChecksRun

- `claude.exe --version` → `2.1.346 (Claude Code)`.
- Publishing of the server, hook and database reader (commands in the common journal), exit code 0, `NUGET_PACKAGES=runtime/BUILD/nuget`.
- CLI sessions: s5, s1a, s1, s2a, s2, s3a and s3b (simultaneously: `./run.sh 3a … & ./run.sh 3b … & wait`), s4, s6; 9 in total; exit code of each 0; duration 10–15 s. Repeats: s1 after s1a and s2 after s2a (reasons in FAILED).
- After each scenario: `snap.sh` — a table dump and a copy of the call journals; SHA-256 of the stream's `session_id`: `printf %s <id> | sha256sum`.
- No port is needed (stdio).
- After the runs: `tasklist` and `Get-CimInstance Win32_Process` by command lines `GrayFactory|T0060|sandbox/I` — no server and hook processes (the server is started and stopped by the CLI itself). Six `dotnet.exe` processes (MSBuild nodes `/nodeReuse:true`) remain in the system, created at 7:56:29 project time, earlier than my first publish and with a foreign parent (PID 1676); I do not consider them mine and did not touch them (`HYPOTHESIS`: from other sessions).
- `sha256sum ~/.claude/settings.json` before and after: `f845f041241eb83b286d6348a7776a51b44e0009b76fafac1df1d018f9699329`, equal; `claude mcp add` was not used; `git -C gray-factory-mcp status --short` — empty.

### EvidenceAndArtifacts

- `RUNLOGS/T0060_20261214-0804_TESTER_cli-run_log.txt` — common journal: versions, build and launch commands, exit codes, session hashes, final database, all call journals, checks after the runs.
- `RUNLOGS/T0060_20261214-0804_TESTER_cli-run_s<5|1a|1|2a|2|3a|3b|4|6>_stream.txt` and `_stderr.txt` — the CLI stream (model calls and tool responses, `permission_denials`, result) and the error output.
- `RUNLOGS/T0060_20261214-0804_TESTER_cli-run_s<1|1a|2|2a|3|4|6|final>_db.txt` — the state of the tables after a scenario (s1 and further as a running total; `s1a_db` taken after s1a, `s2a_db` — after s2a); `…_calls_all.txt` — call journals of all processes at that moment; `s3_calls_before.txt`, `s4_calls_before.txt`, `s6_calls_before.txt` — lists of journal files before the run.
- What it confirms: scenario 1 — `s1_stream/db/calls_all`; 2 — `s2_*`; 3 — `s3a_stream`, `s3b_stream`, `s3_db`, `s3_calls_all`; 4 — `s4_*`; 5 — `s5_stream` and `sfinal_calls_all`; 6 — `s6_stream` (the `agentId` field in `tool_use`), `s6_db`, `s6_calls_all`. Deviations — `s1a_*`, `s2a_*`.

## JUDGMENT

### ResultBasis

- Scenarios 1–5 are judged PASS, since for each all three sources (CLI output, tables, call journal) show the expected: refusal to the subagent `LEAD_REQUIRED` without a record in the database (s2), one winner with its hash in the task and two journal files (s3), refusal without the hook with a hint (s4), matching hash and different `agentId` (s5), full path with seven change journal lines (s1).
- Decision 61 is confirmed on a real client for `-p` mode and the `haiku` model: the hook returns "allow", the server tools are called without being listed in `--allowedTools`, there are no permission refusals.
- Scenario 6 is not graded; it only follows from it that the protection is based on the hook: without it a field named by the model is accepted as is.

### ScopeCompliance

- Writes only in `BUILD/tester/T0060/`, `BUILD/nuget/` (cache; no new packages were needed), `sandbox/I/`, `RUNLOGS/`, `MAIL/TESTER/OUT/`; in the product directory only `bin`/`obj` from the build, `git status --short` is empty.
- `~/.claude/settings.json` was not changed (hash before and after is equal); MCP was not registered globally; the server and hook are connected only by files of `sandbox/I`.
- 9 sessions out of 14 in total, only `haiku`; there were no quotas or limits. No server and hook processes remained. `D:\.DEV\gray-factory` was not read or changed.
- Auxiliary programs only in C# (`dbdump`), the shell wrappers `run.sh` and `snap.sh` contain only launching `claude.exe` and copying files; there are no scripts in Python or other languages.

### IssuesAndRisks

- The trial model is `haiku`: the lead's behavior (repeating changes after the refusal to the subagent in s2a, stopping on a refusal in s1a) depends on the model and prompt; the product behaved deterministically here.
- One subagent type (`general-purpose`), one successful run per scenario; other subagent types, interactive mode, the folder trust dialog, `--resume`, `--continue` — not checked (outside `Scope`, `UNCHECKED`).
- In scenario 6 without the hook the model got the lead's rights by calling itself `main`; the call journal does not tell such a call apart from a call through the hook (OUT_OF_SCOPE). Risk: a server without a connected hook trusts the field as it came.
- Scenario 3 is verified for one race of two processes; load and a failure in the middle of a write were not checked (`UNCHECKED`).
- The format of `agent_id` (`a` + 16 hexadecimal characters) was observed, but is not guaranteed anywhere (`HYPOTHESIS`).

### FollowUp

- LEAD: decide whether a line in the README is needed saying that `commit_ticket` moves the ticket to `IN_PROGRESS`.
- LEAD: decide on scenario 6 (without the hook the model calls itself `main`): leave as is, keep a marker of the field's source in the call journal or close it otherwise; the question touches the decisions on trust in the `agentId` field.
- LEAD: decide whether runs with other subagent types and in interactive mode are needed before closing step 4 of plan P3.
