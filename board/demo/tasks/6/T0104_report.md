# `T0104` — Design of client indicators (Claude Code / Antigravity / Codex) on the owner board

Role: `ANALYST`
Task: `6`
SourceTicket: `MAIL/ANALYST/IN/T0104_20261215-1756_ANALYST_board-client-indicators.md`

## Summary

- Did a full audit of the data (`0001_CreateSchema.sql`, `0002_AddTicketCreatorSession.sql`, `GrayFactory.Tracking`, `GrayFactory.Tracking.Sqlite`, `GrayFactory.Mcp.Server`, `GrayFactory.Board`), the Deep Sea styles (`board/src/styles.css`) and all board components (`TaskCard`, `TicketCard`, `KanbanCard`, `TicketTreeView`, `TaskDetail`, `TicketDialog`) without changing code and without opening `state.db`.
- Established the key data gap: after `T0101` (`0002`) the database stores only `Tickets.CreatedByClient` and `Tickets.CreatedInSessionId`, while `Tasks` and `Journal` have no `Client` column, and `ITrackingReader` does not read `Journal`. Meanwhile both `PreToolUse` hooks (`hooks/anthropic-hook`, `hooks/anti-gravity-hook`) and `ToolCallFilter` already pass and log `(client, sessionHash)` for **all 12 tools** — `TrackingLeadTools` simply discards `identity.Client` in 4 commands out of 5.
- **Recommendation on data and migration timing — Level 2 through a separate migration `0003` before publication to `D:\.DEV\gray-factory-2\`:** by the time the analysis was finished, `T0101` (`0002`) was already recorded in commit `a0a34a5`, so the committed script `0002_AddTicketCreatorSession.sql` cannot be changed — a new script `0003` is needed (`Journal.Client`, `Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient` + a history summary in `BoardSnapshot`). Since the binaries in `D:\.DEV\gray-factory-2\server\` are still from `14.12.2026 16:20` (before the `0002` rollout), adding `0003` before the first rollout lets DbUp apply `0002` + `0003` in **one** stop window of all three projects (`lab`, `cryptan-one`, `ingestion-lab`) without a `NULL` gap in `Tasks` and `Journal`. (The alternative is to roll out `a0a34a5` now with Level 1 on the board and deploy `0003` in a second rollout later.)
- Designed a set of 4 vector SVG icons (`claude-code`, `antigravity`, `codex`, `unknown` fallback for new clients) + the "zero noise" rule for `null`, in two modes (**Color accent** and **Quiet monochrome**), checked for no conflicts with the age scale, the 8 state icons (`StateIcon`), the 4 role badges (`RolePlate`), the `DONE` emerald and the turquoise selected card `.card.sel`.
- Compared 4 layout options (A / B / C / D); **recommended Option D (two-level minimalism)** — on the card one icon of the leading client (+ a micro dot of the second client/session on a handover), and the full chain "Created → Taken → Last move" with 8-character session hashes — in the live tooltip and the `TaskDetail` / `TicketDialog` headers.
- Created a standalone clickable HTML mockup without external CDNs: `runtime\DOCS\board\client-badges\index.html` (switches for icon style, options A–D, Level 1 / Level 2, live tooltips, 5 cases in columns, `RoleBox`, `Tree | Kanban` and the `TicketDialog` header).
- Risk/gap (`UNCHECKED`): `gray-factory-mcp` has no hook for `codex` yet, and the live check of `T0101` in Antigravity has not been done yet (`T0103` covered only Claude Code CLI); the contents of the live `state.db` files were not opened per the ticket conditions.
- `OUT_OF_SCOPE`: creating a hook for `codex`, updating the link in `DOCS/board/index.html`, cleanup of the raw `taken by session ...` in `TaskDetail.tsx:98` and tracking the owner's manual moves in the future interactive board (`owner-board` vs `null`).
- The owner's decision is needed on 4 short questions with options (whether to add `0003` before the first rollout of `D:\.DEV\gray-factory-2\` or roll out `0002` and `0003` separately, the choice of layout A–D, the icon style color/monochrome and enabling a filter by client in the header).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- **No hook or integration for `codex` in `gray-factory-mcp`:** only `hooks/anthropic-hook/` (`claude-code`) and `hooks/anti-gravity-hook/` (`antigravity`) are implemented in the working copy. The hook/environment protocol for Codex CLI / Codex App and issuing a real `codex` slug require a separate analyst or coder ticket when Codex is connected to the server.
- **The `taken by session ...` line in `gray-factory-mcp/board/src/components/TaskDetail.tsx:98`:** even now the `TaskDetail` header outputs the raw text `taken by session {task.claimedInSessionId.slice(0, 8)}`. When the chosen mockup is implemented, it is worth replacing it with a single badge component of client + short session hash, but in the current UI without data on the task's client it looks like a technical leftover.
- **Tracking the owner's own actions through the future board (`DOCS/board/requirements.md`, §Design, items 3–4):** under the approved rules, the owner's future changes from the web board are written to `Journal` under a reserved hash, while `Tasks.ClaimedInSessionId` stays `NULL` when the owner takes a task from `NEW` to `IN_PROGRESS`. Implementing Level 2 (`Journal.Client`) will require a separate contract for manual board actions (for example, a reserved slug `owner-board` in `Journal` while keeping `Tasks.ClaimedByClient = NULL`), so that the movement history does not confuse the owner's actions with `NULL` legacy.
- **The mockup index `runtime\DOCS\board\index.html`:** it currently lists 7 base board mockups; after acceptance a link to `client-badges/index.html` can be added as a separate step.

## CONCLUSIVE

- **What already exists after `T0101` (`0002`) and what is missing to answer the owner's 3 questions:**
  - **Who created the ticket** — **solved in `0002`** (`src/GrayFactory.Tracking.Sqlite/Scripts/0002_AddTicketCreatorSession.sql:1-4`, `TicketRecord.cs:18-19, 30-31`, `GetOrCreateTicket.cs:56-57`): `CreatedByClient` and `CreatedInSessionId` are written once when a new ticket is created and do not change on `CommitTicket`, `ChangeTicketState` or a repeated `GetOrCreateTicket`. To show it on the board it is enough to forward these 2 fields from `TicketRecord` into `BoardTicket.cs:6-27` and `board/src/model.ts:34-44`.
  - **Who created the task and who moves it / closes tickets** — **not solved in the `0001`+`0002` schema**: `Tasks` has only `ClaimedInSessionId` (`0001_CreateSchema.sql:11-12`, filled only on the `NEW -> IN_PROGRESS` transition in `ChangeTaskState.cs:31-35`), there is no `CreatedByClient`, `CreatedInSessionId` or `ClaimedByClient`; `Journal` has only `SessionId` without `Client` (`0001_CreateSchema.sql:55-56`), and `ITrackingReader` (`ITrackingReader.cs:7-26`) has no methods for reading `Journal` at all.
  - **Collecting `client` at the server entrance is already ready for all commands:** both C# hooks (`hooks/anthropic-hook/AgentIdHook.cs:80-82`, `hooks/anti-gravity-hook/PreToolUseHook.cs:27-42, 120-125`), the filter (`ToolCallFilter.cs:26-61`) and the call journal (`CallJournal.cs:56-63`) already extract and validate `(agentId, client, sessionHash)` for **all 12 tools**, including `get_or_create_task`, `change_task_state`, `commit_ticket` and `change_ticket_state`. The missing link is only in `TrackingLeadTools.cs:17-34, 53-81`, where `SessionHashOf` discards `identity.Client` for all commands except `GetOrCreateTicket`.
- **Comparison of Level 1 (on top of `0002`) and Level 2 (with `Journal.Client` and `Tasks`):** Level 1 allows quickly showing the creator of every ticket and putting an aggregate of ticket clients on the task card, but **does not see** the creator of a task without tickets, does not distinguish who took/moved the task (if no tickets were created in that session), and does not see a change of client when a ticket is closed (`Antigravity created → Claude Code closed`). Level 2 covers all three scenarios completely.
- **What to do with `0002` vs `0003`:** during ticket `T0101` the script (`0002_AddTicketCreatorSession.sql`) was already committed in `a0a34a5` (`git status -s` in `gray-factory-mcp` is clean), but not yet published to `D:\.DEV\gray-factory-2\` (`server\GrayFactory.Mcp.Server.dll` is dated `14.12.2026 16:20`). The script `0002`, committed and checked in `T0102`/`T0103`, should not be changed — extending the schema to `Tasks` and `Journal` must go as a **separate migration `0003`**. At the same time, since no live `state.db` has been moved to `0002` yet, and every publication of a migration requires stopping sessions and boards `5180`/`5182` at the same time, backing up the `lab`, `cryptan-one` and `ingestion-lab` databases and updating the shared binaries (old ones crash with `DatabaseSchemaTooNewException`), it pays off to implement `0003` **before the first rollout of `D:\.DEV\gray-factory-2\`** and apply `0002 + 0003` in one window (without touching the hooks). The alternative is to roll out the ready `a0a34a5` with Level 1 on the board now and move `0003` to a second rollout.
- **Compatibility of the SVG icons and layouts with Deep Sea:**
  - The four-pointed spark is taken by the canonical `NEW` state (`StateIcon.tsx:100-106`, `#7dd3fc`), the Play triangle by `IN_PROGRESS` (`#38bdf8`), the green/emerald color by the age scale (`#a3e635`, `#5db83a`) and `DONE` (`#2ee8a5`), yellow/peach/pink/sage by the role badges (`styles.css:11`). So orthogonal silhouettes and colors were chosen for the client icons: an **8-ray terracotta sunburst** (`#e68867`) for Claude Code, a **floating cornflower `Λ` arch with a sphere** (`#7aa8ff`) for Antigravity, a **6-petal platinum knot** (`#dce6f0`) for Codex and a **dashed terminal `>_`** (`#94a3b8`) as a universal fallback for future slugs; `null` draws nothing (`0px`).
  - In the tree cards (`TicketTreeView.tsx:40-41`, a hard size of `220×132`) and kanban cards (`.kanban`, columns from `160px` in `styles.css:98`) the top right corner is already taken by the colored role badge `RolePlate`. Placing long icon pairs or extra pills in `.n-top`/`.card-top` (Options A and C) causes crowding and line wrapping on narrow ticket cards, whereas **Option D (two-level)** takes exactly `14–18px` on the card (one icon + an `8px` micro handover marker), keeping full readability in dense columns and `220×132` trees, and moves the full breakdown "Created → Taken → Last move" with 8-character hashes into the tooltip, `TaskDetail` and `TicketDialog`.

## INCONCLUSIVE

- **`UNCHECKED` — the actual contents of the live `state.db` databases (`lab`, `cryptan-one`, `ingestion-lab`):** under the direct ticket restriction, the `state.db` files were not opened. The volumes of legacy data (`lab`: 6 tasks, 103 tickets, 200 `Journal` rows; `ingestion-lab`: 68 tasks, 826 tickets, 894 `Journal` rows) are confirmed from the report `T0103_20261215-1751_TESTER_creator-session-claude-live_report.md:10, 43`; the number of `526` tickets for `cryptan-one` is taken from the context of the `T0104` task statement as `UNCHECKED`.
- **`UNCHECKED` — live behavior of the hook and server for `antigravity` and `codex`:** from report `T0103:20` it follows that the live check of `T0101` on Antigravity has not been done yet (planned separately), and there is no `codex` support in `gray-factory-mcp` — the specific slug `"codex"` and the channel for delivering the session identifier for Codex are a design `HYPOTHESIS`.
- **`UNCHECKED` — visual assessment of the mockup `DOCS/board/client-badges/index.html` on the owner's real monitor:** the standalone JS/DOM rendering of all modes was checked through `node`, but launching a headless Edge render returned an empty dump (probably delegation to an open profile without a separate `--user-data-dir`), so the live perception of contrast and scaling of the 14px glyphs on screen is left to the owner's eyes.

## FACTS

### Delivered

#### 1. Data audit: 3 entities of the request, Level 1 vs Level 2 and choosing the migration moment

##### 1.1. Coverage matrix of the owner's question

| What the owner wants to see | Source of the event in MCP | What is in `0001` + `0002` (`T0101`) | Level 1 coverage (`0002` only) | Level 2 coverage (`0002` + `Journal.Client` / `Tasks`) |
|---|---|---|---|---|
| **Who created the ticket** | `get_or_create_ticket` | `Tickets.CreatedByClient` + `Tickets.CreatedInSessionId` (`TicketRecord.cs:30-31`) | **Yes** (forward into `BoardTicket`) | **Yes** |
| **Who moved / closed the ticket** | `commit_ticket`, `change_ticket_state` | Only `Journal.SessionId` without `Client`; `ITrackingReader` does not read `Journal` | **No** (only the ticket creator is visible) | **Yes** (from `Journal` or a denormalized `LastMovedByClient`) |
| **Who created the task** | `get_or_create_task` | Only `Journal.SessionId` for `CREATED` + `TASK`, without `Client`; no field in `Tasks` | **No** (empty for a new task without tickets; with tickets — only a guess from the set of tickets) | **Yes** (`Tasks.CreatedByClient` + `CreatedInSessionId` and/or `Journal`) |
| **Who took and moves the task** | `change_task_state` | `Tasks.ClaimedInSessionId` (without `Client`) + `Journal.SessionId` (without `Client`) | **Partly, as a heuristic `HYPOTHESIS`** (only if the same session created at least 1 ticket; otherwise the client is unknown) | **Yes** (`Tasks.ClaimedByClient` + `Journal.Client` on every `STATE_CHANGED`) |
| **Who carries out the role (`ANALYST`/`CODER`/…)** | Role subagent | Subagents do not call mutating tools (`LEAD_REQUIRED`, `ToolCallFilter.cs:32`); they work in the session of the lead that called them | The client of the lead who created the ticket is shown | The client of the lead who created and closed the ticket is shown |

##### 1.2. Analysis of Level 1 (minimum on top of `0002`, without a new database migration)

- **What has to change:** add `string? CreatedByClient, string? CreatedInSessionId` to `BoardTicket` (`src/GrayFactory.Board/BoardTicket.cs`) and to `BoardTicket` in the frontend (`board/src/model.ts`). The change is fully backward compatible with schema `0002` and `OpenExisting`.
- **Behavior on the task card (`TaskCard`):** aggregating the set of `CreatedByClient` over all tickets of the task (order by first/last ticket; deduplication, so that 6 tickets of one client do not produce 6 icons).
- **Honest limitations of Level 1:**
  1. A new task in `NEW` before the first ticket is created (or a task moved between states without new tickets) looks like `null`.
  2. The mixed scenario **"Antigravity created the task/ticket → Claude Code took it and saw it through"** is displayed inaccurately at task level (if Antigravity created the task and tickets `T0098`, `T0102`, and Claude Code only changed the task status and closed `T0102`, Level 1 will show only Antigravity on `T0102`, and on the task only those who created tickets).
  3. The existing field `BoardTask.ClaimedInSessionId` (`TaskDetail.tsx:98`) does not allow reliably deriving the client if that session created no ticket.

##### 1.3. Analysis of Level 2 (full tracking: `Journal.Client` + `Tasks`)

- **Minimal and clean Level 2 schema:**
  1. Add `Client TEXT NULL` (with the same `CHECK (Client IS NULL OR (length(Client) BETWEEN 1 AND 64 AND Client NOT GLOB '*[^a-z0-9-]*'))`) to the `Journal` table, plus a covering index `CREATE INDEX IF NOT EXISTS Journal_Entity_Id ON Journal (Entity, EntityKey, Id);` for fast reading of history with the board's 5-second poll.
  2. In `Tasks` add `CreatedByClient TEXT NULL`, `CreatedInSessionId TEXT NULL` (symmetric to `Tickets`, written in `GetOrCreateTask.cs:34` on insert) and `ClaimedByClient TEXT NULL` (written next to `ClaimedInSessionId` on `NEW -> IN_PROGRESS` in `ChangeTaskState.cs:35`).
  3. Pass `Client` through the base `TrackingCommand<TRecord>` (or `CommandContext`/a command parameter), so that `TrackingLeadTools.cs` gives `identity.Client` to all 5 commands and `AppendJournalLine` saves it in every `Journal` row.
  4. On the `GrayFactory.Board` side (`ITrackingReader` / a new summary query over `Journal` in `BoardSnapshotReader.Read()`):
     - For `BoardTask`: return `CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`, and also a summary from `Journal` — `LastMovedByClient`, `LastMovedInSessionId` and an ordered list of unique participant clients (`Clients`, for example `["antigravity", "claude-code"]`) + `HasMultipleSessions`.
     - For `BoardTicket`: return `CreatedByClient`, `CreatedInSessionId` and from `Journal` — `LastMovedByClient`, `LastMovedInSessionId` (who published/moved/closed the ticket).
  - **Why not `CallJournal` (`calls/*.jsonl`):** call journal files are created one per server process, are not indexed by SQLite, do not contain the owner's manual actions and before `T0101` contained `sessionHash: null` for Antigravity. The SQLite `Journal` is the only transactional and atomic store of entity history.

##### 1.4. Comparison: a new migration `0003` before the first rollout or a separate second rollout after `0002`?

Since `0002_AddTicketCreatorSession.sql` is already committed in `a0a34a5` and checked in `T0102`/`T0103`, changing the `0002` file itself is unsafe for databases already run/local ones. The only clean way to extend the schema is a **separate migration `0003`**, but the timing of its rollout gives two scenarios:

| Criterion | Option 2A: Write `0003` before publishing `D:\.DEV\gray-factory-2\` and roll out `0002 + 0003` together (Recommended) | Option 2B: Roll out `a0a34a5` (`0002`) now with Level 1 on the board, and do `0003` as a second rollout |
|---|---|---|
| **Number of stop windows in `D:\.DEV\gray-factory-2\`** | **One window** (`0001 → 0002 → 0003` in one server start): stop sessions and boards `5180`/`5182` once, back up 3 databases once and publish the binaries | **Two windows** (`0001 → 0002` now, then `0002 → 0003`), two cycles of old/new binary compatibility |
| **Preservation of the already checked `0002` (`T0101`)** | `0002` stays untouched; `0003` is added on top of it in `a0a34a5` | The same (`0002` does not change) |
| **Data completeness from day one** | Zero gap: tasks, task moves and ticket closures are written with `Client` right after the first rollout | All tasks and moves in the period between the first and second rollout will stay in the database with `Client = NULL` forever |
| **Does it affect the hooks (`hooks/`, `plugins/`)?** | **No.** The hooks already send `client` and `sessionHash` on all 12 tools; only `Tracking`/`Sqlite`/`Mcp.Server`/`Board` change | Does not affect the hooks in the second release either, but requires republishing `Server` + `Board` |
| **When it appears on the live board** | `CODER` + `REVIEWER` + `TESTER` for `0003` will be needed before the first rollout | `a0a34a5` can be rolled out right away, and the board starts with Level 1 (only ticket creators) |

**Explicit recommendation on data:** **Level 2 through a new migration `0003` (without changing the committed `0002`), done before publication to `D:\.DEV\gray-factory-2\` (Option 2A)**. Since `D:\.DEV\gray-factory-2\server\` is still on the build of `14.12.2026 16:20`, combining `0002 + 0003` in one rollout removes a second stop window of three projects and leaves no `NULL` gap in `Tasks` and `Journal`, while keeping `0002` unchanged.

##### 1.5. Contracts for edge cases

1. **Old and imported records (`client === null`):** no icon, caption or stub at all on any card (including the `826` `ingestion-lab` tickets, the `103` `lab` tickets and `TicketIndexImporter`). In the inspectors (`TaskDetail`/`TicketDialog`) a single neutral line is shown if desired only when there is neither client nor session, or the block is hidden altogether.
2. **Unknown future clients (`cursor`, `gemini-cli`, `windsurf`, …):** any valid slug `[a-z0-9-]{1,64}` missing from the dictionary of known SVG icons gets a single neutral fallback glyph (a dashed rounded terminal `>_` in the `--muted` tone `#94a3b8`), and in the text pill/tooltip — a deterministic 2-letter abbreviation from the slug segments (`cursor` → `CU`, `gemini-cli` → `GC`) and the full slug name. No `?` (so that it does not look like an error) and no layout breakage.
3. **Different sessions of one client (for example, two Claude Code windows or a session after `/clear`):**
   - **Do not duplicate** two identical icons `[Claude] → [Claude]` on the card: keep one client icon (in Option D — with a neutral micro dot `is-sess` of size `7px`), and show the difference of the 8-character prefixes (`cc:88a1c30f → cc:488532a1`) in the tooltip and in the `TaskDetail` / `TicketDialog` headers.
   - This is consistent with the existing `.slice(0, 8)` in `TaskDetail.tsx:98`.

---

#### 2. Design of the SVG client icons and check for conflicts in the Deep Sea palette

According to `board/src/styles.css` and `board/src/components/StateIcon.tsx`, the following visual channels are already taken on every card:
- **Card border (`2px solid`):** 6 age steps from `#a3e635` (light green) and `#d8cc45` (yellow) to `#f0693a` and `#ff2b2b` (red); closed ones have no border.
- **Card background:** `#242b30` (ordinary), emerald gradient `#1b3532 → #212d33` (`DONE`), muted pink/gray (`REJECTED`/`CANCELLED`), **a bright turquoise gradient `linear-gradient(135deg,#1c6a66,#2b8f88)` on the selected task `.card.sel`**.
- **Icons of the 8 states (`StateIcon.tsx`):** `NEW` (4-pointed star `#7dd3fc`), `IN_PROGRESS` (circle + Play `#38bdf8`), `IN_REVIEW` (lilac magnifier `#e879f9`), `PAUSED` (lavender pause with amber `#c084fc`/`#fcd34d`), `BLOCKED` (red octagon `#ef4444`), `DONE` (emerald-gold flag `#2ee8a5`/`#ffd166`), `REJECTED` (pink cross `#f43f5e`), `CANCELLED` (slate-amber crossed-out circle `#94a3b8`/`#fbbf24`).
- **Role badges (`Schema D`):** `ANALYST` `#e9d58a`, `CODER` `#b5d99c`, `TESTER` `#f0b48f`, `REVIEWER` `#e8a0c4` with dark text `#14181a`.

**SVG icon set (14×14 and 16×16 on `viewBox="0 0 20 20"`):**

| Client | Slug / Code | SVG geometry | Color accent | Quiet monochrome | Why there is no conflict |
|---|---|---|---|---|---|
| **Claude Code** | `claude-code` / `CC` | 8-ray radial sunburst with a dense center `r=2.7` | Warm terracotta `#e68867` + core `#f8b89f` | `#929ea3` (`#cbd5db` center); the color shows on hover and in the dialog | 8 rays and a warm terracotta tone are completely separate from the 4-pointed sky star `NEW` (`#7dd3fc`) and the `DONE` emerald |
| **Antigravity** | `antigravity` / `AG` | A sharp `Λ` delta arch with a floating sphere `r=2.0` below | Cool cornflower `#7aa8ff` + sphere `#bfd6ff` | `#929ea3` (`#cbd5db` sphere) | The vertical `Λ` arch with a floating dot does not resemble either the round Play of `IN_PROGRESS` or the lilac magnifier of `IN_REVIEW` |
| **Codex** | `codex` / `CX` | 6-petal geometric knot around a hollow hexagon | Light platinum `#dce6f0` | `#929ea3` | Without using green (`DONE`/`CODER`) or yellow (`ANALYST`); the hollow center reads clearly even at `14×14` |
| **Future client** | e.g. `cursor` / `CU` | Rounded dashed terminal `>_` | Neutral slate `#94a3b8` + `#cbd5e1` | `#929ea3` | Clearly reads as "another CLI/IDE client", is not perceived as an error (`?`/`!`) |
| **Old / import** | `null` | Nothing is rendered (`0px`) | — | — | Zero visual noise in columns with tens/hundreds of old records |

**An important finding about `.card.sel` (the selected turquoise card):** in the Deep Sea palette turquoise `#4fc9c0` is the accent color and the fill of `.card.sel` (`#1c6a66..#2b8f88`). So (1) no client uses turquoise `#4fc9c0` as its main color, and (2) in the "Color accent" mode on `.card.sel` a soft dark backing `rgba(12,18,21,.46)` is added under the client icon, while in "Quiet monochrome" the icon switches to `#d6efec`/`#ffffff` to match `.card.sel .ext` and `.card.sel .age`.

---

#### 3. Comparison of 4 layout options on the board

| Criterion / Surface | Option A: Top right corner | Option B: Bottom metadata line | Option C: Micro pill `CC`/`AG`/`CX` + filter | Option D (Recommended): Two-level |
|---|---|---|---|---|
| **Task card (`TaskCard`, from `190px`)** | In `.card-top` on the right: 1 icon or a pair `AG → CC`. Read quickly when scanning a column | In `.card-meta` before `in state 2m`. The top line is free, but with a long `68 tickets · 0 open` the line wraps into 2 lines more often | Pill `[icon CC]` or `[AG]→[CC]` in `.card-top` + a client filter panel in the board header | In `.card-top` on the right one quiet icon of the leading client (+ an `8px` micro dot of the creator's color on a handover); never breaks the line at `190px` |
| **Ticket tree (`TicketTreeView`, `220×132`)** | In `.n-top` before `RolePlate`. With `AG → CC` + `REVIEWER` it gets crowded in `196px` of inner space | In the right corner of `.n-foot` (opposite the `⑂`/`DONE` badges). The top line with `RolePlate` is clean, but on busy nodes with 2+ chips `.n-badges` competes for width | Two pills `[AG]→[CC]` + `[REVIEWER]` cause `.n-top` to wrap and eat the height of the fixed `132px` | In the bottom right corner of `.n-foot` — exactly 1 icon (`13px` + micro dot), the top `.n-top` with `StateIcon`, `Txxxx` and `RolePlate` is untouched, the `132px` height does not suffer |
| **Ticket kanban (`KanbanCard`, from `160px`)** | Very crowded next to `REVIEWER` in a narrow `160px` column | Requires rendering `.card-meta` even on closed tickets (`DONE`/`REJECTED`/`CANCELLED`, where `KanbanCard.tsx:40` currently hides it) | Overload of colored chips: `StateIcon` + `Txxxx` + client pill + `RolePlate` in `160px` | One compact icon in the bottom line on the right (next to `in state` or the short outcome on closed ones) — even and without noise |
| **Open tickets by role (`RoleBox`)** | Icon or pair right after `StatePill` | At the end of the line next to `#6 · 12m` | Pill `[CC]` after `StatePill` (works very well with filter highlighting) | Quiet icon (+ dot on a change) in the role line, without weighing down the text |
| **Change of client (`AG → CC`) and 2 sessions of one client** | The direction `AG → CC` is visible right away as a pair, but 2 sessions of one client are hidden in the tooltip | `AG → CC` is visible as a pair at the bottom of the card | As literal as possible (`[AG] → [CC]`), but heavy on dense lists | The card shows the current leading client + a colored dot of the previous one (or a white dot for a 2nd session); the full chain with 8-character hashes — on hover and in `TaskDetail` / `TicketDialog` |
| **Density (`DONE` with 68 tasks)** | Moderate noise with a large number of mixed tasks | Good vertical cleanliness at the top, but some cards grow in height | Visually noisy: a third kind of colored chips appears on every card | **Minimal visual noise**: 1 `14px` icon (especially in Quiet monochrome), zero grid breakage |

---

#### 4. Recommendation and questions for the owner

- **Recommended visual option:** **Option D (two-level)** with icons in the **Quiet monochrome** mode (by default quiet slate on cards, revealing the brand color on hover over the icon and inside the `TaskDetail` / `TicketDialog` headers) — or **Color accent**, if the owner wants to tell `Claude`/`Antigravity`/`Codex` apart across the whole board at first glance without hovering. In addition, from Option C it makes sense to add in the next step an **optional compact filter by client** to the board header (without turning the cards themselves into text pills).
- **Recommended option on data:** **Level 2 through a separate migration `0003` (`Journal.Client` + `Tasks.CreatedByClient`, `CreatedInSessionId`, `ClaimedByClient`), done before the first rollout to `D:\.DEV\gray-factory-2\`**, so as not to change the script `0002` already committed in `a0a34a5` while covering all three scenarios ("created a task / moved a task / created and moved a ticket") without a `NULL` gap in one stop window.

**Four short questions for the owner to choose:**

1. **Which migration and rollout plan do you choose (given that `0002` is already committed in `a0a34a5` but not yet deployed to `D:\.DEV\gray-factory-2\`)?**
   - **A (Recommended):** do not change `0002`, add migration `0003` (`Journal.Client` + `Tasks`) and roll out `0002 + 0003` together in one stop window — full data from day one, one rollout.
   - **B:** Roll out `a0a34a5` (`0002`) right away, show Level 1 on the board first (only ticket creators), and do `0003` as a second rollout later.
2. **Which card layout do we approve?** (after looking at `DOCS/board/client-badges/index.html`)
   - **A:** Option D (Recommended — one icon + a client change dot on the card, the full chain with hashes in the tooltip, `TaskDetail` and `TicketDialog`).
   - **B:** Option A (a `created → moved` pair right in the top right corner of the card).
   - **C:** Option B (everything in the bottom meta line, the top line untouched).
   - **D:** Option C (micro pills `CC`/`AG`/`CX` + a filter panel in the header).
3. **Which icon style do you choose by default?**
   - **A (Recommended for dense boards):** Quiet monochrome on cards (color appears on hover and in the `TaskDetail`/`TicketDialog` windows), so as not to argue with the age and status colors.
   - **B:** Color accent always (Claude terracotta / Antigravity cornflower / Codex platinum are visible instantly without hovering).
4. **Is a compact filter by client in the board header (as in Option C) needed in this same slice, even if Option D is chosen on cards?**
   - **A:** Yes, add a compact filter strip `All / CC / AG / CX / No client` to the board header.
   - **B (Recommended for the first release):** No, first only indicators, tooltip and the `TaskDetail`/`TicketDialog` headers.

### ChecksRun

1. Reading the task statement of ticket `MAIL/ANALYST/IN/T0104_20261215-1756_ANALYST_board-client-indicators.md`, the rules (`D:\.DEV\gray-factory\{router.md,principles.md,rules/common.md,rules/analyst.md,templates/analyst-report.md}`), the requirements `DOCS/board/requirements.md` and reports `T0098`, `T0100`, `T0101`, `T0102`, `T0103`.
2. Audit of the `gray-factory-mcp` source code (read only):
   - Schema and core: `0001_CreateSchema.sql`, `0002_AddTicketCreatorSession.sql`, `TaskRecord.cs`, `TicketRecord.cs`, `JournalEvent.cs`, `TrackingIdentifiers.cs`, `TrackingCommand.cs`, `CommandRunner.cs`, `ITrackingReader.cs`, `GetOrCreateTask.cs`, `ChangeTaskState.cs`, `GetOrCreateTicket.cs`, `CommitTicket.cs`, `ChangeTicketState.cs`, `TicketIndexImporter.cs`, `TaskRow.cs`, `TicketRow.cs`, `SqliteTrackingStore.cs`, `SqliteTrackingTransaction.cs`.
   - MCP server and hooks: `Program.cs`, `HookArguments.cs`, `ToolCallFilter.cs`, `CallJournal.cs`, `TrackingLeadTools.cs`, `TaskView.cs`, `TicketView.cs`, `ProbeResult.cs`, `ProbeTool.cs`, `hooks/anthropic-hook/AgentIdHook.cs`, `hooks/anti-gravity-hook/PreToolUseHook.cs`, `README.md`.
   - Board: `BoardHost.cs`, `BoardSnapshot.cs`, `BoardTask.cs`, `BoardTicket.cs`, `BoardSnapshotReader.cs`, `Program.cs`, `board/src/{App.tsx,model.ts,age.ts,api.ts,styles.css}`, `board/src/components/{StateIcon.tsx,StatePill.tsx,RolePlate.tsx,RoleBox.tsx,TaskLane.tsx,TaskCard.tsx,TicketCard.tsx,KanbanCard.tsx,TicketTreeView.tsx,TaskDetail.tsx,TicketDialog.tsx,DoneFlag.tsx,AgeLegend.tsx}`.
   - Git and deployment state: at the start of the analysis `T0101` was in the working copy on top of `9f2ce47`; by the time of the final cross-check `git -C "gray-factory-mcp" status -s` showed a clean working copy and commit `a0a34a5` (`feat: track ticket creator client and session with C# hooks and DbUp 0002`), and the binary `D:\.DEV\gray-factory-2\server\GrayFactory.Mcp.Server.dll` is dated `14.12.2026 16:20` (still before `0002`).
3. Check of the standalone HTML mockup `runtime\DOCS\board\client-badges\index.html` after the final edit:
   - Running the inline script in `node` (syntax parsing, simulation of DOM rendering of all combinations: 4 options `A/B/C/D` × 2 styles `color/mono` × 2 data levels `1/2` × 2 views `tree/kanban` × all tasks and tickets, a check of no BOM and no external URLs `http://`/`https://`/`//cdn`). Result: `FINAL CHECK PASS; bytes: 79651 BOM: false externalRefs: null gallery: 18449 lanes: 20268`.
   - The attempt to dump via `msedge.exe --headless --dump-dom` returned 0 characters (described in `INCONCLUSIVE`).

### EvidenceAndArtifacts

- [Interactive HTML mockup of client indicators](file:///runtime/DOCS/board/client-badges/index.html) — a standalone file (79 651 bytes, UTF-8 without BOM, without external CDNs): a gallery of 4 SVG icons and `null`, a check on 3 card backgrounds and a comparison with `StateIcon`/`RolePlate`, the switches "Color accent / Quiet monochrome", "Option A/B/C/D" and "Level 2 / Level 1", a fragment of columns with 5 cases and a dense `DONE`, `RoleBox`, `TaskDetail` (`Tree | Kanban`), `TicketDialog` and live tooltips with 8-character session prefixes.
- [0001_CreateSchema.sql](file:///gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/Scripts/0001_CreateSchema.sql#L6-L64) — no `Client` in `Tasks` and `Journal`.
- [0002_AddTicketCreatorSession.sql](file:///gray-factory-mcp/src/GrayFactory.Tracking.Sqlite/Scripts/0002_AddTicketCreatorSession.sql#L1-L4) — only `Tickets.CreatedByClient` and `Tickets.CreatedInSessionId` are present.
- [TrackingLeadTools.cs](file:///gray-factory-mcp/src/GrayFactory.Mcp.Server/TrackingLeadTools.cs#L17-L82) — discarding of `identity.Client` in 4 commands out of 5 while `HookArguments.Read` already works.
- [BoardTicket.cs](file:///gray-factory-mcp/src/GrayFactory.Board/BoardTicket.cs#L6-L27) — no `CreatedByClient` or `CreatedInSessionId` in the current board projection.
- [styles.css](file:///gray-factory-mcp/board/src/styles.css#L4-L167) — exact Deep Sea palette tokens, the 6-step age border, `.card[data-st="DONE"]`, `.card.sel` and column widths (`190px`, `160px`).
- [TicketTreeView.tsx](file:///gray-factory-mcp/board/src/components/TicketTreeView.tsx#L40-L41) — the fixed node size `220×132` and the `.n-top` / `.n-badges` layout (lines 586–660).
- [TaskDetail.tsx](file:///gray-factory-mcp/board/src/components/TaskDetail.tsx#L87-L100) — the current output of `taken by session` (line 98).
- [requirements.md](file:///runtime/DOCS/board/requirements.md#L62-L63) — rules for the owner's manual moves in the future interactive board.

## JUDGMENT

### Recommendations

1. **On data (if the owner approves Option 2A):** leave `0002_AddTicketCreatorSession.sql` from `a0a34a5` unchanged, add migration `0003` (`Journal.Client` with the index `Journal (Entity, EntityKey, Id)`, as well as `Tasks.CreatedByClient`, `Tasks.CreatedInSessionId`, `Tasks.ClaimedByClient`), forward `Client` through `TrackingCommand` and `TrackingLeadTools` (no need to touch the hooks), update `TaskView`, `BoardTask`, `BoardTicket` and add an aggregate of moves from `Journal` into `BoardSnapshotReader.Read()` — then roll out `0002 + 0003` to `D:\.DEV\gray-factory-2\` in one window.
2. **On data (if the owner chooses Option 2B):** in a separate UI ticket on top of the current `0002`, forward `CreatedByClient`/`CreatedInSessionId` into `BoardTicket`, show them on tickets and as a temporary aggregation of tickets on `TaskCard`, and then with a separate migration `0003` add `Journal.Client` and the `Tasks` fields without reworking the Option D interface.
3. **On the frontend (`board/src/`):** implement a single client registry and an SVG component `ClientIcon` (14px on cards, 13px in trees/inspectors), built in by **Option D** (one quiet icon + an `8px` micro dot of client/session change on the card, a rich chain with 8-character hashes in the tooltip and the `TaskDetail` / `TicketDialog` headers), with Storybook stories for all 5 client cases on the `card`, `DONE` and `.card.sel` backgrounds.

### LimitsOfAnalysis

- All conclusions on the C# server, migration and React components are based on static reading of the `gray-factory-mcp` sources (final state `a0a34a5`) and reports `T0098`, `T0100`–`T0103`.
- The `state.db` databases were not opened, the product code and installed plugins were not changed, a visual check of the mockup in a full GUI browser window was not done (only the syntax validity and full DOM generation in `node` were checked).

### IssuesAndRisks

- **Risk of mismatched expectations when choosing Level 1:** if `board` is rolled out with Level 1 on top of the current `0002`, the owner still will not see who created a task without tickets and who moved/closed tasks and tickets (the scenario `Antigravity created → Claude Code moved` will be hidden or inaccurate on tasks and closed tickets).
- **Risk of crowding on narrow cards:** if Option A or C is chosen instead of Option D, the top line around `RolePlate` may wrap in the 5-column kanban (`160px`) and in trees (`220×132`) with mixed tickets.
- **Risk of a double rollout:** choosing Option 2B (postponing `0003` to a second rollout after deploying `0002`) will lead to a second stop window of all sessions and boards in `D:\.DEV\gray-factory-2\`, and tasks and transitions created between the two releases will remain without `Client`.

### FollowUp

- **Owner / `LEAD`:** open `runtime\DOCS\board\client-badges\index.html` in a browser, click through the switches (`Color accent / Quiet monochrome`, `A / B / C / D`, `Level 2 / Level 1`) and answer the 4 questions from the "Recommendation and questions for the owner" section.
- **`LEAD` (after the owner's answers):** issue a coder ticket for migration `0003` / Level 2 in the backend (if Option 2A is chosen) and/or a coder ticket to implement `ClientIcon` + Storybook stories in `board/src/` and `GrayFactory.Board`.
