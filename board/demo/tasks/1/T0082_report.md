# `T0082` — Links between tickets, an index without schema changes and variants of the task view on the board

Role: `ANALYST`
Task: `1`
SourceTicket: `MAIL/ANALYST/IN/T0082_20261215-0034_ANALYST_board-task-links.md`

## Summary

- A full parse of the live ticket and report files was done without opening `state.db`: in the lab 82 tickets (`82 IN`, `78 OUT`), in `cryptan-one` 527 unique tickets (`529 IN`, `521 OUT`, 2 numbers are duplicated by `CODER`/`LEAD` pairs).
- `T\d{4}` links are present in the vast majority of task statements: `76/82` (`92.7%`, `177` unique valid edges) in the lab and `458/527` (`86.9%`, `1278` valid edges) in `cryptan-one`. A critical parsing finding: the pattern `\bT\d{4}\b` loses `+44` edges (`+33%`) in the lab and `+39` in `cryptan-one`, because in paths like `T0065_20261214...md` the `_` character is a word character; the safe boundary `(?<![A-Za-z0-9])T[0-9]{4}(?![0-9A-Za-z])` gives 100% coverage of paths with `0` false positives.
- The owner's decision to build the graph strictly from task statements (`MAIL/*/IN/`) is confirmed: adding reports (`MAIL/*/OUT/`) contributes `+51` extra edges in the lab (mostly retrospective lists and 1 forward edge `T0064 → T0065`) and `+413` in `cryptan-one`, of which `153` (`37.0%`) are forward links to future tickets (noise from rework and release summaries).
- The "tree-likeness" check showed: the raw graph looks tangled (`72.0%` in lab and `65.3%` in `cryptan-one` have `2+` parents), but almost half the edges are **transitive shortcuts** (`A→B→C` + `A→C`: `46.9%` in lab, `49.5%` in `cryptan-one`). After transitive reduction and scoping by task, the lab's live Task #1 (`T0065`–`T0082`) turns into a **100% clean downward tree**, and overall the share of nodes with `2+` direct parents drops to `19.5%` (lab) and `26.4%` (`cryptan-one`), where most are normal synthesis/review; the truly suspicious signals are counter cycles of parallel tickets (`0` in lab, `18` in `cryptan-one`, 100% from simultaneous batches) and chains of `REJECTED`/`CANCELLED` refusals.
- Designed: an in-memory cached `TicketLinkIndex` service in `GrayFactory.Board` without changing the `state.db` schema and without new NuGet packages (serving `links` right in `GET /api/board`) and a light remark AST plugin (~35 lines of TypeScript, no new npm packages) for clickable `Txxxx` in `Markdown.tsx` with "Back" history, breadcrumbs and preservation of the `Full screen` mode.
- Created the index `DOCS/board/task-view/index.html`, 3 self-contained clickable HTML mockups in the Deep Sea style on live lab tickets (`variant-1-downward-tree.html`, `variant-2-tree-inspector.html`, `variant-3-subway-hybrid.html`) and their PNG previews; all mockups include a proposed canonical set of color icons for all 8 states of tasks and tickets (including a bright emerald-gold flag and a lively card tint for `DONE`).
- Recommendation: take **Variant 1 ("Downward tree with branches")** as the base, as a switchable mode next to the existing `T0078` kanban (an element of Variant 3), and leave the side split inspector (Variant 2) as a second-step option for large investigations.
- A failure during the work (fixed): in the first measurement `\bT\d{4}\b` did not capture file paths, and the first headless Edge call did not save a PNG without `--user-data-dir` and waiting for the process; both steps were rechecked and brought to a clean result.
- Limitation of the analysis: the exact current ticket states in `state.db` after `T0075` were not read (opening `state.db` is forbidden, marked `UNCHECKED`), in the mockups they are reconstructed from the `MAIL/` files and the `T0075` report.
- Noted in `OUT_OF_SCOPE`: when following `Txxxx`, in the current `App.tsx:145` the prop `key={openedTicket.ticketId}` on `<TicketDialog>` will reset the `fullScreen` state (must be considered at implementation), and in `cryptan-one` 2 pairs of duplicated `IN` files for one number were found (`T0451`, `T0463`).
- Decisions required from the owner: (1) choose a visualization variant (Variant 1 / 2 / 3 or a 1+3 hybrid); (2) approve the canonical set of color icons for the 8 states and the bright emerald-gold `DONE` flag; (3) confirm showing transitive links hidden by default (with a toggle) and showing cross-task links as external chips that do not break the task tree; (4) confirm including `links` right in `GET /api/board` without a new endpoint.

## FAILED

- In the first analysis pass the Python script used the regular expression `\bT\d{4}\b`, which did not fire on file names like `MAIL/ANALYST/OUT/T0065_20261214-2121_ANALYST_board-design_report.md` (the `_` character belongs to `\w`). The problem was found by checking the difference between the expressions, the script was rewritten to the boundary `(?<![A-Za-z0-9])T\d{4}(?![0-9A-Za-z])`, all measurements were retaken.
- On the first attempt to render the PNG previews through `msedge.exe --headless=new` the files were not created, because the GUI process on Windows ended the PowerShell call asynchronously without a dedicated profile. Fixed by passing `--user-data-dir` to a temporary scratch directory and `Start-Process -Wait`; all 4 PNG previews were rendered (`exit=0`) and checked visually.

## BLOCKED

none

## OUT_OF_SCOPE

- `gray-factory-mcp/board/src/App.tsx:145` — `<TicketDialog key={openedTicket.ticketId} ... />` recreates the component when `openTicketId` changes, which, once clickable `Txxxx` transitions inside the modal window are introduced, will reset the `fullScreen` mode. When implementing clickable links it is worth lifting `fullScreen` higher or removing `key` (resetting only the scroll and the tab).
- `D:/.DEV/cryptan-one-runtime/MAIL/` — two duplicate `TicketId` in different roles were found (`T0451`: `CODER/IN` and `LEAD/IN`; `T0463`: `CODER/IN` and `LEAD/IN`). For the `GrayFactory.Board` parser this is not critical, because the host takes the single canonical `TicketPath` from `ITrackingReader`, but in a mass scan of the directory without the database this must be considered.

## CONCLUSIVE

- **Question 1 (the real picture of links and tree-likeness):** the task statement graph in both projects is dense (`92.7%` of tickets with links in lab, `86.9%` in `cryptan-one`), fully acyclic in the lab (`0` cycles, `0` forward links) and almost acyclic in `cryptan-one` (`18` cycles for `527` tickets, 100% caused by paired/triple tickets issued in one batch `0–30` minutes apart). The main factor of "visual tangledness" is not process errors but **transitive shortcuts** (`46.9%` of edges in lab, `49.5%` in `cryptan-one`). After transitive reduction and scoping by task the tree reads cleanly (`100%` clean tree in Task #1; `19.5%` of nodes with `2+` parents across the whole lab and `26.4%` in `cryptan-one`). The remaining `2+`-parent nodes are mostly routine synthesis/review (share among `REVIEWER`: `33.3%` in lab, `30.1%` in `cryptan-one`), so they should be shown with a calm **amber dashed line**, while what should be highlighted as a **suspicious signal** is **cycles / counter links**, **branches with `REJECTED`/`CANCELLED`**, and **multiple merges (`3+` branches)**.
- **Question 2 (task statements versus reports):** the owner's decision to build the graph only from `MAIL/*/IN/*.md` is confirmed by the figures. The `OUT` reports in `cryptan-one` add `413` edges, of which `153` (`37.0%`) point forward (`dst > src`), and in the lab they add `51` edges of a mostly overview nature (`T0003` lists `T0001–T0003`, `T0064` writes about the next number `T0065`) and nonexistent codes (`T9999` ×7, `T0000` ×1).
- **Question 3 (parsing heuristic and index without changing `state.db`):** a 6-step filter (path-aware regex + cutting out fenced code blocks + ignoring self-ref + checking against the live `HashSet<string>` from `ITrackingReader` + excluding `WriteAllowlist`/`Outputs` and "Not in" lines in `Scope` + transitive reduction within a task) gives a clean graph without hard blacklists and without changing `state.db`. A `(FullPath, LastWriteTimeUtc, FileLength)` cache in the singleton service `TicketLinkIndex` makes it possible to serve `links` right inside `GET /api/board` without new NuGet packages and extra HTTP requests.
- **Question 4 (clickable `Txxxx` in the viewer):** on top of the already installed `react-markdown ^10.1.0` and `remark-gfm ^4.0.1` an own remark AST plugin is enough (~35 lines of TS, `0` new npm packages), which walks `text` and `inlineCode`, does not touch `code` blocks and existing `link` nodes, checks that the ticket exists in `ticketsByNumber`, picks the `Report` tab for `/OUT/..._report.md` paths and keeps a "Back" history stack + breadcrumbs.
- **Question 5 (mockups and canonical icons):** 3 self-contained clickable mockups in the Deep Sea theme on live lab data were prepared, with a single set of color SVG icons for all 8 states (a bright emerald-gold flag and a livelier tint for `DONE` without breaking the rule "no 2px age border on closed ones"). Recommended is **Variant 1 (downward tree)** together with a switch to the existing kanban (`T0078`).

## INCONCLUSIVE

none

## FACTS

### Delivered

#### 1. Exact measurements of `T\d{4}` links for the lab and `cryptan-one`

The comparison was done by a read-only Python parse of all `.md` files in `MAIL/*/IN/` and `MAIL/*/OUT/` of both projects (the `state.db` files were not opened).

| Metric | `gray-factory-lab` | `cryptan-one` |
|---|---|---|
| `IN` files / unique `IN` tickets | `82` / `82` | `529` / `527` |
| `OUT` files / unique `OUT` reports | `78` / `78` | `521` / `517` |
| `IN` tickets with at least 1 valid link (`dst != src`, `dst ∈ IN`) | `76 / 82` (`92.7%`) | `458 / 527` (`86.9%`) |
| Valid edges in `IN` (path-aware regex) | `177` | `1278` |
| Valid edges with the naive `\bT\d{4}\b` (losses on `_` paths) | `133` (`−44`, `−24.9%`) | `1239` (`−39`, `−3.1%`) |
| Tickets with a self-reference (`src == dst`) | `82 / 82` (`100%`) | `527 / 527` (`100%`) |
| Nonexistent `T\d{4}` in `IN` (mentions) | `T9999` (4), `T8421` (1) | `0` |
| Valid links inside fenced code blocks (`IN`) | `0` | `0` (`1` in `OUT`) |
| Backward (`dst < src`) / forward (`dst > src`) links in `IN` | `177` / `0` | `1251` / `27` (`2.1%`) |
| Directed cycles in `IN` | `0` | `18` |
| Transitive edges (`A→B→C` and `A→C`) in `IN` | `83 / 177` (`46.9%`) | `619 / 1251` (`49.5%`) |
| Direct edges after transitive reduction | `94` | `632` |
| Distribution of parent count (raw `0 / 1 / 2+`) | `6 / 17 / 59` (`72.0%` `2+`) | `73 / 110 / 344` (`65.3%` `2+`) |
| Distribution of parent count (after reduction `0 / 1 / 2 / 3 / 4`) | `6 / 60 / 14 / 2 / 0` (`19.5%` `2+`) | `73 / 315 / 105 / 29 / 5` (`26.4%` `2+`) |
| Edges within one `Task` / cross-task / with an empty `Task` | `19 / 6 / 152` | `20 / 47 / 1211` (empty `Task` in `489/527`) |
| `IN` vs `OUT` comparison: only `IN` / in both / only `OUT` | `76` / `101` / `51` | `624` / `654` / `413` |
| Of the `OUT`-only edges: backward / forward (`dst > src`) | `50` / `1` (`T0064→T0065`) | `260` / `153` (`37.0%` forward!) |

**Distribution of unique edges in `IN` by section (top 8):**

- **`lab`:** `RequiredReads` (`145`), `Inputs` (`78`), `Summary` (`31`), `Scope` (`25`), `Acceptance` (`18`), `Steps` (`17`), `_TITLE_` (`17`), `Checks` (`13`), `ReadAllowlist` (`5`), `WriteAllowlist` (`1`).
- **`cryptan-one`:** `RequiredReads` (`1018`), `Inputs` (`203`), `Steps` (`175`), `Scope` (`162`), `Digest` (`134`), `ReadAllowlist` (`109`), `Acceptance` (`39`), `_TITLE_` (`32`), `Checks` (`25`), `WriteAllowlist` (`18`).

**Share of nodes with `2+` parents after transitive reduction by role:**

| Role | `lab` | `cryptan-one` |
|---|---|---|
| `ANALYST` | `8 / 26` (`30.8%`) | `22 / 84` (`26.2%`) |
| `CODER` | `5 / 34` (`14.7%`) | `72 / 264` (`27.3%`) |
| `REVIEWER` | `3 / 9` (`33.3%`) | `25 / 83` (`30.1%`) |
| `TESTER` | `0 / 13` (`0.0%`) | `20 / 95` (`21.1%`) |

**Live examples of noise and anomalies found while reading the files:**

1. **Collision with invented mockup tickets (`T0072` in lab):** in `T0072` (`Task=1`) the line `Scope: - Not in: ... moving the row of ticket T0057` and `Inputs: ... in the task's ticket table (T0059)` refer to *made-up* tickets inside `board-mockup-6.html`, whose numbers happened to coincide with the real lab tickets `T0057` and `T0059` (`Task=none`). The "Not in" filter in `Scope` + scoping the tree to the current task fully remove this noise.
2. **An example of a template number in a task statement (`T0082` in lab):** the line `ignore the template T0001/T8421/Txxxx` produces `T8421` (cut off by the database check) and `T0001` (cut off by scoping to `Task=1`).
3. **Cross-task links (`lab` Task #1 ↔ #2 ↔ #3):** all 6 cross-task edges of the lab are real and meaningful (`T0074 [Task 1] → T0076, T0077 [Task 3]`, `T0076, T0077 [Task 3] → T0078 [Task 1]`, `T0074 [Task 1] → T0079 [Task 2]`). In the Task #1 tree it is better to show them as clickable external chips (`↗ Task #3: T0076`) or to include them with a toggle for adjacent tasks.
4. **The nature of all 18 cycles in `cryptan-one`:** of the `27` forward links `23` (`85.2%`) connect tickets with **the same timestamp** (issued as a batch, for example `T0053`/`T0054`/`T0055` from `20261129-2035`, `T0451`/`T0452`/`T0453` from `20261210-2140`, `T0512`/`T0513` from `20261212-1543`), and the remaining `4` differ by `8–30` minutes (`Δ ≤ 4` in number). This is a real signal of tight parallel coupling of tickets, which is useful to highlight on the graph with an orange-coral arc and a `↻ cycle` badge.
5. **The nature of noise in `OUT`:** in `lab` the report of `T0064` mentions `T0065` (the expected next number), `T0003` — the range `T0001–T0003` from `00_STATE.md`, `T0033` — all the early migrations in a summary table; in `cryptan-one` reports appended after rework massively refer to future release tickets (`T0025 OUT → T0032`, `T0028 OUT → T0034`, `T0035 OUT → T0037`).

**Answer to the hypothesis about the "suspiciousness" of non-tree links:**

- The raw graph without transitive reduction cannot be considered an indicator of problems (otherwise `~70%` of normal tickets would be red).
- After transitive reduction **a single merge of 2 branches** (`~20%` of tickets) is mostly routine synthesis or review (marked with a calm amber dashed line, no alarm).
- **Real attention signals for the owner** (implemented as filters in the mockups): (a) counter links / cycles (`dst > src` or `A ↔ B`); (b) `REJECTED` / `CANCELLED` nodes and long fix branches after them; (c) a merge of `3+` branches; (d) open tickets with a red age border.

---

#### 2. Parsing rules and architecture of a cached index in `GrayFactory.Board` (without changing `state.db`)

**Extraction algorithm (6 rules):**
1. **Source:** only the task statement file `TicketRecord.TicketPath` inside `MAIL/` (through the existing check `ResolveInsideMail` from `TicketDocumentReader.cs:75`). Reports are not indexed into the graph.
2. **Regex:** `(?<![A-Za-z0-9])T[0-9]{4}(?![0-9A-Za-z])` (Source-Generated `[GeneratedRegex]` in C#). Covers text (`T0074`), inline code (`` `T0074` ``), and file paths (`MAIL/CODER/OUT/T0074_..._report.md`), does not catch ISO dates and glued strings.
3. **Ignoring code:** lines inside fenced code blocks (` ``` ` / `~~~`) are skipped.
4. **Validation:** self-references (`target == source`) are ignored, as are any numbers that are not in the `HashSet<string>` of tickets of the current database snapshot (automatically cuts off `T0000`, `T8421`, `T9999`, `Txxxx`).
5. **Sections and exclusions:** the `WriteAllowlist` and `Outputs` sections are skipped; in the `Scope` section lines with exclusion markers are skipped (`Not in`, `Outside scope`, `Out of scope`, `Excluded`). The `RequiredReads`, `Inputs`, `Summary`, `Digest`, `# Title` sections are marked with weight `strong`, the rest (`Scope` in-scope, `Steps`, `Checks`, `Acceptance`, `ReadAllowlist`) — `weak`.
6. **Building the tree (on the client from the index data):**
   - For the selected task `#N` edges within the task are built (`task(from) == N && task(to) == N`); the other mentions go to the node's list of external chips (`externalRefs`).
   - On backward edges (`fromNum < toNum`) a transitive reduction is performed (removing `A → C` if `C` is reachable from `A` by another path); edges with `fromNum > toNum` are marked `cycle`/`forward`.
   - With `2+` direct parents a deterministic main parent is chosen (first `strong` takes priority over `weak`, then the largest `fromNum` number — the nearest predecessor); the other parents are drawn as cross links (`cross`).

**Server architecture in `src/GrayFactory.Board/` (no NuGet, no change to the `state.db` schema):**
- A new singleton service `TicketLinkIndex` next to `TicketDocumentReader`:
  - A `ConcurrentDictionary<string, CachedMentions>` cache by `TicketId`, storing `(string FullPath, DateTime LastWriteUtc, long Length, IReadOnlyList<RawMention> Mentions)`.
  - On each call of `BoardSnapshotReader.Read()` only `FileInfo` (`LastWriteTimeUtc`, `Length`) is checked for tickets with a non-empty `TicketPath`. Since issued tickets do not change under Gray Factory rules, there is almost no repeated disk reading.
  - `HYPOTHESIS` / `UNCHECKED` (not profiled on .NET): a cold pass over the lab's 82 files will take ~5–15 ms, over `cryptan-one`'s 527 files ~30–60 ms; a warm poll every 5 s ~0.5–2 ms.
- **Delivery contract:** extend `BoardSnapshot` (`GET /api/board`) with the field `IReadOnlyList<TicketLink> Links` (a record `record TicketLink(string From, string To, string Strength, string Direction, IReadOnlyList<string> Sections)`).
  - *Why in `GET /api/board` and not a separate `GET /api/tasks/{id}/links`?* One consistent snapshot with `tickets`/`tasks`, instant switching of tasks on the client without extra requests, and the payload is small (`~8 KB` for lab, `~55 KB` for `cryptan-one` over `127.0.0.1`). The alternative — a separate `/api/links` endpoint — makes sense only if the number of tickets grows into the thousands.

---

#### 3. Clickable `Txxxx` links in the viewer (`Markdown.tsx` and `TicketDialog.tsx`)

- **Mechanism without new npm packages:** `board/package.json` already has `react-markdown ^10.1.0` and `remark-gfm ^4.0.1`. A compact custom remark plugin is written (~35 lines of TypeScript) that walks the `text` and `inlineCode` AST nodes (explicitly skipping `code` blocks and already existing `link` nodes):
  - Looks for `/(?<![A-Za-z0-9])(T[0-9]{4})(?![0-9A-Za-z])/g`.
  - Checks `id !== currentTicketId` and `ticketsByNumber.has(id)`. Nonexistent numbers (`T9999`, `T8421`) stay plain text/code without dead links.
  - If the link occurs inside a path like `.../OUT/..._report.md`, it adds the parameter `?tab=report`, so a click opens the **Report** tab right away (otherwise — **Ticket**).
  - Turns the match into a synthetic URL `ticket://T0074?tab=report`, which is intercepted in `ReactMarkdown components={{ a: ... }}` and drawn as a clickable chip with a small color state icon and a tooltip (`T0074 · CODER · board-read-host · DONE`).
- **"Back" navigation and context:**
  - In `App.tsx` replace `openTicketId: string | null` with a history stack `{ ticketId: string; tab: DialogTab }[]` + `historyIndex`.
  - Add to the `TicketDialog` header a `← Back` button (plus the `Alt+←` hotkey), compact clickable breadcrumbs of the last 4–5 steps (`T0082 › T0081 › T0073`), and a thin strip of links (`Based on: ... | Leads to: ...`).
  - It is important to keep the `fullScreen` state when following `Txxxx` (see `OUT_OF_SCOPE`).

---

#### 4. Proposed canonical set of color state icons (for the owner's approval)

Instead of the black-and-white checkered rectangle for `DONE` and no icons for the other states, a single color set of SVG icons is proposed for all **8 unique states** (5 common + 3 for tasks only + 1 for tickets only), harmonizing with the dark Deep Sea palette:

| State | Scope | Proposed color icon and node styling |
|---|---|---|
| `NEW` | Tasks and tickets | Light sky-blue 4-ray spark (`#7dd3fc` / `#e0f2fe`) + age border |
| `IN_PROGRESS` | Tasks and tickets | Bright blue circle with a Play button (`#38bdf8` / `#7dd3fc`) + age border |
| `IN_REVIEW` | Tasks only | Lilac-orchid magnifier with a glint (`#e879f9` / `#f0abfc`) + age border |
| `PAUSED` | Tasks only | Lavender circle with warm amber pause bars (`#c084fc` / `#fcd34d`) + age border |
| `BLOCKED` | Tasks only | Coral-red stop octagon with a white `!` (`#ef4444` / `#fda4af`) + age border |
| `DONE` | Tasks and tickets | **Bright emerald-gold waving flag with a checkmark** (`#2ee8a5` banner + `#ffd166` pole) + **lively dark-emerald card gradient** (`#1b3532`) and a bright left stripe `#2ee8a5` (without the 2px age border!) |
| `REJECTED` | Tickets only | Scarlet-pink circle with a cross (`#f43f5e` / `#fda4af`) + pink stripe on the left, pale card and struck-through title (no age border) |
| `CANCELLED` | Tasks and tickets | Slate ring with an amber strike-through (`#94a3b8` / `#fbbf24`) + pale card and struck-through title (no age border) |

---

#### 5. Comparison of 3 visual mockups (`DOCS/board/task-view/`)

All three mockups offer 3 switchable data sets: (1) the live **Task #1 "Owner's board" (`T0065`–`T0082`)** with a toggle for the adjacent tasks `#2/#3`; (2) the live **chain of the core and the server (`T0046`–`T0064`)** with real merges and review cycles; (3) a **stress demo** with all 5 ticket states and the real cycle pattern of `cryptan-one` (`T0053↔T0054↔T0055`). In all mockups a clickable Markdown viewer works with `Txxxx` transitions and "Back" history.

| Variant | Idea | Pros | Cons | When it is best |
|---|---|---|---|---|
| **Variant 1:** `variant-1-downward-tree.html` — *Downward tree with branches* | Task on top, tickets branch downward with SVG links; click → modal viewer window | Directly matches the owner's expectation; the shape of branching, branch finals, amber cross arcs and red cycles are visible instantly; path highlighting on hover; zoom and "Fit" | With `10+` parallel branches the tree becomes wide and needs zoom or scroll | **Best as the main view** for tasks of up to ~25–30 tickets |
| **Variant 2:** `variant-2-tree-inspector.html` — *Tree + side inspector (Split-View)* | On the left a compact tree with collapsible branches (`+6 (6 DONE)`), on the right a permanent "Links / Ticket / Report" panel | Ideal for "digging down to the heart": a click on `Txxxx` on the right immediately moves the focus and highlight to the node in the tree on the left; no need to close a modal window | Less horizontal room for a wide tree (needs collapsing finished branches or a wide monitor) | For deep investigation of complex and tangled tasks |
| **Variant 3:** `variant-3-subway-hybrid.html` — *Structural tree list + Kanban* | Vertical indents with rails without horizontal scroll + switch `Link tree \| Kanban (T0078)` | Zero horizontal scroll even at 50+ tickets; titles and outcomes fit whole; gently keeps the already implemented `T0078` kanban | Branching and the shape of merges are read more slowly than on the 2D tree of Variant 1 | For very large tasks or narrow screens; the mode switch is worth taking into the product |

**Recommendation:** approve **Variant 1 (downward tree)** together with a **`Link tree | Kanban` mode switch** (from Variant 3), to keep the already finished `T0078` kanban, plus add collapsing of long linear `DONE` chains from Variant 2.

---

### ChecksRun

- **Analysis of `MAIL/` files of both projects (read-only Python, no access to `state.db`):**
  - `python ...\scratch\analyze_links_v2.py` → `exit=0`; the exact numbers for `lab` (`82 IN`, `78 OUT`, `177` edges) and `cryptan-one` (`529 IN` / `527` unique, `521 OUT` / `517` unique, `1278` edges) confirmed.
  - `python ...\scratch\analyze_deep.py` → `exit=0`; section subsets, the "Not in" filter in `Scope` (`12` lines in lab, `2` in `cryptan-one`) and the timestamps of all `27` forward links in `cryptan-one` (`23` with the same timestamp, `4` within 30 minutes) checked.
- **Validation of all 4 created HTML files (`index.html` and 3 variants):**
  - `python ...\scratch\validate_mockups.py` → `exit=0`: all 4 files in UTF-8 without BOM, `node --check` on the extracted `<script>` returned `exit=0` for each file, there are no external `<link>`/`<script src>` in the markup.
- **Visual check of the render in headless Edge:**
  - `msedge.exe --headless=new --screenshot=...` for `index.html`, `variant-1-downward-tree.html`, `variant-2-tree-inspector.html`, `variant-3-subway-hybrid.html` → `exit=0`, 4 PNG previews obtained, inspected visually (after the first look, fixed: the cut-off right edge in Variant 1, the overlap of the back arc `T0077→T0078` and raw backticks in the `T0069` title).
- **Check that the product and rules repositories are clean:**
  - `git -C gray-factory-mcp status --short` → empty (`exit=0`).
  - `git -C D:\.DEV\gray-factory status --short` → empty (`exit=0`).
- **Check of the `state.db` ban:** neither `runtime\state.db` nor `D:\.DEV\cryptan-one-runtime\state.db` was opened by any command.

### EvidenceAndArtifacts

- `DOCS/board/task-view/index.html` (preview: `DOCS/board/task-view/index.png`) — the mockup index, a summary of measurements and a showcase of the canonical set of color state icons (with a comparison of the old and new `DONE` sign).
- `DOCS/board/task-view/variant-1-downward-tree.html` (preview: `DOCS/board/task-view/variant-1-downward-tree.png`) — Variant 1: a downward tree with branches, path highlighting, anomaly signals, zoom and a modal Markdown viewer with clickable `Txxxx`.
- `DOCS/board/task-view/variant-2-tree-inspector.html` (preview: `DOCS/board/task-view/variant-2-tree-inspector.png`) — Variant 2: Split-View "tree with collapsible branches + side inspector with synchronized `Txxxx` navigation".
- `DOCS/board/task-view/variant-3-subway-hybrid.html` (preview: `DOCS/board/task-view/variant-3-subway-hybrid.png`) — Variant 3: a vertical structural tree list without horizontal scroll + a switch to the `T0078` kanban.
- Code sources studied during the design: `gray-factory-mcp/src/GrayFactory.Board/BoardHost.cs`, `BoardSnapshotReader.cs`, `TicketDocumentReader.cs`, `gray-factory-mcp/board/src/components/Markdown.tsx`, `TicketDialog.tsx`, `TaskDetail.tsx`, `App.tsx`, `styles.css`.
- Reference report `MAIL/TESTER/OUT/T0075_20261214-2230_TESTER_board-read-check_report.md` (line 33) — the states of lab tickets `T0001–T0075` confirmed without reading `state.db`.

## JUDGMENT

### LimitsOfAnalysis

- **States in `state.db` (`UNCHECKED`):** because of the direct ban on opening `state.db`, the actual states of lab tickets `T0076–T0082` and of all tickets in `cryptan-one` were not checked in the database. For `T0001–T0075` the states are confirmed by the `T0075` report; for `T0076–T0082` the mockups use a reconstruction from the presence of `MAIL/*/OUT/` reports and mentions in `T0077`/`T0078`.
- **Performance estimate of `TicketLinkIndex` (`HYPOTHESIS` / `UNCHECKED`):** the time of cold and warm file reading in .NET is estimated analytically without running a benchmark on `GrayFactory.Board`.
- **Coverage of the `Task` field:** in both projects most historical tickets were created before tasks were introduced (`lab`: `64/82` without `Task`, `cryptan-one`: `489/527` without `Task`), so the conclusion "within one task the graph is an almost clean tree" was checked on the live Task #1 (14 tickets), `Task=T0123` in `cryptan-one` (5 tickets) and on the connected components between tickets; for future tasks with 30–50+ tickets the share of merges is `HYPOTHESIS`.

### IssuesAndRisks

- **False external links when discussing examples and mockups:** the case `T0072 → T0057/T0059` and `T0082 → T0001` showed that even with the check against `state.db` a textual mention of an "example" number may happen to coincide with an existing real ticket. Mitigation: the task tree takes **only edges within the same `Task`**, and external mentions are shown only as compact non-critical chips.
- **Width of the 2D tree on large tasks:** if one task has 8–12 parallel branches, Variant 1 without collapsing branches will need zoom or horizontal scroll. Mitigation: move the button for collapsing finished branches (`+N DONE`) from Variant 2 and the "Fit" button into the final implementation of Variant 1.
- **Reset of `Full screen` when following `Txxxx`:** in the current `App.tsx` switching `openTicketId` unmounts `TicketDialog` because of `key={openedTicket.ticketId}`. This must be considered in the `CODER` task statement.

### FollowUp

Decisions required from the owner before issuing `CODER` tickets:

1. **Choice of the visual variant:** approve **Variant 1 (downward tree)** with the `Tree | Kanban` switch (as in Variant 3) and branch collapsing (as in Variant 2), or choose Variant 2 (Split-View) or Variant 3.
2. **Approval of the canonical set of color state icons:** approve (or adjust) the 8 proposed color icons from `DOCS/board/task-view/index.html`, including replacing the black-and-white checkered `DONE` flag with a bright emerald-gold flag and a livelier tint of finished cards (without bringing back the 2px age border).
3. **Default behavior of links:** confirm that (a) transitive edges are hidden by default (available with a toggle), (b) cross-task links are shown as external chips on the node without breaking the task tree, (c) cross `2+` links are drawn with an amber dashed line, and counter cycles with a coral arc with a warning.
4. **Host contract:** confirm passing `links` right inside the existing `GET /api/board` response (without changing `state.db` and without new packages), as well as including clickable `Txxxx` with "Back" history in `TicketDialog`.
