# `T0166` — Acceptance from the board: write, journal, note and rules

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0166_20261223-0131_ANALYST_board-acceptance-server.md`

The paths `src/`, `board/`, `tests/`, `README.md` are relative to `gray-factory-mcp/`, commit `0a30a7f`. `lead.md` is `gray-factory/rules/lead.md`, commit `c34856c`.

## Summary

No migration is needed, the MCP server does not need changing. The core (one new command), the board host, the page and `lead.md` change.

- **Recommendation:** the host writes to the database itself through `CommandRunner`. The note is appended to the end of the task description in one transaction with the return. The lead reads it through `show_task`, which is already in `server-0005`.
- **Journal:** mark the owner's decision with client `owner` without a session hash. One reserved hash, as decided on 14.12, is not enough now: the board would not show the owner and would falsely mark a session change (checked).
- **The lead does not learn about the decision by itself.** It will see it only when the owner writes to it in the chat. After a return from the board, work will not start without this.
- **Protection:** the request body is JSON only, plus a list of allowed host names. Checked in Edge: a foreign page could not trigger a write.
- **A hole today:** the current board answers a request with a foreign host name, that is, under DNS rebinding a foreign page can read it. The same setting closes this.
- **Open tickets:** the core accepts a task even with them. I propose to warn but not to forbid; `T0167` proposes to forbid.
- `DONE` cannot be undone: an accidental acceptance cannot be corrected.
- The `lead.md` fixes are ready: one replacement and one new item.
- Not checked: the return command and the page exist only as a design.

The owner needs to decide seven questions, they are in `FollowUp`.

## FAILED

- The first run of my trial failed: there was no `e_sqlite3.dll` library next to it. I copied it into my folder, the repeat passed.
- The first build of the trial did not pass the analyzer rule `CA1852`. Fixed in my file.

## BLOCKED

none

## OUT_OF_SCOPE

- The board already accepts any `Host` header: a `GET` with `Host: evil.example` got 200. Under DNS rebinding a foreign page can read tasks, tickets and reports. The `AllowedHosts` line should be added even if there are no buttons.
- The board can be embedded in a foreign page via `iframe` and the owner can be made to click. One header `Content-Security-Policy: frame-ancestors 'none'` closes this. I do not include it in the first version: choosing a task and two clicks are needed. Embedding was not checked (`UNCHECKED`).

## CONCLUSIVE

### 1. The simplest working variant as a whole

1. The owner opens a task in `IN_REVIEW` and presses "Accept" or "Return with a note".
2. The page sends `POST /api/tasks/{taskId}/review` with JSON `{"decision":"accept"}` or `{"decision":"return","note":"…"}`.
3. Acceptance: the host executes the existing `ChangeTaskState(null, taskId, Done, "owner")`.
4. Return: the host executes a new core command `ReturnTask`. In one transaction it checks that the task is in `IN_REVIEW`, moves it to `IN_PROGRESS`, appends the note to the description and writes a journal row.
5. The host answers 200 with the task or a refusal: `INVALID_TRANSITION` — 409, `NOT_FOUND` — 404, `INVALID_ARGUMENT` — 400.
6. The owner writes any word to the lead in the chat. By the new rule the lead calls `show_task` and sees `state` and the note at the end of `description`.

How the note looks in the description:

```text
<previous description>

Returned by the owner, 2026-12-23 14:05: <note>
```

Files:

| File | What changes |
|---|---|
| `src/GrayFactory.Tracking/Commands/ReturnTask.cs` | new command |
| `src/GrayFactory.Board/BoardHost.cs` | `ITrackingStore` instead of `ITrackingReader`, `CommandRunner`, route, `AllowedHosts` |
| `src/GrayFactory.Board/ReviewRequest.cs` | new record of the request body |
| `board/src/api.ts`, `App.tsx`, `components/TaskDetail.tsx`, `styles.css` | request, buttons, form (the look is handled by `T0167`) |
| `board/src/clientActivity.ts`, `components/ClientIcon.tsx`, `styles.css` | name and icon of client `owner` |
| `tests/GrayFactory.Tracking.Tests/`, `tests/GrayFactory.Board.Tests/` | command, route, refusals, foreign requests |
| `README.md` | the board is no longer read only (line 7, the `Storage` section) |
| `gray-factory/rules/lead.md` | text below |

The board's `Program.cs` does not change: it already passes `SqliteTrackingStore` (`src/GrayFactory.Board/Program.cs:14, 27`), and that is an `ITrackingStore` (`SqliteTrackingStore.cs:14`).

What is added on top of the minimum and why:

| Layer | What is not met without it |
|---|---|
| `ReturnTask` instead of two ready commands | The note and the return are written together. With two commands a double press appends the note twice, and a refusal of the transition leaves it without a return |
| Check of `IN_REVIEW` inside `ReturnTask` | A stale page will not take a task off pause: a plain `ChangeTaskState` moved `PAUSED` to `IN_PROGRESS` (trial) |
| `AllowedHosts` | Protection from host name spoofing |

### 2. Write path

- The host needs `ITrackingStore`, a clock and `RUNTIME_ROOT` (`CommandRunner.cs:18`), it has all of this. The database is already opened for writing (`SqliteTrackingStore.cs:75`). Trial: writing through `OpenExisting` and `CommandRunner` passed.
- `LEAD_REQUIRED` is checked only by the MCP server (`ToolCallFilter.cs:32`). The host does not go through it, nothing needs changing.

Cross-check with `T0073`:

| `T0073` statement | Now |
|---|---|
| Our own ASP.NET Core host is needed | Done, three `GET` (`BoardHost.cs:35-59`) |
| The host can update the database schema | No: the board does not apply migrations (`SqliteTrackingStore.cs:61-79`) |
| Only the session hash is in the journal | Since `0003` there is also `Journal.Client` (`0003_AddTaskAndJournalClient.sql:7-8`), the commands accept it (`ChangeTaskState.cs:15`) |
| Open `TransitionRules` to the outside | Not needed for two buttons, the class is still `internal` (`TransitionRules.cs:7`) |
| There is no reading of the journal | Only the last row of a record is read (`SqliteTrackingStore.cs:185-193`) |
| The reason for a return is only in the chat | The task got a description, `show_task` returns it (`TaskDetailView.cs:13`) |
| Five or six `lead.md` fixes | Two are enough |

### 3. Journal

| Field | Lead today | Owner from the board |
|---|---|---|
| `Event`, `Entity` | `STATE_CHANGED`, `TASK` | the same |
| `StateBefore` → `StateAfter` | any allowed transition | `IN_REVIEW` → `DONE` or `IN_PROGRESS` |
| `Client` | `claude-code`, `codex`, `antigravity` | `owner` |
| `SessionId` | session hash | `NULL` |

Recommendation — client `owner` without a hash. Checked with the real board function `resolveTaskClientActivity`:

| Mark | What the board shows |
|---|---|
| Only a reserved hash | The owner is not visible, but a "different sessions" mark of one client is set (`clientActivity.ts:129-134, 163`) |
| `owner` without a hash | "Moved by owner"; on the card an unknown client icon and the Claude Code dot |
| `owner` and a hash | The same plus 8 meaningless characters of the hash |

- `owner` passes the checks of the core and the schema (`TrackingIdentifiers.cs:14-17`). Reads do not break: the snapshot read `client=owner, session=null`.
- The board shows only the last move. After the lead's next step the owner's mark goes off the screen, it remains in the journal.
- The lead does not see the author of a transition through the tools: `TaskDetailView` has no such field. It recognizes a return by the text of the note.

### 4. Where to store the note

| Place | Migration | How the lead reads it | Second return | On the board | What else to change |
|---|---|---|---|---|---|
| Without a note in the database | no | from the chat | in the chat | no | nothing |
| **Task description (I recommend)** | no | `show_task`, already works | a new line with a date, the previous ones stay | in the description, collapsed to three lines | core and board |
| `Journal.Outcome` of the task row | no | a new field in `show_task` is needed | a separate journal row | a separate block, after the read is extended | also the MCP server: publishing and new chats in three projects |
| A file in `MAIL/LEAD/IN/` | no | looks for the file itself | a second file | no without a new read | the board starts writing files, there is no common transaction with the database |
| A new table or column | **yes** | a new field in `show_task` | depends on the schema | yes | `server-NNNN`, `board-NNNN`, migration of three projects |

Reason for the choice: it is the only place in the database that the lead already reads with the current server. I did not find a requirement that needs a migration.

Weak points of the description:

- The 2000-character limit is shared by the description and the notes (`TaskDescription.cs:6`). When it is exceeded the return is rejected as a whole, the page must keep the text.
- `set_task_description` replaces the description as a whole and does not write the journal (`SetTaskDescription.cs:4-6`). A lead that took the old text may erase the note; the rule forbids this.
- The description on the board is collapsed to three lines (`TaskContent.tsx:49`), the note at the end may be hidden.

`T0167` proposes showing the note as a separate block. If this matters to the owner, `Journal.Outcome` fits: the column exists, there is no restriction for tasks in it (`0001_CreateSchema.sql:62`), no migration is needed either.

### 5. When the lead learns

The server sends nothing. Recommendation: while the lead's task is in `IN_REVIEW`, it calls `show_task` before answering the owner's next message.

| Case | What happens |
|---|---|
| The lead waits in the chat | Nothing until the owner writes. Then `show_task`: `DONE` — accepted; `IN_PROGRESS` and a line `Returned by the owner` — returned |
| The chat is closed | The decision lies in the database. A returned task is visible in `list_tasks` without arguments, but without the description (`TaskView.cs:6-16`). An accepted one is not there, `show_task` will show it |
| Another chat continues | `lead.md:54` forbids working on a task not taken in this chat. It may be continued if the owner asks directly; this is written in the new item |

`change_task_state` will not show the note: it returns a `TaskView` without a description (`TrackingLeadTools.cs:28-40`). So `show_task` is exactly what is needed.

### 6. Concurrency

Writes go one after another: the transaction takes the lock at once (`SqliteTrackingStore.cs:232-240`). Out of eight simultaneous decisions in the trial one was executed, seven got `INVALID_TRANSITION`.

| Case | Core's answer | What to show on the board |
|---|---|---|
| The lead has already returned the task to work, the owner accepts | `Task 2 cannot move from IN_PROGRESS to DONE…` | "The state has already changed", the new state, the note kept |
| Double acceptance or accepting a closed task | `Task 1 is already DONE. DONE is a final state…` | The button is disabled during the request; after a refusal reread and show `DONE` without alarm |
| Double return | `ReturnTask` will reject the second: the task is not in `IN_REVIEW` (by design) | The same, the note is written once |
| The lead repeats a transition after the owner | `INVALID_TRANSITION` with the current task | — |
| The database is busy longer than 30 seconds | SQLite exception, response 500 (`SqliteTrackingStore.cs:20`; code 500 — `UNCHECKED`) | Error, the note kept |

- After a write the page must reread the board. The current `refresh` silently exits if a poll is already running (`App.tsx:30-33`), and the old state will be visible for up to 5 seconds. It needs to wait for the running poll and read once more.
- A rare case remains: during these 5 seconds the lead took the task back and submitted it for acceptance again. The owner will accept the newer version. I do not propose a version check for this.

### 7. Open tickets

- `ChangeTaskState` does not check tickets (`ChangeTaskState.cs:18-57`). Trial: the task went to `DONE`, its ticket stayed `IN_PROGRESS`; the lead then closed it and even created a new one in the closed task.
- Recommendation: show the open tickets in the confirmation and allow accepting. The lead will close them itself, this is in the rule text. Reason: there is no harm to data, and the owner cannot close a ticket from the board.
- Discrepancy: `T0167` proposes disabling `Accept`. The argument for it: by `lead.md:54` finished work is moved to `IN_REVIEW`, and `DONE` is irreversible. Both variants are done on the page only.

### 8. Protection from foreign pages

Without a preflight check the browser lets through `GET`, `HEAD` and `POST` with types `text/plain`, `multipart/form-data` and `application/x-www-form-urlencoded`; the response is not visible to the page, but the server executes the request ([MDN, CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)). ASP.NET Core answers 415 if the body is not JSON ([parameter binding](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/parameter-binding?view=aspnetcore-10.0)).

Checked by a page from another address in Edge 159:

| Foreign page request | Handler executed |
|---|---|
| `POST` without a body to a route without a body | **yes** |
| `POST`, `text/plain` with JSON text | no |
| `no-cors` asking for `application/json` | no |
| a plain `fetch` with `application/json` | no |
| `sendBeacon` with `application/json` | no |

The smallest protection is two things:

1. One route with a mandatory JSON body for both acceptance and return. A separate `POST …/accept` without a body would be open. Do not enable CORS.
2. `builder.Configuration["AllowedHosts"] = "127.0.0.1;localhost"` in `BoardHost.Build`. The names are compared with the `Host` header, ports are not specified, by default the check is off ([Host filtering](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel/host-filtering?view=aspnetcore-10.0)). Without it a JSON request with `Host: evil.example` got 200, with it — 400. `localhost` is needed for the Vite development mode.

An `Origin` check, tokens and a login are not needed: after these two measures no request among the checked ones remained that would pass. The permission prompt in Chrome 142 and newer ([Local Network Access](https://developer.chrome.com/blog/local-network-access)) is additional browser protection, one should not rely on it.

### 9. `lead.md` fixes

**Fix 1.** Line 54, replace two sentences.

Was:

```text
When the work on the assignment is finished and verified, move the task to `IN_REVIEW` and ask the owner to accept it. Move it to `DONE` only after the owner's acceptance in the chat; if the owner returns the work, move it back to `IN_PROGRESS`.
```

Became:

```text
When the work on the assignment is finished and verified, move the task to `IN_REVIEW` and ask the owner to accept it in the chat or on the board. Move it to `DONE` only after the owner's acceptance in the chat; if the owner returns the work in the chat, move it back to `IN_PROGRESS`.
```

**Fix 2.** A new item right after line 54:

```markdown
- On the board the owner accepts or returns a task without you, and the server does not notify you. While a task you took is `IN_REVIEW`, call `show_task` before you answer the owner's next message or change the task. `DONE` means the owner accepted it: do not ask again, and close its remaining open tickets with their actual outcome. `IN_PROGRESS` means the owner returned it: the last `Returned by the owner` entry at the end of `description` is the owner's remark; quote it in the chat and continue the work. Keep these entries when you change the description. In a chat that did not take the task, continue it only when the owner asks for it there.
```

There is one contradiction: line 54 says `If you did not take the task in this chat, do not work on it`. The last sentence of the new item makes an exception at the owner's direct request. This agrees with `common.md`, where the owner's instruction stands above the rules.

If the rules are not changed:

- the lead will not read the note: nothing tells it to call `show_task`;
- it will ask again to accept an already accepted task or get the refusal `already DONE`;
- returning the task on a word in the chat, it will get the refusal `already IN_PROGRESS` and will not see the note in the response;
- when editing the description it may erase the note.

The rules can be added before the buttons are released: while there are none, the new item hinders nothing.

## INCONCLUSIVE

none

## FACTS

### Delivered

The recommended variant, comparisons and rule text — in `CONCLUSIVE`.

Release: rebuild only the board, stop three boards, replace `board-0005/`, launch with the previous arguments. `server-0005`, the databases and project settings do not change, open chats on `server-0005` keep working.

### ChecksRun

- A core trial on my own empty database with the board DLL from `bin/Release`: transitions, repeats, open tickets, 8 simultaneous decisions. Results in sections 1, 3, 6, 7.
- HTTP trial: 12 `curl` requests to two own hosts, without `AllowedHosts` and with it. JSON — 200; `text/plain`, a form and a request without a type — 415; an empty body — 400; `OPTIONS` — 405.
- A trial in headless Edge 159: five kinds of requests from `http://evil.example:5293` and opening the host under a foreign name. Without `AllowedHosts` the content is visible, with it — `Invalid Hostname`.
- Icon trial: `resolveTaskClientActivity` with four kinds of mark.
- `git status` in `gray-factory-mcp` is empty. My processes are stopped. Live databases and boards were not opened.

### EvidenceAndArtifacts

- `BUILD/T0166/`: `core.txt`, `http.txt`, `browser.txt`, `activity.txt` — trial outputs; `host/Program.cs`, `browser.mjs`, `act.mjs` — their code. The folder is temporary, so the important results are moved into the report.
- [Acceptance requirements](../../../DOCS/board-acceptance/requirements.md), [report `T0073`](T0073_20261214-2206_ANALYST_board-data-access_report.md), [report `T0167`](T0167_20261223-0135_ANALYST_board-acceptance-page_report.md).

## JUDGMENT

### LimitsOfAnalysis

- `ReturnTask` is not written. The operations it needs in the transaction exist: `UpdateTask`, `UpdateTaskDescription`, `AppendJournalLine` (`SqliteTrackingTransaction.cs:134-154, 184-197`).
- `AllowedHosts` was checked in my host, not in `BoardHost` (`UNCHECKED`). The builder is the same, `WebApplication.CreateBuilder`.
- One browser was checked — Edge 159. The behavior of Firefox and Safari is taken from documentation.
- Real DNS spoofing was not done: the name `evil.example` was pointed to `127.0.0.1` with a browser switch.
- The lead's behavior under the new rule text was not checked (`UNCHECKED`).

### IssuesAndRisks

- The owner returns a task on the board and waits, and the lead does not start. The page should hint after a return: write to the lead in the chat.
- An accidental acceptance is irreversible (`TransitionRules.cs:9-16`): a new task will have to be created. A confirmation is needed, `T0167` handles it.
- A long description and several returns may hit 2000 characters.

### FollowUp

The owner's decisions:

1. **Return without a reason or with a note.** The new choice differs from the decision of 14.12. I recommend: on the board a note is mandatory, without one you can return in the chat.
2. **Where the note lies.** I recommend the task description. If a separate block on the board is needed — `Journal.Outcome`, at the price of updating the MCP server in three projects.
3. **The owner's mark in the journal.** I recommend client `owner` instead of the reserved hash chosen on 14.12.
4. **Acceptance with open tickets.** I recommend warning and allowing; `T0167` recommends forbidding.
5. **The lead learns about the decision only after a message in the chat.** I recommend accepting this: so it was decided on 14.12, no new parts are needed.
6. **`lead.md` fixes** for all projects. I recommend adding them together with the release of the buttons or earlier, by a separate command.
7. **Release.** I recommend replacing `board-0005/` with a short stop of three boards, without a new server version.

Checks after the decisions:

- `CODER`: tests for a foreign `Host`, a non-JSON body, a double return, a return not from `IN_REVIEW`, exceeding 2000 characters.
- `LEAD`: run the new rule text on a real case — acceptance, return, continuation in another chat.
