# `T0105` — Research: Obsidian vs Gray Factory Owner Board and the workflow

Role: `ANALYST`
Task: `7`
SourceTicket: `MAIL/ANALYST/IN/T0105_20261215-1803_ANALYST_obsidian-vs-board.md`

## Summary

- Did an inventory of the production Gray Factory system (`state.db` + `GrayFactory.Board` + `runtime/`), checked both running test instances (`http://127.0.0.1:5180/` and `http://127.0.0.1:5182/`), searched for current capabilities and verified examples of Obsidian through `search_web`, and assembled a gallery in Deep Sea style, [examples.html](../../../DOCS/research/obsidian-vs-board/examples.html).
- **Direct answer to "more or less for our tasks?":** for operational tracking of tasks, roles, tickets and `Txxxx` dependencies, Obsidian would give **substantially less** than the already working `GrayFactory.Board` (`5180` / `5182`). Replacing the board with Obsidian would break the strict transactional state machine (`state.db` + `LEAD_REQUIRED`), deprive the board of the 8 canonical state icons, the 6-step age border, role badges, the deterministic `Txxxx` tree with transitive reduction, the `50%` / `80%` column expansion, `Full screen` and proven operation at the LoadGen scale (`68` tasks, `826` tickets, `1452` links).
- **What else Obsidian would give (beyond the board):** a full-fledged knowledge base and research workshop over `DOCS/`, `PLANS/`, `HANDOFF.md`, ADRs and personal notes — full-text search, `Backlinks` + `Unlinked mentions`, the infinite 2D board `Canvas` (`.canvas`), `Excalidraw`, table-card slices with `Obsidian Bases` (core 1.9+) and `Dataview`, a cross-project view (`lab`, `cryptan-one`, `ingestion-lab`) in one window without mixing `state.db`, and also `Obsidian CLI` and MCP integrations (since February 2025 Obsidian is free for work too, with no mandatory commercial license).
- **Option C (Hybrid) is recommended:** `GrayFactory.Board` remains the operational display over `state.db`, and Obsidian works next to it as a knowledge base and visual laboratory. At the same time you **must not** open the root of `runtime/` as a vault directly (`runtime/BUILD/` holds `6 382` files at `1 908.75 MB`, including `110` unrelated `.md`, and `.obsidian/workspace.json` would litter next to `state.db`). The right scheme is a separate vault outside `runtime/` on the same drive `D:`, connected to the needed knowledge folders (`DOCS/`, `PLANS/`, `ARCHIVE/`) through NTFS Directory Junction (`mklink /J`).
- **Findings out of scope (`OUT_OF_SCOPE`):** `GrayFactory.Board` currently reads only `MAIL/` and images `/api/runtime-file` (there is no viewing of `DOCS/`, `PLANS/` and `HANDOFF.md` in the board); the `runtime/BUILD/` directory has grown to `1 908.75 MB` (`6 382` files); in the board itself, the owner's write actions and the age mode in days of project work from `DOCS/board/requirements.md` are not yet implemented.
- **Next step / the owner's decision:** choose a scenario (**A / B / C**); if **C** is chosen, decide which directories to connect to the owner's separate vault (only `DOCS/` + `PLANS/` + `ARCHIVE/` or also read access to `MAIL/`) and whether a link/button to external documents needs to be added to `GrayFactory.Board` (as a separate task).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- **`GrayFactory.Board` has no viewing of `DOCS/`, `PLANS/` and `HANDOFF.md`:** `BoardHost.cs` (`BoardHost.cs:8-10, 28-29`), `TicketDocumentReader.cs` (`TicketDocumentReader.cs:40-41`) and `MailPathResolver.cs` (`MailPathResolver.cs:13-30`) restrict reading Markdown strictly to the `MAIL/` folder, and `RuntimeFileResolver.cs` (`RuntimeFileResolver.cs:9-17, 64-68`) serves only 6 image formats. If the owner decides to stay with the board only (Option A), in the future it is worth considering a separate ticket for reading `DOCS/`/`PLANS/` directly from the board.
- **The size of `runtime/BUILD/` is `1 908.75 MB` (`6 382` files, including `110` `.md`):** found when measuring the structure of `runtime\`. This is the `nuget/`, `npm-cache/` cache and past verification builds (`T0092`–`T0103`, `publish-9d3a601`); having caches in the same `runtime/` root is critical for any file indexing tools, search and backup.
- **Deferred board features from `DOCS/board/requirements.md`:** in `GrayFactory.Board` (as of `9f2ce47` / test instances `5180` and `5182`) only calendar days of age still work (`age.ts:14-21`) with no switch to "days of project work", and there are no actions for changing statuses from the board (accept / return / cancel), planned as steps 2–3 of report `T0073`.

## CONCLUSIVE

- **Answer to the question "more or less for our tasks?":** Obsidian gives **less** for operational development management and ticket tracking. Our workflow relies on a strict contract: task and ticket statuses, `UpdatedAt`, `Outcome` and sessions (`ClaimedInSessionId`, `CreatedByClient`, `CreatedInSessionId`) live in the transactional SQLite `state.db` and are protected by the `LEAD_REQUIRED` rule (`README.md:45-49`), and task statements `MAIL/*/IN/*.md` are not edited after being issued (`principles.md:59`). In Obsidian the data lives in Markdown files and YAML frontmatter with no strict state machine, no role-based locking of changes and no understanding of bare `Txxxx` tokens (like `T0082`) as graph links.
- **The `Txxxx` link graph vs Obsidian Graph View / Local Graph:** in our task statements, references to tickets are written as `T0082` or paths `MAIL/.../T0082_...md`, not as `[[wikilinks]]`. According to the Obsidian documentation (`help.obsidian.md/plugins/graph` and reference materials on aliases/unlinked mentions), the standard `Graph View` builds edges **only from explicit links** (`[[...]]` or Markdown links), while `Unlinked mentions` finds only exact matches of a file name or YAML `aliases` (and our file name is `T0105_20261215-1803_ANALYST_obsidian-vs-board.md`, not `T0105`) and does not draw them on the global graph. Besides, Obsidian's force-directed graph without a directed layered layout and transitive reduction quickly degenerates with hundreds of nodes into a dense "hairball", whereas our `ticketLayout.ts` (`ticketLayout.ts:305-313, 385-459, 755-845`) builds a deterministic top-down tree with transitive reduction, 3-column packing of wide fans, highlighting of `cross` intersections and `cycle` arcs, and manual collapsing of `DONE` branches.
- **Answer to the question "what else would Obsidian give?":** Obsidian covers exactly the layer that `GrayFactory.Board` currently lacks: work with **meanings, knowledge and free research**, not with statuses. That is: (1) instant full-text search, `Backlinks` and `Unlinked mentions` over `DOCS/`, `PLANS/`, `HANDOFF.md` and `ARCHIVE/`; (2) the infinite board `Canvas` (`.canvas`) and `Excalidraw` for architecture diagrams and brainstorming; (3) `Obsidian Bases` and `Dataview` for custom tables/cards of research and notes; (4) a single cross-project vault for personal ideas and documentation of `lab`, `cryptan-one` and `ingestion-lab` without merging their `state.db`; (5) direct compatibility with AI agents through ordinary `.md` files and `Obsidian CLI` (`help.obsidian.md/cli`).
- **Comparison of 3 architecture options:**
  - **Option A (our board only):** minimal cost, but `DOCS/`, `PLANS/`, `HANDOFF.md` and future research under task #7 remain "invisible" in the board's web interface; no `Canvas`, cross-project search or an editor for the owner's notes.
  - **Option B (replace the board with Obsidian):** not advisable. We would have to manually duplicate and synchronize `state.db` into the YAML frontmatter of thousands of `.md` files (or give up `state.db`), lose the Deep Sea visual rigor (`8` `StateIcon`, the `2px` age border, `4` role badges, `50%`/`80%`, `Full screen`) and get a fragile bundle of third-party plugins inferior to our board at the volumes of `5182` LoadGen (`826` tickets).
  - **Option C (Hybrid — recommended):** `GrayFactory.Board` remains the owner's main operational console over `state.db`, and Obsidian is connected next to it as a tool for knowledge and design.
- **Technical conclusion on placing `.obsidian/` and `runtime/`:** you **must not** open `runtime\` directly as an Obsidian vault, for four reasons: (1) the Obsidian indexer would swallow `runtime/BUILD/` (`6 382` files, `1 908.75 MB`, `110` unrelated `.md`) and `RUNLOGS/` (`224` files); (2) the `.obsidian/` directory and the constantly changing `.obsidian/workspace.json` would end up in the service folder `runtime/` next to `state.db`; (3) when a file is renamed/dragged inside Obsidian, automatic link updating may move `MAIL/` files relative to `Tickets.TicketPath` in `state.db`; (4) when stored in Git without `.gitignore` for `.obsidian/workspace.json` there are constant conflicts. The solution is a separate vault (for example, `D:\.DEV\owner-kb\`) outside `runtime/`, with the knowledge folders on the same drive `D:` connected through NTFS Junction (`mklink /J`), without touching `BUILD/`, `RUNLOGS/`, `calls/` and `state.db`.

## INCONCLUSIVE

- **`UNCHECKED` — the actual behavior of Obsidian Graph View / Bases / Dataview on an export of `826` LoadGen tickets (`1452` links):** no live run opening or importing a copy of the LoadGen database in the Obsidian desktop client was done (within a research ticket without modifying systems and without installing applications). The conclusion about the "hairball" problem, the need for YAML properties for `Bases`/`Dataview` and the non-recognition of bare `Txxxx` tokens is based on the official Obsidian documentation and analysis of the source code of `TicketLinkIndex.cs` and `ticketLayout.ts`.
- **`UNCHECKED` — availability of all external image URLs directly from the owner's machine in a browser:** all the links and direct image URLs given were obtained and checked against the text of the `search_web` output, but an HTTP request directly from the owner's browser/network may depend on the availability of the GitHub CDN (`raw.githubusercontent.com`, `user-images.githubusercontent.com`) or `publish-01.obsidian.md`. For this case, in [examples.html](../../../DOCS/research/obsidian-vs-board/examples.html) each `<img>` got an `onerror` fallback with a link to the primary source.
- **`HYPOTHESIS` — absence of file conflicts in the hybrid scheme with subagents working and Obsidian open at the same time:** according to the Obsidian documentation, the client dynamically tracks external changes of local `.md` files, and on the same drive `D:` an NTFS Junction works transparently; however, a subagent writing a new report into `MAIL/` (if `MAIL/` is also mounted through a junction) while it is being edited/open in Obsidian was not checked live and requires keeping to the "`MAIL/` is read-only" mode.

## FACTS

### Delivered

#### 1. Inventory of the current Gray Factory system

Checked the source code of `gray-factory-mcp/board/src/`, `gray-factory-mcp/src/GrayFactory.Board/`, the requirements [requirements.md](../../../DOCS/board/requirements.md), the handoff [HANDOFF.md](../../../../HANDOFF.md) and the responses of both running test instances (`GET /api/board`):

| Object / Test instance | Recorded facts |
|---|---|
| **Test instance `5180` (`lab`)** | `http://127.0.0.1:5180/` &rarr; HTTP 200, response of `100 086` bytes (~97.7 KB), `7` tasks (`3` in `IN_PROGRESS`: `#4`, `#6`, `#7`; `4` in `DONE`: `#1`, `#2`, `#3`, `#5`), `105` tickets, `218` links, database `runtime\state.db`. `Open tickets by role` shows active `ANALYST` ones (`T0104`, `T0105`). |
| **Test instance `5182` (`LoadGen`)** | `http://127.0.0.1:5182/` &rarr; HTTP 200, response of `538 793` bytes (~526 KB), `68` tasks (all `DONE`), `826` tickets, `1452` links, database `D:\.DEV\ingestion-lab\ingestion-lab-agents-runtime\state.db`. No console/network errors. |
| **Tracking core (`state.db` + MCP)** | Single source of truth, SQLite with transactions, a state machine, a journal and `LEAD_REQUIRED` protection through `PreToolUse` hooks (`README.md:45-49`). With schema `0002` (in the working copy of `T0101`) tracking is extended with the fields `CreatedByClient` and `CreatedInSessionId`. |
| **Task columns (`App.tsx`, `TaskLane.tsx`, `laneWidth.ts`)** | 7 state columns (`NEW`, `IN_PROGRESS`, `PAUSED`, `BLOCKED`, `IN_REVIEW`, `DONE`, `CANCELLED`). Sorting of `DONE` and `CANCELLED` newest on top and scrolling up to `420–540px` (`T0094`, `model.ts:61-64`, `styles.css:72-78`). A `50%` / `80%` width switch in the header of any column (`T0096`, `laneWidth.ts:38-41, 77-142`): on `5182` the `DONE` column scrolls vertically in `Normal`, at `50%` rearranges into a 2-column grid of cards, at `80%` into a 4-column one, and all 6 empty columns shrink into narrow vertical strips (~48 px) with an icon and a counter `0`. |
| **Deep Sea visual system (`StateIcon.tsx`, `age.ts`, `styles.css`)** | 8 canonical colored SVG state icons (`StateIcon.tsx:10-153`); 4 colored role badges `ANALYST`/`CODER`/`TESTER`/`REVIEWER` following the `Chip` scheme (`styles.css:11, 131-134`); a single 2px age border of open cards from light-green "today" to red "30+ days" (`age.ts:5-21`, `styles.css:137-140`); closed ones have no border — `DONE` with emerald-gold highlight and a small flag, `REJECTED`/`CANCELLED` pale with a struck-through name (`styles.css:146-160`). |
| **Task tree and Kanban (`TaskDetail.tsx`, `TicketTreeView.tsx`, `ticketLayout.ts`)** | `Tree | Kanban` switch + `Full screen` button (`T0097`, `TaskDetail.tsx:102-132`, return by `Esc` with scroll restored). In `Tree`: a directed graph of `Txxxx` links from `MAIL/*/IN/*.md` (`TicketLinkIndex.cs:13-35`), transitive reduction (`ticketLayout.ts:305-313`), 3-column packing of wide fans (`ticketLayout.ts:754-845`), highlighting of `cross` intersections (amber dashed line) and cycles (coral arc), manual collapsing of `DONE` branches, external links `↗`/`↙`, start at `>= 70%` with the root on top (`treeViewportMath.ts:16, 36-38`) and `Fit` (on `#4` in `5180` — `53%` in `Full screen`). |
| **Document viewer (`TicketDialog.tsx`, `Markdown.tsx`, `remarkTicketLinks.ts`, `RuntimeFileResolver.cs`)** | A modal window (and `Full screen` expansion) with `Ticket` / `Report` tabs, GFM tables (`remark-gfm`), clickable `Txxxx` links (with a colored state and switching to `Report` if the path contains `_report.md` or `/OUT/`), breadcrumbs and `Back (Alt+←)`, display of 6 formats of local images (`/api/runtime-file`), board auto-refresh every `5` seconds (`App.tsx:50`). |
| **File profile of the lab's `runtime/`** | `MAIL`: `205` `.md` (`2.61 MB`); `DOCS`: `38` files / `3` `.md` (`8.18 MB`); `PLANS`: `7` files / `6` `.md` (`0.16 MB`); `ARCHIVE`: `1` `.md` (`0.03 MB`); `RUNLOGS`: `224` files / `0` `.md` (`5.00 MB`); `calls`: `5` `.jsonl` (`0.08 MB`); `BUILD`: `6 382` files / `110` `.md` (`1 908.75 MB`). |

**Key gaps of the current board:** (1) strictly read-only — you cannot read `DOCS/`, `PLANS/`, `HANDOFF.md`, ADRs or make personal notes; (2) no full-text search over all reports and plans; (3) the board is tied to one `--runtime-root` (for `lab` and `cryptan-one` and `ingestion-lab` these are different processes on different ports); (4) no free 2D board for design and diagrams (`Canvas` / `Excalidraw`).

---

#### 2. Comparison: Gray Factory Board vs Obsidian out of the box vs Obsidian with plugins

| The owner's task | Gray Factory Board (now) | Obsidian out of the box (Core) | Obsidian + plugins (`Bases`, `Dataview`, `Kanban`, `Projects`, `Excalidraw`) | Who gives more / verdict |
|---|---|---|---|---|
| **Strict status tracking of tasks and tickets** | **Yes:** SQLite `state.db`, transactions, journal, `LEAD_REQUIRED`, 7 task states and 5 ticket states, a subagent cannot substitute them. | **No:** only raw `.md` + YAML `Properties`, no state machine and no role-based locking. | **Weaker:** `Bases` / `Projects` can filter and edit YAML fields in `.md`, but `state.db` would have to be duplicated into ticket files (which would violate the rule of immutability of issued tickets, `principles.md:59`). | **Our board (much more)** |
| **Graph / tree of ticket links (`Txxxx`)** | **Yes:** the `TicketLinkIndex` parser recognizes bare `Txxxx` in text, builds a cascading DAG top-down, does transitive reduction, packs fans into 3 columns, marks `cross` and `cycle`. | **Weaker for tickets:** `Graph View` and `Local Graph` see **only** `[[wikilinks]]` / Markdown links. Bare `T0082` are not linked; `Unlinked mentions` requires exact names/aliases and does not draw edges in the graph; with hundreds of links a hairball appears. | **Weaker for tickets:** plugins like `Excalidraw` or `Base Graph` / `Graph Explorer` build force-directed or manual diagrams but do not replace a deterministic `Txxxx` tree with transitive reduction and `DONE` branches. | **Our board (for `Txxxx`), Obsidian Local Graph (for `DOCS/` notes)** |
| **Indicators of age, 8 states, 4 roles, `50%`/`80%`** | **Yes:** 8 `StateIcon`, 4 role badges, a 6-step 2px age border, closed ones without a border with a flag/strikethrough, `50%`/`80%` and empty columns squeezed into strips. | **No:** a standard file list and editor, no color indication of age and roles. | **Partly and expensive:** can be imitated through CSS snippets, formulas in `Bases` (computing days from `updatedAt`) or `Supercharged Links`, but without a dense multi-column `50%`/`80%` grid and custom icons at board level. | **Our board (much more)** |
| **Kanban and table slices** | **Operational kanban:** 7 task columns + `Tree \| Kanban` inside the selected task + `Full screen` + 4 blocks of open tickets by role. No arbitrary custom filters/tables. | **Bases (core 1.9+):** tables, cards, lists, kanban, filters and formulas over YAML properties with inline editing. | **`obsidian-kanban` + `obsidian-projects` + `Dataview`:** flexible custom tables, calendars, galleries, selection of tasks/checklists from text (in `Dataview`). But `obsidian-kanban` keeps the whole board in one `.md` list and cannot cope with 826 tickets. | **The board — for the operational display; Obsidian `Bases` — for analytical slices and catalogs** |
| **`LoadGen` scale (`826` tickets, `1452` links) and work of AI agents** | **Verified on `5182`:** `GET /api/board` (`538 KB`) every 5 s with the layout cache `computeLayoutStructuralKey`, SQLite WAL without races on writes from agents. | **Good for reading, but not for a display:** `Bases` quickly indexes 1000+ `.md` notes through the metadata cache, but if a file that an agent is overwriting is open, an editor buffer conflict is possible; `BUILD/` with 6382 files would clog the index if `runtime/` is opened. | **`Dataview` on complex `FLATTEN` over 1000+ files may lag;** `obsidian-kanban`'s single `.md` board file conflicts with multi-agent writing. | **Our board (safer and more stable under agents)** |
| **Reading and editing reports, tables, images, Mermaid** | **Reading only `MAIL/`:** GFM tables, clickable `Txxxx`, `Back (Alt+←)`, local images. **No:** Mermaid rendering, editing, viewing of `DOCS/`/`PLANS/`/`HANDOFF.md`. | **Natively strong:** Live Preview + Reading View, GFM tables, callouts, built-in **Mermaid.js**, PDF, images, full editing and tabs/split screen. But without auto-highlighting of bare `Txxxx` and without a link to statuses from `state.db`. | **Extra strong for knowledge:** `Excalidraw`, `Obsidian Git`, templaters (`Templater`), export, `Obsidian CLI` (`help.obsidian.md/cli`) and MCP servers for AI. | **Obsidian (much more for reading/editing the knowledge base and diagrams)** |

---

#### 3. What else Obsidian would give (that our board does not have and that need not be dragged into `GrayFactory.Board`)

1. **A single knowledge base over `DOCS/`, `PLANS/`, `HANDOFF.md` and "General research" (#7):** everything now scattered across Markdown files outside `MAIL/` opens in one fast interface with a folder tree, tabs and bookmarks.
2. **Full-text search, `Backlinks` and `Unlinked mentions`:** instant search across the whole body of reports and documentation (for example, by the word `DbUp`, `LEAD_REQUIRED`, `ticketLayout`, `5182` or ticket number `T0098`) plus an automatic list of all files where a given note or entity is mentioned.
3. **`Obsidian Canvas` (`.canvas`) and `Excalidraw`:** an infinite 2D space for drawing architecture diagrams, system dependency maps (`MCP server` &harr; `PreToolUse hooks` &harr; `state.db` &harr; `GrayFactory.Board`), analyzing hypotheses and attaching live `.md` files, PDFs, images and links to the diagrams.
4. **`Obsidian Bases` and `Dataview`:** creating your own dashboards (research register, ADR catalog, table of projects and their environments) with instant filtering, sorting and editing of YAML properties without writing C#/React code.
5. **The owner's cross-project space:** in one Obsidian window you can keep knowledge at once on `gray-factory-lab`, `cryptan-one`, `ingestion-lab`, the common `gray-factory` rules and the owner's personal notes — without mixing their isolated `state.db`.
6. **Integration with AI agents and no vendor lock-in:** everything stays in open local `.md` and `.canvas` (JSON Canvas); since February 2025 Obsidian is officially free for work/commercial activity too, and the built-in **Obsidian CLI** and third-party MCP servers let scripts and agents read and add to the owner's knowledge base directly.

---

#### 4. Evaluation of three architecture options and the nuances of `.obsidian/` in `runtime/`

| Option | Essence of the architecture | Pros | Cons and risks | Outcome |
|---|---|---|---|---|
| **A. Our board only** | Obsidian is not used; everything through `GrayFactory.Board` and a text editor/IDE. | Zero setup; no risk of littering `runtime/`. | `DOCS/`, `PLANS/`, `HANDOFF.md` do not open from the board; no full-text search over the report base, no `Canvas`, `Excalidraw` or the owner's personal notes; awkward to run task #7 "General research". | Acceptable, but the owner loses the layer of knowledge and diagrams. |
| **B. Replace our board with Obsidian** | Move task/ticket tracking into Obsidian (`Bases` / `obsidian-kanban` / `Projects` + YAML). | One tool for everything. | Loss of the transactional integrity of `state.db`, `LEAD_REQUIRED`, 8 `StateIcon`, the age border, the deterministic `Txxxx` tree, `50%`/`80%`, `Full screen`; breaking the contract of immutability of issued tickets; high risk of conflicts when several AI agents write and unmanageability at `826` tickets. | **Reject** (a regression on all key board requirements). |
| **C. Hybrid (Recommended)** | `GrayFactory.Board` (`5180`/`5182`) is responsible for operational tracking (`state.db`, tickets, tree, roles, age). Obsidian works next to it as a knowledge base, `Canvas` and research archive. | Keeps 100% of the reliability of the board and `state.db` + adds all the advantages of Obsidian for `DOCS/`, `PLANS/`, `HANDOFF.md`, `Canvas`, `Excalidraw` and cross-project notes. | Requires careful isolation of the `.obsidian/` folder from `runtime/`, so as not to index `BUILD/` and not mix service files with `state.db`. | **Recommended option**. |

##### Technical nuances of organizing the vault in Option C (`.obsidian/` and `runtime/`)

1. **Why `runtime\` must not be opened directly as a vault:**
   - Inside `runtime/` are `BUILD/` (`6 382` files, `1 908.75 MB`, including `110` `.md` inside packages/builds) and `RUNLOGS/` (`224` logs). Obsidian would index unrelated `.md`, and plugins/search/graph would start showing junk from builds.
   - The service folder `.obsidian/` (`app.json`, `workspace.json`, caches and plugin code) would be written into the `runtime/` root, where `workspace.json` is overwritten on every tab switch right next to `state.db` and `calls/`.
   - Inside Obsidian there is convenient refactoring (renaming/moving `.md` with automatic link updating). Accidentally moving a ticket out of `MAIL/<ROLE>/IN/` would break the `Tickets.TicketPath` binding in `state.db` or violate the rule of immutability of issued tickets.
2. **How to set up the hybrid correctly on Windows (`D:`):**
   - Create **a separate owner's vault outside `runtime/`** — for example, `D:\.DEV\owner-vault\` (`.obsidian/` lives there and only there).
   - Connect inside `D:\.DEV\owner-vault\projects\gray-factory-lab\` through **NTFS Directory Junction** (`mklink /J`) only the target knowledge folders on the **same drive `D:`**:
     - `docs` &rarr; `runtime\DOCS` (common documents, requirements, research, `examples.html` and others);
     - `plans` &rarr; `runtime\PLANS` (`P0`–`P4`);
     - `archive` &rarr; `runtime\ARCHIVE` (`00_STATE.md`);
     - if search over reports and tickets is needed: `mail-read-only` &rarr; `runtime\MAIL` (with the agreement not to rename or edit files in `MAIL/` from Obsidian; for `HANDOFF.md` a hardlink `mklink /H` can be made on the same drive `D:`, since it is a single one in the root).
   - **Mandatory precautions (per the official Obsidian help on symlink/junction and `.obsidian`):**
     - All junction targets must be on **one volume `D:`** (Obsidian warns about failures of file operations across the boundaries of different drives).
     - Never create a symlink/junction **inside** the `.obsidian/` folder itself.
     - Avoid circular links to parent directories.
     - If the vault will be under Git, add `.obsidian/workspace.json` and `.obsidian/workspace-mobile.json` to `.gitignore` right away.
     - In the Obsidian settings for such a vault, turn off `Automatically update internal links` or do not move files inside the linked `MAIL/` folders.

---

#### 5. A selection of real verified examples and pictures from the internet (5 Obsidian modes)

Below are collected only URLs actually obtained from the `search_web` output in this study, with an honest indication of the link type (direct screenshot URL / OpenGraph preview / documentation or GitHub page). An interactive gallery in Deep Sea style is laid out in [examples.html](../../../DOCS/research/obsidian-vs-board/examples.html).

| Obsidian mode | Direct image URLs (from the `search_web` output) | Picture type (honestly) | Pages with documentation and galleries |
|---|---|---|---|
| **1. Graph View and Local Graph** | `https://raw.githubusercontent.com/HEmile/obsidian-neo4j-graph-view/main/neo4j-graph-view/resources/styled_screenshot.png`<br><br>`https://ogimage.obsidian.md/og-image.png?title=Graph+view&description=Graph+view+is+a+core+plugin+that+lets+you+visualize+the+relationships+between+the+notes+in+your+vault.&logoUrl=https%3A%2F%2Fpublish-01.obsidian.md%2Faccess%2Ff786db9fac45774fa4f0d8112e232d67%2Ffavicon-96x96.png&siteName=Obsidian+Help` | 1st: a direct PNG screenshot of the `obsidian-neo4j-graph-view` plugin (colored clusters of the graph).<br>2nd: the official OpenGraph card of the help (a static PNG of the native Graph View is not published separately on `obsidian.md`). | [Obsidian Help — Graph view](https://help.obsidian.md/plugins/graph) |
| **2. Obsidian Canvas** | `https://obsidian.md/images/canvas/demo-help-vault.png`<br><br>`https://obsidian.md/images/canvas/canvas-lunaris13-full.png` | Both: direct official PNG screenshots from `obsidian.md` (a basic and an extended example of a 2D `.canvas` board). | [Official Obsidian Canvas page](https://obsidian.md/canvas)<br>[Obsidian Help — Canvas](https://help.obsidian.md/plugins/canvas) |
| **3. Obsidian Bases and Dataview** | `https://publish-01.obsidian.md/access/f786db9fac45774fa4f0d8112e232d67/Attachments/bases-noshadow.png`<br><br>`https://blacksmithgu.github.io/obsidian-dataview/assets/grouped-book-example.png`<br><br>`https://blacksmithgu.github.io/obsidian-dataview/assets/calendar_query_type.png` | 1st: a direct PNG screenshot of the `Bases` interface from the official help `help.obsidian.md`.<br>2nd and 3rd: direct PNG examples from the `obsidian-dataview` documentation. | [Obsidian Help — Bases](https://help.obsidian.md/bases)<br>[Blog: Obsidian 1.9](https://obsidian.md/blog/obsidian-1-9)<br>[GitHub: obsidian-dataview](https://github.com/blacksmithgu/obsidian-dataview)<br>[Dataview documentation](https://blacksmithgu.github.io/obsidian-dataview/) |
| **4. Kanban and Projects** | `https://raw.githubusercontent.com/mgmeyers/obsidian-kanban/main/docs/Assets/Screen%20Shot%202021-09-16%20at%2012.58.22%20PM.png`<br><br>`https://raw.githubusercontent.com/obsmd-projects/obsidian-projects/main/assets/board.png`<br>`https://raw.githubusercontent.com/obsmd-projects/obsidian-projects/main/assets/table.png`<br>`https://raw.githubusercontent.com/obsmd-projects/obsidian-projects/main/assets/calendar.png`<br>`https://raw.githubusercontent.com/obsmd-projects/obsidian-projects/main/assets/gallery.png` | All 5: direct PNG screenshots from the GitHub READMEs of the `obsidian-kanban` and `obsidian-projects` plugins (Board, Table, Calendar, Gallery views). | [GitHub: mgmeyers/obsidian-kanban](https://github.com/mgmeyers/obsidian-kanban)<br>[GitHub: obsmd-projects/obsidian-projects](https://github.com/obsmd-projects/obsidian-projects) |
| **5. Developer KB, Excalidraw and CLI/AI** | `https://user-images.githubusercontent.com/14358394/125160341-a546b180-e17c-11eb-9de8-d87fdc844c9c.jpg`<br><br>`https://obsidian.md/images/banner.png`<br><br>`https://opengraph.githubassets.com/06aa52ff82e8a208730b1ed74bb6aa2ce8e512a555dd33448d70692460402828/eugeniughelbur/obsidian-second-brain`<br>`https://opengraph.githubassets.com/a3c50b131a354d582aff23c461b6e4da6325d684c58a277c3615075eff43b900/jamesmcroft/obsidian-ai-second-brain` | 1st: a direct JPG screenshot from the README of `zsviczian/obsidian-excalidraw-plugin`.<br>2nd: the official interface banner of Obsidian on `obsidian.md`.<br>3–4: OpenGraph previews of GitHub repositories of Dev/AI Second Brain. | [GitHub: obsidian-excalidraw-plugin](https://github.com/zsviczian/obsidian-excalidraw-plugin)<br>[Excalidraw Wiki](https://github.com/zsviczian/obsidian-excalidraw-plugin/wiki)<br>[Obsidian Help — CLI](https://help.obsidian.md/cli) |

### ChecksRun

- **Reading of regulations and project context:** read `D:\.DEV\gray-factory-2\gray-factory\{router.md,principles.md,rules\common.md,rules\analyst.md,templates\analyst-report.md,templates\task.md}`, `gray-factory-mcp\AGENTS.md`, `README.md`, `HANDOFF.md`, `runtime\DOCS\board\requirements.md`.
- **Reading of the current board's code (`gray-factory-mcp`):** read `board/src/{App.tsx,model.ts,age.ts,styles.css}`, `board/src/components/{TaskLane.tsx,TaskDetail.tsx,TicketTreeView.tsx,TicketDialog.tsx,RoleBox.tsx,TaskCard.tsx,StateIcon.tsx,Markdown.tsx,laneWidth.ts,treeViewportMath.ts}`, `board/src/layout/ticketLayout.ts`, `board/src/markdown/remarkTicketLinks.ts`, `board/package.json`, `src/GrayFactory.Board/{BoardHost.cs,BoardSnapshotReader.cs,TicketDocumentReader.cs,MailPathResolver.cs,TicketLinkIndex.cs,RuntimeFileResolver.cs}`.
- **Read-only check of the live test instances (`5180` and `5182`) through `Invoke-WebRequest` + taking into account data of the live inspection from LEAD:**
  - `http://127.0.0.1:5180/api/board` &rarr; HTTP 200, `100 086` bytes, `tasks=7`, `tickets=105`, `links=218`, `db=runtime\state.db`.
  - `http://127.0.0.1:5182/api/board` &rarr; HTTP 200, `538 793` bytes, `tasks=68`, `tickets=826`, `links=1452`, `db=D:\.DEV\ingestion-lab\ingestion-lab-agents-runtime\state.db`.
- **Measurement of the structure and size of `runtime\` through `Get-ChildItem`:** confirmed exact counts of files/`.md`/sizes for `MAIL`, `DOCS`, `PLANS`, `ARCHIVE`, `RUNLOGS`, `calls`, `BUILD` (`state.db` was not accessed).
- **Search for current data and URLs on the internet through `search_web`:** ran 15 targeted queries on Graph View, Local Graph, Canvas, Bases, Dataview, `obsidian-kanban`, `obsidian-projects`, `obsidian-excalidraw-plugin`, Obsidian CLI/MCP, the behavior of Windows symlink/junction + `.gitignore` and the 2025 license.
- **Check of the created artifacts:** reread [examples.html](../../../DOCS/research/obsidian-vs-board/examples.html) and the final report, checked the UTF-8 encoding without BOM.

### EvidenceAndArtifacts

- [examples.html](../../../DOCS/research/obsidian-vs-board/examples.html) — an interactive Deep Sea gallery page with cards of 5 Obsidian modes, filters, lightbox viewing, direct links to sources and `onerror` fallbacks.
- [HANDOFF.md](../../../../HANDOFF.md) — the current architecture of test instances `5180`/`5182`, servers, hooks and the history of decisions.
- [requirements.md](../../../DOCS/board/requirements.md) — the approved requirements and the owner's decisions on the board (`T0065`–`T0097`).
- The board source code (relative to `gray-factory-mcp\`):
  - `board/src/App.tsx`, `board/src/components/TaskLane.tsx`, `board/src/components/laneWidth.ts` (`50%`/`80%`, `T0096`);
  - `board/src/model.ts` (`orderLaneTasks`, `T0094`), `board/src/age.ts` (6 age steps);
  - `board/src/components/TaskDetail.tsx` (`Tree | Kanban` + `Full screen`, `T0097`);
  - `board/src/components/TicketTreeView.tsx`, `board/src/layout/ticketLayout.ts`, `board/src/components/treeViewportMath.ts`;
  - `board/src/components/TicketDialog.tsx`, `board/src/components/Markdown.tsx`, `board/src/markdown/remarkTicketLinks.ts`;
  - `src/GrayFactory.Board/BoardHost.cs`, `src/GrayFactory.Board/TicketLinkIndex.cs`, `src/GrayFactory.Board/RuntimeFileResolver.cs`.

## Recommendations

1. **Adopt Option C (Hybrid):** keep `GrayFactory.Board` as the main operational display over `state.db` (for tasks, roles, age, the `Txxxx` tree and the `5182` scale), and use Obsidian next to it as a knowledge base, research storage (#7) and a `Canvas` / `Excalidraw` sheet.
2. **Do not open the `runtime/` root as a vault:** create a separate vault (for example, `D:\.DEV\owner-vault\`) outside `runtime/`, so that `.obsidian/` does not lie next to `state.db` and `BUILD/` (`1.91 GB`, `6 382` files) does not get into the index.
3. **Connect the knowledge folders through NTFS Junction on drive `D:`:** mount `DOCS/`, `PLANS/`, `ARCHIVE/` (and, if desired, `MAIL/` into a separate subfolder strictly for reading/search), turn off automatic link updating on file moves in the Obsidian settings and do not rename files of `MAIL/`.
4. **What definitely NOT to move into Obsidian:** status tracking of tasks/tickets, the role kanban and the `Txxxx` dependency graph — for this in Obsidian you would have to break the `state.db` model and lose the visual precision of our board.
5. **What to keep in Obsidian right away:** notes and reports of task #7 "General research", `Canvas` / `Excalidraw` architecture diagrams, a register of projects (`lab`, `cryptan-one`, `ingestion-lab`) through `Obsidian Bases`, and also quick drafts before issuing tasks to the lead.

## JUDGMENT

### LimitsOfAnalysis

- All conclusions about the current system are based on direct reading of the code of `gray-factory-mcp/board/` and `src/GrayFactory.Board/`, the requirements, `HANDOFF.md`, live responses of `GET /api/board` on `5180`/`5182` and information from LEAD's live browser inspection; the `state.db` files were not accessed.
- Obsidian's behavior was assessed from the official documentation (`help.obsidian.md`, `obsidian.md/blog`) and plugin repositories without running a local Obsidian instance on LoadGen data.
- The verified external URLs and screenshots are limited to what `search_web` returned in this session.

### IssuesAndRisks

- **Risk of littering and corrupting `TicketPath` when `runtime/` is opened directly in Obsidian:** if the whole of `runtime/` is opened, indexing of `BUILD/` will slow the vault down, and an accidental drag/rename of a file in `MAIL/` inside Obsidian will desynchronize the `TicketPath` path in `state.db` with the file system. It is removed by strictly moving `.obsidian/` into a separate vault and a junction only to the needed subdirectories.
- **Risk of graph degradation on large tasks (`hairball`) when trying to replace the board's tree with Graph View:** without a directed layered layout and transitive reduction, `73`-ticket branches (as in `LoadGen`) would lose readability in Obsidian.
- **Risk of external screenshots in `examples.html` going stale:** the links lead to external domains (`obsidian.md`, `publish-01.obsidian.md`, `raw.githubusercontent.com`, `user-images.githubusercontent.com`); if the CDN changes or there is no internet, the built-in `onerror` redirect to the source will work.

### FollowUp

- **The owner** looks at [examples.html](../../../DOCS/research/obsidian-vs-board/examples.html) in a browser and chooses a scenario (**A / B / C**).
- If **Option C** is chosen, the owner (or **LEAD** as a separate task outside `gray-factory-mcp`) determines the set of folders for a separate vault on `D:` (for example, `D:\.DEV\owner-vault\` with a junction to `DOCS/`, `PLANS/`, `ARCHIVE/`, and likewise for `cryptan-one` / `ingestion-lab`).
- If it is desired to open `DOCS/` and `PLANS/` straight from the `GrayFactory.Board` interface (without Obsidian), **LEAD** takes this out as a separate `ANALYST`/`CODER` ticket over `BoardHost.cs` (not required within the current task #4/#7).
