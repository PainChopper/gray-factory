# `T0143` — What the board poll every 5 seconds costs and what can be removed from it

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0143_20261216-1855_ANALYST_board-poll-cost.md`

## Summary

- The board does not scan the whole folder. Every 5 seconds it reads all tasks and all tickets from the database and checks the file properties (time and size) of each ticket with a path. File contents are read only if the file changed. Closed and issued tickets do not change, so in fact almost no file parsing happens.
- The most expensive part of the poll: reading the database, not the files. Each poll opens 1 + 7 + 5 + N database connections (N is the number of tasks), one query per task. On 5182 that is 68 of 81 connections. This is about 85% of the poll's cost.
- The owner's solution (files and links are read only with an open task, the database is updated as now) will save about 4–7% of the poll's CPU time. On 5180 that is ~1.3 ms out of ~18, on 5182 ~8 ms out of ~130. The main benefit: the stream of disk accesses disappears (141 and 826 file property checks every 5 s). If `links` is also removed from the `GET /api/board` response, the response size on 5182 drops from 631 to ~459 KB (by 27%).
- The current load is not noticeable: 5180 — 0.36% of one core (out of 12 logical), 5182 — 2.6% of one core, while the tab is open and visible. While there are no open tabs, there is no load (idle 5182: 0 ms/s).
- The open document is not updated now: the ticket and report text is requested once on opening.
- Recommendation: the owner's solution can be done, it is harmless but small. If the goal is to remove real load, the main gain comes from replacing the "one connection per task" query with a single query (about 85% of the cost). This estimate is on a synthetic database, see the limitations.

## FAILED

- The first runs of `poll.ps1` with `/index.html` paths failed with an "Invalid URI" error: Git Bash turned the path into a Windows path. Fixed with the variable `MSYS_NO_PATHCONV=1`, measurements repeated.
- In the first harness launch the last figure was not printed (a closed stream error in my script) and the body size did not match the real one (non-ASCII was escaped). The script is fixed, the body size now matches the production one to the byte (162 254 and 631 546).
- The divergence of the synthetic from the production board is not removed: at 5180 scale the harness gave 30–37 ms for reading the database against 18 ms for the whole production poll, at 5182 scale the sum of the parts (~96–125 ms) against 130 ms production. I did not find the cause (possible cause: the machine was busy with CODER builds, `HYPOTHESIS`). So the absolute numbers of the parts are indicative, the shares are more reliable.

## BLOCKED

none

## OUT_OF_SCOPE

- The 5182 host runs with the server garbage collector (`System.GC.Server: true` in `GrayFactory.Board.runtimeconfig.json`), `GrayFactory.Board.csproj` does not have this. On a small board these are extra threads and memory (91 MB). Where the setting comes from, I did not find out.
- A separate "nothing changed" request was not checked: the response without `generatedAt` is identical for neighboring polls, but this is not measured (`UNCHECKED`).

## CONCLUSIVE

- **Does the board scan the whole folder every 5 s.** No. The database and the properties of the ticket files that are in the database are read (`BoardSnapshotReader.Read`, `TicketLinkIndex.GetMentions`). Contents are parsed only when the path, time or size changes. Source: the code of `src/GrayFactory.Board/TicketLinkIndex.cs` (cache by `FullPath, LastWriteTimeUtc, Length`) and `BoardSnapshotReader.cs`.
- **Which part is the most expensive.** Reading the database, especially the query of tickets separately for each task. Next (in descending order) links with a warm cache, then serialization and writing the response.
- **Is the load noticeable.** No: see the numbers in the table.
- **What the owner's solution will save** (question 1): see the table of shares below. In CPU shares this is a few percent of the poll.
- **Where links and files are used outside the open task** (question 2): nowhere. `links` from the snapshot is used only by `TaskDetail` (the selected task: the tree, merge and cycle counters, external links on cards) and the "Depends on / Referenced by" strip in `TicketDialog` (App.tsx:220, 242; TicketDialog.tsx:94–111). Task cards, columns (`TaskLane`, `TaskCard`), role boxes (`RoleBox`) and the ticket kanban do not use links (`grep links` over these files is empty). The ticket and report texts come only from `GET /api/tickets/<number>/documents`. Consequently, with the owner's solution nothing on the screen changes outside the open task. What changes: the link strip in the ticket window, and also the Tree and the merge and cycle counters must get links by a separate request on opening. The "Open tickets by role" board and the ticket kanban do not depend on links.
- **Does the open document update** (question 3): no. The effect in `App.tsx` (lines 106–120) depends only on `openTicketId`, the request is made once on opening, the 5 s poll does not restart it. If the ticket or report file changes while the window is open, the window will not show it until the ticket is opened again. This applies to both `Ticket` and `Report`. So "while a task or document is open — update every 5 s" will require new behavior (repeating the document request) rather than preserving the existing one.

## INCONCLUSIVE

- The cost of rendering in the browser on each poll is not measured (`UNCHECKED`). By the code: each poll replaces `snapshot` with a new object and changes `generatedAt`, that is `now`, so `App` is redrawn entirely, and the `useMemo`s over `snapshot` are recalculated; there is no `React.memo` in the components (grep). JSON parsing on the client is ~2–4 ms on my analogue (C#, not a browser).
- The real cost of the database on the production `state.db` was not measured (opening them is forbidden). The size of the journal of the real databases is unknown (`UNCHECKED`).
- Growth to 5 000 tickets was not measured, only extrapolation (see below).

## FACTS

### Delivered

**What one poll does (code 8d008cc, on 5182 host 7558266; the server part of the poll differs only in the type of `TaskId` in `BoardTicket`, `int?` against `int`; both boards now serve practically the same page: `index-DXj6n5be.js` on 5180 and `index-BcnvHSOs.js` on 5182, 445 880 and 445 914 bytes).**

1. Browser: `App.tsx` every 5 s (and on returning to the tab) calls `GET /api/board`; a new request does not start while the previous one is running.
2. Host (`BoardSnapshotReader.Read`): `ReadLastActivities` (1 connection), `ListTasks` ×7 states, `ListTickets` ×5 states (all tickets of all states), `ListTicketsByTask` one connection per task. Connections without pooling (`Pooling = false`, `SqliteTrackingStore.cs:283`), that is, every call opens and closes the database file. In total 1+7+5+N connections: 30 on 5180 (17 tasks), 81 on 5182 (68 tasks).
3. `TicketLinkIndex.BuildLinks`: for each ticket with a path `Path.GetFullPath`, `FileInfo`, `Exists`, `LastWriteTimeUtc`, `Length`; on a cache hit the file is not read; the links are reassembled from the cache anew (dictionary, sorting).
4. Serialization of `BoardSnapshot` to JSON and writing the response. There is no response compression.
5. Browser: JSON parsing, `setSnapshot`, redraw (see above).

**What changed in the snapshot between polls.** The response without `generatedAt` did not change on 5182 (all 68 tasks `DONE`, 826 tickets closed) (`UNCHECKED` as a strict byte-for-byte test was not done, but the database state is such according to the response `snapshot-5182.json` itself).

**Production measurements (only `GET`, logs in `RUNLOGS/T0143_20261216-1855_ANALYST_board-poll-cost_log_5180.txt`, `..._log_5182.txt`, `..._log_floor.txt`).**

| | 5180 (17 tasks, 143 tickets) | 5182 (68 tasks, 826 tickets) |
|---|---|---|
| Response time, 40 requests, median / worst | 21.1 / 29.3 ms | 126.4 / 158.3 ms |
| Response size | 162 254 bytes | 631 546 bytes |
| Host CPU time per poll (back-to-back series) | 18.2 ms | 130 ms |
| Share of one core with a poll every 5 s | 0.36% | 2.6% |
| Volume of responses per hour (720 polls) | 117 MB | 455 MB |
| Process idle without clients | 2.6 ms/s (the poll from the owner's tab is going) | 0 ms/s |
| Minimal request (`/index.html`), CPU | 0.78 ms | 0.57 ms |
| One documents request (1 database connection and 2 files) | 2.9 ms CPU, 1.5 ms | 5.0 ms CPU, 3.0 ms |
| Static file 446 KB (estimate of the cost of writing a large response) | 4.4 ms CPU | 4.4 ms CPU |

CPU time was counted by the process `TotalProcessorTime` over a series of 150 (5180) and 60 (5182) back-to-back requests. The kernel clock is coarse, but the series is long.

Do many cores work: on the minimal request CPU is more than the response time, so several threads work on the host (server GC).

**Parts of the poll (my harness on the real code of `BoardSnapshotReader`/`TicketLinkIndex`/`SqliteTrackingStore` of commit 8d008cc, built in `BUILD/T0143/`; the database is synthetic: structure and data from the `GET /api/board` responses, journal ~3 rows per entity; logs `..._log_harness.txt`, `..._log_harness-fakeroot.txt`). Medians, ms per poll.**

| Part | Scale 5180 (143 tickets) | Scale 5182 (826 tickets) |
|---|---|---|
| Database: activity journal | 1.3 | 3.2–4.6 |
| Database: tasks ×7 | 6.6–8.9 | 6.8–7.7 |
| Database: tickets ×5 | 5.3–5.9 | 8.0–9.1 |
| Database: tickets by task (N queries) | 16.9–18.6 (17 of them) | 76–98 (68 of them) |
| Database: all together | 28.5–36.8 | 89–113 |
| Files: property check only | 0.74 | 4.5–5.7 |
| Links with a warm cache (property check + assembly) | 1.3 | 7.7 |
| Links, cold pass (all files parsed) | 19–21 | 105 (copy files of the lab ones, 6.9 MB) |
| JSON: serialization | 0.6 | 2.7 |
| Writing the response (by the static file 446 KB) | about 4 CPU, 2 wall | about 4 CPU, 2 wall |
| One database connection (open and close) | 0.84–1.0 | 0.97–1.7 |

For 5182 the "files" are counted on real paths (only properties, ingestion-lab contents were not read: 826 of 826 files exist, 3 398 KB, 4 212 bytes on average). The "warm / cold links" runs at 5182 scale were done on a synthetic root with copies of the lab files, names like the real ones, because parsing the ingestion-lab contents is forbidden.

**Shares.** Calculated by the sum of parts of the harness scales (a guide, not bookkeeping: see FAILED about the divergence).

| Share of the poll | 5180 | 5182 |
|---|---|---|
| Files and links (warm cache) | ~4% (1.3 of ~32) | ~6% (7.7 of ~120) |
| Database | ~92% | ~90% (of which tickets by task ~75–85% of the database) |
| Serialization and writing the response | ~2–4% | ~3–5% |

The only long piece that remains with the owner's solution is the database. Consequently, the solution will save from 4 to 7% of the poll's CPU time and 141 or 826 file property check calls every 5 s (that is, roughly 28 or 165 file system accesses per second), but will not reduce the number of database connections.

**Growth to 5 000 tickets** (`HYPOTHESIS`, linear extrapolation, not measured): property check ≈ 5.5 µs per file → ~28 ms; warm link assembly ≈ 9 µs per file → ~45 ms; cold pass ≈ 0.13 ms per file → ~650 ms (once at startup); response ≈ 3.8 MB (≈ 760 bytes per ticket including links) → ~2.7 GB per hour. Database: the number of connections grows with the number of tasks, not tickets; if there are ~400 tasks, ~400 connections per poll ~0.95 ms each are expected → ~0.4 s CPU per poll, that is about 8% of one core.

**Response size of 5182 by fields:** tickets 428 148 bytes (68%), links 172 241 (27%), tasks 23 903, `ticketsByTask` 7 076. For 5180: tickets 123 721, links 27 690, tasks 9 428. Compression (gzip fastest estimate): 162 KB → 47 KB and 631 KB → 113 KB; not needed on loopback.

### ChecksRun

- `poll.ps1` (my script, `BUILD/T0143/poll.ps1`): `GET /api/board`, 40 requests with a 200 ms pause on each board, then a back-to-back series for CPU and 30 s of idle for subtraction. Results in the table above.
- Minimal requests `GET /index.html`, `GET /api/tickets/T0001/documents`, `GET /assets/*.js` to estimate the floor and the cost of writing.
- `Harness.exe` (`BUILD/T0143/harness`, built from `git archive 8d008cc`, the `gray-factory-mcp` working copy was not touched) — `seed` of synthetic databases `BUILD/T0143/db/synth-5180.db`, `synth-5182.db`; `bench` ×4 runs; `mkfake` root with 826 copies of lab tickets.
- Code reading: `App.tsx`, `api.ts`, `TaskDetail.tsx`, `TicketDialog.tsx`, `TicketTreeView.tsx`, `BoardHost.cs`, `BoardSnapshotReader.cs`, `TicketLinkIndex.cs`, `TicketDocumentReader.cs`, `SqliteTrackingStore.cs`.
- `git -C gray-factory-mcp status --short` at the start showed CODER's edits that are not mine (T0142): `README.md`, `ServerOptions.cs`, `TrackingReadTools.cs`, `SqliteTrackingStore.cs`, `ITrackingReader.cs` and tests. From this ticket no files were created or changed in the working copy (the build went only into `BUILD/T0143/`). I did not repeat the `status` check at the end (`UNCHECKED`).
- The real `state.db` were not opened; ingestion-lab file contents were not read (only paths, sizes and times; paths and sizes taken from `GET /api/board`, properties taken with `FileInfo`). Requests to the boards only `GET`; a browser was not used.

### EvidenceAndArtifacts

- `RUNLOGS/T0143_20261216-1855_ANALYST_board-poll-cost_log_5180.txt`, `..._log_5182.txt` — production poll measurements.
- `RUNLOGS/T0143_20261216-1855_ANALYST_board-poll-cost_log_floor.txt` — request floor, documents, static file.
- `RUNLOGS/T0143_20261216-1855_ANALYST_board-poll-cost_log_harness.txt` — three harness runs (the first with an error on the last line, the second and third complete); `..._log_harness-fakeroot.txt` — file parsing on 826 copies.
- `BUILD/T0143/harness/Program.cs`, `poll.ps1` — measurement scripts; `BUILD/T0143/snapshot-5180.json`, `snapshot-5182.json` — saved responses.
- Code: `BoardSnapshotReader.cs` (queries), `SqliteTrackingStore.cs:279–285` (without pooling), `App.tsx:43–56` (timer), `App.tsx:106–120` (document once), `TicketDialog.tsx:94–111` and `TaskDetail.tsx` (link consumers).

## JUDGMENT

### LimitsOfAnalysis

- The shares of the parts were obtained on a synthetic database and diverge from the production total time (see FAILED), so they are accurate to tens of percent. The conclusion "the database is the main thing, files are a few percent" is stable: a correction for the divergence does not change the order.
- The journal of the real databases was not measured; if it is substantially larger than mine (~3 rows per entity), the database part `ReadLastActivities` will grow.
- The load in the browser and the network when a tab is really opened were not measured.

### IssuesAndRisks

- The owner's solution will require a separate links request (or a `links` field on request), that is, edits of the host and the page, and a repeated documents request with an update every 5 s. Document updating does not work at all today, this is new behavior, not preservation of the old.
- If links come by a separate request per task, it has to be decided what to do with the external links on tree cards: they are built from the links of other tasks (`TicketTreeView`, `externalRefsByTicket`), so the request must also return the cross-task links of the selected task, otherwise these markers disappear.
- The cold parsing of all files at host start (~21 ms for 143 files) with the owner's solution moves to the moment of opening a task (one task is not many files, but if the cache is shared, the first opening of the biggest task will notice a pause).

### FollowUp

- `LEAD` or the owner: decide whether to make a separate ticket for the owner's solution given its small CPU savings (4–7% of the poll); the main benefit is fewer disk accesses and (with `links` taken out of the common response) a 17–27% smaller response size.
- `LEAD`: if real savings are needed, give `ANALYST` or `CODER` a ticket to replace the loop "`ListTicketsByTask` for each task" with a single query (with a check on real databases without the agent opening them), that is ~75–85% of the database cost and ~65–75% of the poll cost on 5182 (`HYPOTHESIS`: not checked on replacement code).
- `TESTER` (after the edits): check that the open document and links update every 5 s, and that with the task closed the files are not read.
