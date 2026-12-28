# T0003 — Shared SQLite for two LEADs

Role: `ANALYST`  
Task:  
SourceTicket: `MAIL/ANALYST/IN/T0003_20261212-1540_ANALYST_storage.md`

## Summary

According to the SQLite documentation, one local database with short transactions suits two LEADs.  
The parsing of the web answer was fixed. No tests were run.  
A failure is possible between writing to the database and publishing Markdown. A cross-check by number and hash is needed.  
The first thing to check is the race of two processes and a repeat after a crash.

## FAILED

- The web answer handler expected an array instead of a string. I reread the documentation and checked the conclusions.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- One database file per project outside worktrees is suitable with short writes. SQLite serializes writers. A version check protects against stale decisions.
- One table from the roadmap is enough for the index. Tasks have their own lifecycle, independent acceptance and history. They need separate records.
- A SQLite transaction does not cover Markdown. I propose reserving a number, publishing the file and confirming the publication with the possibility of a repeat.

## INCONCLUSIVE

- `UNCHECKED` The real frequency of locks and recovery on Windows. The ticket allows only research.

## FACTS

### Delivered

- When read, this runtime's `00_STATE.md` had T0001–T0003 without an external Task. The index shows the last state, so it is impossible to restore all transitions from it.
- SQLite allows one write transaction. On a busy database `BEGIN IMMEDIATE` may return `SQLITE_BUSY`. Microsoft.Data.Sqlite repeats the query on busy/locked until the timeout.

### ChecksRun

- Through Get-Content and Select-String cross-checked the rules, templates and index. In Context7 checked transactions under `/websites/sqlite_docs` and locks under `/dotnet/entityframework.docs`. Clarified the provider behaviour on Microsoft Learn.

### EvidenceAndArtifacts

- From the Gray Factory root — `rules/lead.md:52–60` (numbering and transitions), `rules/common.md`, `principles.md §4`, `templates/state.md` (identifiers, reports and index), `roadmap.md` (SQLite).
- [Transactions](https://www.sqlite.org/lang_transaction.html), [WAL and the WAL-reset fix](https://www.sqlite.org/wal.html), [provider timeouts](https://learn.microsoft.com/en-us/dotnet/standard/data/sqlite/database-errors).
- [CHECK](https://www.sqlite.org/lang_createtable.html), [triggers](https://www.sqlite.org/lang_createtrigger.html), [foreign keys](https://www.sqlite.org/foreignkeys.html), [integrity checks](https://www.sqlite.org/pragma.html).

## JUDGMENT

### LimitsOfAnalysis

- The proposals assume a local disk, trusted LEAD identification and writing through MCP. Direct editing of the database bypasses authority control.

### IssuesAndRisks

- **Three consistent tables.** Tasks(id, external_id?, title, lead_id?, state, version), Tickets(no PK, task_id FK, role, state, version, summary, file paths and hashes), TaskHistory(event_id, task_id, ticket_no?, actor, UTC time, action, before/after, reason, request_id). History is only appended to. Separate the external Task from the internal key.
- **A proposal beyond the agreed schema.** A fourth table Requests(request_id PK, actor, command hash, result, stage, number reservation UNIQUE, path, file hash) will simplify repeats and recovery.
- **Taking a task.** In NEW there is no responsible. With one conditional UPDATE by id, expected version, NEW and `lead_id IS NULL` assign the current LEAD, set IN_PROGRESS and increase the version. In the same transaction add an event. Zero changed rows means a conflict, the second LEAD rereads the task. After taking, a responsible is mandatory. Cancellation before taking keeps NULL.
- **Transitions.** For both kinds of state set NOT NULL, CHECK and a trigger. Tickets allow NEW → IN_PROGRESS/CANCELLED and IN_PROGRESS → DONE/REJECTED/CANCELLED. Rework keeps IN_PROGRESS. For tasks I propose NEW → IN_PROGRESS ↔ PAUSED/BLOCKED, IN_PROGRESS ↔ IN_REVIEW, IN_REVIEW → DONE on explicit acceptance by the owner, CANCELLED from unfinished ones by the owner's decision.
- **Writing.** A separate connection, FK enabled, a finite DefaultTimeout. In BEGIN IMMEDIATE first check the repeat key and the author. A match returns the saved result or continues the publication, reject a different request with the same key. For later changes check the authority and the expected version, write the change, increase the version, add the event and result in one commit. On a conflict roll back entirely. On a lost answer repeat with the previous key.
- **Files.** In the first transaction reserve the next number after the maximum of import and reservations, the path and hash. Outside the transaction publish a temporary file from the same directory without overwriting. Until the publication is finished, forbid handing over and closing the task. In the second transaction confirm the reservation and create NEW. After a failure repeat with the original text, confirm a matching file, pass a discrepancy to LEAD. Do not reuse the number. Tie DONE/REJECTED to a checked report version, allow CANCELLED without it. Detect late changes by a cross-check.
- **Migration.** Stop writing, keep a snapshot, cross-check the index with MAIL, PLANS and ARCHIVE. On contradictions stop. Keep the maximum number from all four sources. Explicitly map tasks and responsible. Load in one transaction with import events. Cross-check numbers, outcomes, paths, integrity_check and foreign_key_check. After the new rules are agreed, switch all LEADs at once. Keep the index as an archive. Rolling back to the snapshot is safe before the first new write. Later a reverse export with a check will be needed.

### FollowUp

- TESTER on a temporary runtime — one LEAD gets one NEW, two processes creating tickets get different numbers, with the same version of one object one change goes through. Check a repeat after each publication stage and lost answer, a foreign file, holding a lock, the ban on leaving DONE and stopping after T9999. Start with the standard journal. If readers delay writing, consider WAL with synchronous=FULL and check native SQLite ≥3.51.3 or the fixed 3.50.7/3.44.6.
