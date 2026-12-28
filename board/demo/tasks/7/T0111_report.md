# `T0111` — Obsidian demo vault for three projects, cross-project links and an assessment of conversion/synchronization

Role: `ANALYST`
Task: `7`
SourceTicket: `MAIL/ANALYST/IN/T0111_20261215-2303_ANALYST_obsidian-three-projects-demo.md`

## Summary

- Did a read-only reconnaissance of `3 139` Markdown files and accompanying artifacts of three projects (`gray-factory-lab`: `229` `.md`; `cryptan-one`: `1 135` `.md`; `ingestion-lab`: `1 775` `.md`), not a single `state.db` file was opened, the source repositories were not changed.
- On real documents read, 8 end-to-end cross-project links and contrasts were identified: the `gray-factory` rules evolution loop (`T8413`/`T8415` → `P4` → `server-0003`), opposite decisions on `TypeScript 7` + `Storybook` (`loadgen-T0297` upgrade 09.2026 vs `lab-T0080` rollback 12.2026), three implementations of the `Outbox` pattern, a single circle of `SQLite WAL` and snapshot problems, the end-to-end transition `Codex`/`OpenAI` ↔ `Claude Code`/`Antigravity`/`Anthropic`, an audit of `558` `ANALYST` reports, and also a **100% collision of numbers `T0001`–`T0111`** between `gray-factory-lab` and `cryptan-one` (`108` `Txxxx` common to all three projects at once).
- Developed a reproducible generator `runtime\BUILD\T0111\build_demo_vault.py` and assembled a demo vault `runtime\BUILD\obsidian-demo-vault\` ready to open in Obsidian (`69` `.md` files: `00_Start_Here.md`, `Dashboard-Dataview.md`, `3` project hubs, `8` cross-project `Concepts/` hubs, `56` stitched real documents with YAML frontmatter and `726` internal `[[wikilinks]]`, `420` of them cross-project).
- Configured and programmatically validated `.obsidian/graph.json` (`5` color groups, arrows enabled), `Cross-Project-Map.canvas` (JSON Canvas 1.0: `42` nodes, `18` edges) and `All-Tickets-and-Docs.base` (YAML per `help.obsidian.md/bases/syntax`, `3` views); recorded `0` broken `[[wikilinks]]`, `0` broken local links, `0` unescaped `|` in tables, `0` files with BOM and `0` secret leaks.
- **Conversion and synchronization:** a one-off conversion of the slice in Python took several hours of engineering debugging because of the lack of YAML frontmatter (`0/3139`), `4–5` generations of templates, dirty headings (`$(System.Collections.Hashtable.Id)`), `Txxxx` collisions and markup traps (`|` in tables, links to `.py`/`.log`). A **one-way export projector** is recommended (option C2: a read-only mirror stitched on the fly, without changing templates for AI agents and without two-way writing into `state.db`).
- **Next step:** for the owner — open `runtime\BUILD\obsidian-demo-vault\` in Obsidian following the 5-step guide and decide whether a product one-way projector over `runtime/` + `GET /api/board` is needed as a separate task.

## FAILED

- The first inventory command in PowerShell ended with `ParserError` because of the bash heredoc syntax (`<< 'EOF'`); replaced with a PowerShell here-string (`@' ... '@ | python -`).
- A background `Get-ChildItem -Recurse` walk of the `cryptan-one-runtime` root hung on the `BUILD/` directory (lots of DLLs); the job was stopped and replaced with a targeted walk of only the knowledge directories (`DOCS/`, `PLANS/`, `MAIL/`, `ARCHIVE/`, `AUDIT/`, `ROADMAP/`).
- On the first run of `build_demo_vault.py` the self-check revealed three conversion defects: (1) `12` unescaped `|` characters inside `[[stem|alias]]` in Markdown table rows; (2) false resolution of the link `baseline_probe.py` (`RUNLOGS/T0221/...`) to ticket `cryptan-T0221-IN` by the substring `T0221`; (3) false resolution of the relative path `../../../../cryptan-one/README.md` to another `README.md` by a match of the short file name. All three defects were fixed in `build_demo_vault.py`, the rebuild and self-check passed cleanly (`0` errors).

## BLOCKED

- none

## OUT_OF_SCOPE

- **Five structural anomalies in the source `MAIL/` archives of the three projects:**
  1. `D:\.DEV\cryptan-one-runtime\MAIL\CODER\IN\T0474_20261211-0153_CODER_archive-recent-limit.md` and `MAIL\REVIEWER\IN\T0475_20261211-0153_REVIEWER_archive-recent-limit.md` contain an uninterpolated PowerShell string `# $(System.Collections.Hashtable.Id)` in the `H1` heading.
  2. `D:\.DEV\cryptan-one-runtime\MAIL\` contains duplicate `TicketId`s (`T0451` and `T0463` in both `CODER/IN` and `LEAD/IN` at once), as well as `1` off-template report without a ticket prefix and a `.txt` file in `MAIL/ANALYST/OUT/`.
  3. `D:\.DEV\ingestion-lab\ingestion-lab-agents-runtime\MAIL\` contains `60` files with non-standard headings (`# P3 cleanup...`, `# Stage 4...`, reports `V0001`/`V0003`/`V0004` and `20261005_*`).
  4. All `3 139` `.md` files lack YAML frontmatter (`0/3139`), and the `Task:` field is empty or absent in `64/111` `IN` files of `lab` and `491/529` `IN` files of `cryptan-one`.
  5. In `ingestion-lab-agents-runtime` the directory structure differs from `principles.md` (`LEAD-HANDOFF.md` instead of `HANDOFF.md`, `AUDIT/` and `ROADMAP/` instead of `DOCS/`, plans lie in `ARCHIVE/PLANS/`).

## CONCLUSIVE

### 1. Cross-project and internal links found (only from the `.md` read)

Analysis of `3 139` Markdown files of the three projects showed that reading `gray-factory-lab`, `cryptan-one` and `ingestion-lab` in isolation hides 8 cross-cutting engineering stories that show up instantly when they are combined in one knowledge graph:

1. **A closed loop of the `gray-factory` rules evolution (all 3 projects):**
   - In `ingestion-lab`, plans and tickets `ARCHIVE/PLANS/gray-factory-portability.md`, `T8413` (`factory-portable`) and `T8415` (`linked-router`) first **untied the Gray Factory rules from `ingestion-lab`** — made them project-independent, creating a universal template `templates/AGENTS.md`.
   - Then in `gray-factory-lab`, plan `PLANS/P4.md` and tickets `T0064` (`--import-index`), `T0092` (`--import-tasks`), `T0095` (`loadgen-task-list`) replaced the manual `00_STATE.md` file with a transactional database `state.db` + MCP server, imported into it the archived `826` `ingestion-lab` tickets (regrouping `188` source `<Task>` strings into `68` meaningful tasks, raising the share of in-task links from `75%` to `86%`), and moved `cryptan-one` to `server-0003` (`15.12.2026`, `HANDOFF.md`).
2. **A direct technological contrast of `TypeScript 7` + `Storybook` (`ingestion-lab` ↔ `gray-factory-lab`):**
   - On `24.09.2026` the analyst in `ingestion-lab` (`T0297`, `typescript-7-compatibility-gate`) checked the stack `React 19.3 + Vite 8.3 + Storybook 10.6.0` and gave the green light to a direct upgrade `typescript@6.0.3 → 7.0.2` (later, in the `FE-CLEANUP` branch, `T8208`–`T8258`, Storybook was removed from LoadGen altogether).
   - On `14.12.2026` in `gray-factory-lab` the new React web board ran into the fact that on `TypeScript 7.0.2` the Controls panel stopped working in `Storybook 11` — as a result `T0079` (`ts6-typecheck`) and `T0080` (`ts6-downgrade`) performed a **reverse rollback `7.0.2 → 6.0.3`**. Two opposite stories of the same stack never meet without a cross-project graph.
3. **A hundred percent collision of `Txxxx` numbers and the graph parsing problem (`gray-factory-lab` ↔ `cryptan-one` ↔ `ingestion-lab`):**
   - By the inventory of file names in `MAIL/`: in `gray-factory-lab` (`T0001`–`T0111`, `111` IDs), in `cryptan-one` (`T0001`–`T0527`, `527` IDs) and in `ingestion-lab` (`T0001`–`T8420`, `845` IDs), **`111/111` (100%)** of the lab tickets intersect with `cryptan-one`, **`108/111`** with `ingestion-lab`, **`510`** tickets between `cryptan-one` and `ingestion-lab`, and **`108`** tickets are present in all three projects at once.
   - An example in the demo vault: `T0082` in `lab` is the design of the ticket graph and parser (where measurements were done on `lab` and `cryptan-one`, and a defect of the regex `\bT\d{4}\b` was also found, losing `24.9%` of edges on `_` in file names), while `T0082` in `ingestion-lab` is Go telemetry `Sender channel`. The same for `T0001` (`stack` vs `idle-run`), `T0080` (`ts6-downgrade` vs `web-viewer`) and `T0098` (`ticket-creator-session` vs `reset-teardown-optimization`).
4. **AI multi-client (`Codex` / `Claude Code` / `Antigravity`) and switching providers (all 3 projects):**
   - In `cryptan-one` (`HANDOFF.md`, `T0512`, `T0513`) the `Codex` models (`Luna`/`Sol`/`Astra`) are used for orchestration, and the product itself is moved from OpenAI to Anthropic.
   - In `gray-factory-lab` (`T0002`, `T0008`, `T0098`, `T0104`, `T0106`, `T0109`, `T0110`) tasks `#6` and `#8` solved exactly the same multi-client problem at the level of agent tracking: C# `PreToolUse` hooks for `claude-code` and `antigravity` with SHA-256 `sessionHash` + distinguishing subagents through `rootConversationId` (`T0110`), and a backfill of history `T0065`–`T0108` (`23` tickets `claude-code`, `22` `antigravity`).
   - In `ingestion-lab` (`LEAD-HANDOFF.md`, `AUDIT/lead-architecture-audit-2026-11-25.md`) a systematic audit of `10` `Codex LEAD` sessions over `37` assignments is recorded (`18.9%` unnecessary complications in statements and acceptance).
5. **SQLite in production: WAL, lock races, migrations and snapshots (`gray-factory-lab` ↔ `cryptan-one`):**
   - Both .NET projects went through a similar path of schema evolution: in `cryptan-one` (`T0221`) scattered migration methods were combined into embedded resources, and in `gray-factory-lab` (`T0003`, `T0027`, `T0073`, `T0106`) `DbUp` `0001→0003` was built with `OpenExisting` protection against `DatabaseSchemaTooNewException`.
   - The critical findings on WAL and reading complement each other: in `cryptan-one` (`T0431`) it was shown that a POSIX `os.close()` drops range locks and can make SQLite lose its `-wal`/`-shm` files (`SQLITE_CANTOPEN`), and in `T0223` a consistent snapshot through SQLite Online Backup API was implemented. In `gray-factory-lab` (`T0109`) a local analogue was applied — a consistent WAL backup through `VACUUM INTO` before the backfill.
6. **Three incarnations of the `Transactional Outbox` pattern and HTTP reliability (all 3 projects):**
   - `gray-factory-lab` (`T0040`): proven that an asynchronous Outbox with a deliverer into a file is over-engineering for a local MCP; the `Journal` table in `state.db` + a separate `calls/*.jsonl` cover 100% of requirements.
   - `cryptan-one`: a bounded write queue with a background writer and a transactional `outbox` table for guaranteed delivery retries.
   - `ingestion-lab` (`ROADMAP/research/s3_kafka_outbox_research_2026-11-22.md`, `T8241`): research proved that MinIO bucket notifications lose events on restart (`issue #18404`), so for `S3 → Kafka` a `PostgreSQL transactional outbox → Debezium` was kept, and in frontend `T8241` timeouts were strictly limited (`2s GET` / `5s POST`) with the last snapshot preserved on disconnect.
7. **Meta-audit of report formats and discipline (`ingestion-lab` ↔ `cryptan-one` ↔ `gray-factory-lab`):**
   - `AUDIT/analyst-report-sections-2026-11-26.md` in `ingestion-lab` examined `558` `ANALYST` reports across `11` projects and explained the historical reason for the discrepancy of `## FACTS` vs `### Delivered`, which then gave birth to the current template `templates/analyst-report.md` (dated `25.11.2026`). Together with `cryptan-one` (`T0145`, a `WATCHDOG` check) and `lab` (`T0105` + `T0111`) this gives a closed methodology of knowledge quality control.
8. **The owner's tools and UX ("show, don't tell") (all 3 projects):**
   - `gray-factory-lab` (`HANDOFF.md`, `DOCS/board/requirements.md`, `T0073`, `T0104`, `T0105`): the path from 7 HTML mockups and PNG comparisons to the React Deep Sea board (`5180`/`5182`) and the hybrid Option C with Obsidian.
   - `cryptan-one` (`T0080`): design of a read-only data viewer over an SQLite snapshot.
   - `ingestion-lab` (`LEAD-HANDOFF.md`, `ROADMAP/research/batch_size_compression_research_2026-11-22.md`): the principle of rejecting officialese and of visual measurements (`336 KB JSON` → `22.1 KB JSON+zstd` → `18.4 KB Protobuf+zstd`) for engineering decisions.

---

### 2. Assessment of the difficulty of converting the current data into Obsidian

Based on measurements on the live bodies of the three projects (`3 139` `.md` files, `76` other files outside `BUILD/`, `RUNLOGS/` and `calls/`) and the practical implementation of `build_demo_vault.py`, **conversion is assessed as a medium-difficulty task (3–5 days for an industrial pipeline for all 3 139 files instead of simple copying)**.

| What exactly is parsed / transferred | State in the real data (measured) | Effort and pitfalls |
|---|---|---|
| **Encoding and names of `MAIL/` files** | **Clean:** `0` of `3 139` `.md` have a BOM (`UTF-8` without BOM). Names `MAIL/<ROLE>/<IN|OUT>/Txxxx_...md` are stable for `99%+` of tickets. | **Low difficulty.** Exceptions are few: two files without a ticket prefix in `cryptan-one`, `V0001`/`V0003`/`V0004` and `20261005_*` in `ingestion-lab`. |
| **YAML Frontmatter (properties for `Bases` / `Dataview`)** | **Completely absent:** `0 / 3 139` `.md` contain YAML frontmatter. | **Medium difficulty.** Metadata has to be parsed from `H1` + lines `Role:`/`Task:`/`SourceTicket:` + the file name + (for exact statuses) from `GET /api/board` or `00_STATE.md`. |
| **`H1` headings and service fields in `IN` / `OUT`** | **4–5 generations of formats:** `# \`T0082\` — ...` (`lab`, `cryptan`), `# Ticket T0098:` (`lab` free format with a list `- **Ticket:**`), `# T8295` without a number (`60` files in `ingestion-lab`), `# $(System.Collections.Hashtable.Id)` (`cryptan` `T0474`, `T0475`), `# Report on ticket T0099...` (`lab` `T0099`, `T0100`, `T0110`). | **Medium-high difficulty.** A single rigid regex breaks on 15–20% of the archive; a multi-step parser with fallback to the file name and the role directory (`MAIL/<ROLE>/`) is needed. |
| **The `Task:` field and statuses** | In `lab` empty in `64/111` `IN` files (binding was done in `state.db`), in `cryptan-one` empty/absent in `491/529`, in `ingestion-lab` filled in `828/846` (but 188 motley strings were grouped into 68 tasks only in `lab-T0095`). The old `00_STATE.md` files have three different syntaxes (`DONE` vs `DONE (IMPLEMENTED)` vs with `[Report](...)`). | **High difficulty without the database.** From the `.md` files themselves it is impossible to know exactly the current status of open or cancelled tickets and the real task of `T0065`–`T0074` — for exact frontmatter the projector must read a `GET /api/board` snapshot (or a read-only copy of the server metadata). |
| **`Txxxx` collisions and duplicates within one project** | `111/111` `lab` numbers match `cryptan-one`; `108` numbers exist in all three projects; in `cryptan-one` numbers `T0451` and `T0463` are duplicated in `CODER/IN` and `LEAD/IN`; in `ingestion-lab` a gap `T05xx → T8084` and a `Vxxxx` series. | **Critical.** File names like `T0082.md` or `aliases: [T0082]` must not be left: the graph would mix different projects. A namespace (`<proj>-Txxxx-IN|OUT`) and project-scoped link resolution are mandatory. |
| **Rewriting links and `Txxxx` inside text** | Relative links to `src/` (`../../cryptan-one/src/...`), `RUNLOGS/`, `BUILD/`, angle brackets `<D:/...md:13>`, reference links `[id]: path`, as well as mentions of `Txxxx` inside names of `.py`/`.log` files (`RUNLOGS/T0221/baseline_probe.py`) and inside GFM tables `| ... |`. | **High hidden difficulty.** While debugging `build_demo_vault.py` 3 classes of bugs appeared: (1) broken table markup because of an unescaped `|` in `[[stem|label]]` (`[[stem\|label]]` is required); (2) false gluing of `.py`/`.log` paths to a ticket; (3) collision of short names like `README.md`. Without AST/token protection of code blocks, tables and `.md` extensions you get a high percentage of rejects. |
| **Nested non-Markdown artifacts** | `17` `.html`, `24` `.png`, `21` `.csv`, `2` `.tsv`, `1` `.mp4`, `4` `.py`, `3` `.ps1`, `2` `.jsonl`, `2` `.json`, `1` `.patch`, `1` `.diff` (not counting `BUILD/` at `1.9 GB` and `RUNLOGS/`). | **Medium difficulty.** Images (`.png`, `.svg`) and `.html` (board mockups, `examples.html`) are not indexed by the Obsidian graph as note nodes; in the projector it is worth either copying `Attachments/` with path validation, or converting links into neat text/external pointers. |
| **Folder structure across projects** | `lab`: `HANDOFF.md`, `DOCS/`, `PLANS/`, `MAIL/`, `ARCHIVE/`. `cryptan`: + `WATCHDOG/`. `ingestion-lab`: `LEAD-HANDOFF.md`, `AUDIT/`, `ROADMAP/`, `ARCHIVE/PLANS/`, no `DOCS/`. | **Low difficulty.** Requires a source mapping table at the projector input, not a hard-coded folder list. |

---

### 3. Assessment of the difficulty of synchronization: comparison of 3 modes

| Criterion | Mode 1: One-way export projector (Recommended) | Mode 2: Direct connection (`mklink /J` without stitching) | Mode 3: Two-way synchronization (Obsidian ↔ `runtime/` + `state.db`) |
|---|---|---|---|
| **How it works** | A script/utility (based on the logic of `build_demo_vault.py` + reading `GET /api/board` for statuses/tasks) assembles a clean read-only mirror into a separate vault `D:\.DEV\owner-kb\`, adds YAML, `[[wikilinks]]`, `Concepts/` and `.base`. | A separate vault in `D:\.DEV\owner-kb\` with NTFS Junction only to `DOCS/`, `PLANS/`, `ARCHIVE/` (as described in `T0105`), without copying or changing files. | An attempt to parse YAML/text edits from Obsidian and write statuses/tasks back into `state.db` or `MAIL/*/IN/*.md`. |
| **Implementation difficulty** | **Low–medium** (~250–400 lines of Python/.NET; incremental rebuild by mtime/hash takes <1–2 s even on 3 139 files). | **Minimal** (10 minutes, a few `mklink /J` commands on volume `D:`). | **Very high** (merge conflict parser, command queue to SQLite, handling of `INVALID_TRANSITION` refusals, file locks while agents work). |
| **Quality of graph, `Bases`, Backlinks** | **Maximum:** 100% YAML frontmatter, `0` `Txxxx` collisions, two-way `[[wikilinks]]`, live statuses from `GET /api/board`, 0 junk from `BUILD/`/`RUNLOGS/`. | **Low for `MAIL/`:** 0 YAML frontmatter (`Bases` is empty), bare `T0082` give no edges on Graph View, `T0001`–`T0527` conflict by name, `DOCS/` and `PLANS/` are linked only by hand. | Comparable with Mode 1, but at the price of modifying the source files of `runtime/`. |
| **Safety for `state.db` and Gray Factory rules** | **100% safe:** the sources of `runtime/` and `state.db` are opened strictly read-only (`GET /api/board` + reading `.md`). The owner's personal notes lie in a separate vault folder (`Notes/`, `Concepts/`) and are never overwritten by the projector. | **Conditionally safe** for `DOCS/`/`PLANS/`, if `MAIL/` is **not** mounted with Obsidian's automatic link updating on (risk of shifting `TicketPath` when a file is moved). | **DANGEROUS (violates system invariants):** (1) direct change of `MAIL/*/IN/*.md` violates the rule of immutability of an issued statement (`principles.md:59`); (2) writing YAML into `state.db` bypassing `LEAD_REQUIRED` and `PreToolUse` hooks breaks session tracking (`CreatedByClient`/`SessionId`) and conflicts with agents' transactions; (3) with a subagent writing a report and Obsidian auto-saving its buffer at the same time, a file overwrite race arises. |
| **Verdict** | **Recommended working mode.** Introduced as a hybrid: the owner edits `Concepts/` and `Notes/` freely in Obsidian, and `Projects/<name>/` is updated by the projector. | **Good only as a quick step zero** for the `DOCS/`/`PLANS/` folder and personal notes, without indexing `MAIL/`. | **Reject** (repeats Option B, rejected in `T0105`, at the synchronization level). |

---

### 4. How tickets and reports need to be "stitched" (architecture choice)

#### Choosing the stitching point: agent rules vs projector

There are two ways to "stitch" documents so that they surface nicely in Obsidian by themselves:
1. **Option 1 — change the templates and rules of `D:\.DEV\gray-factory` (YAML frontmatter + `[[wikilinks]]` right in `IN`/`OUT`):**
   - *Pros:* files are self-sufficient at once in any direct opening.
   - *Cons:* (a) it loads the context and tokens of all AI agents (they will have to remember the YAML format, the project prefix `cryptan-T0528` and the escaping of `\|` in tables); (b) any agent typo in YAML breaks the `Bases` parser; (c) status, task and creator session **change over time** in `state.db`, while `MAIL/*/IN/*.md` files are not edited after publication per `principles.md:59` — the YAML in the source `IN` file would become stale instantly; (d) it does not cure the already accumulated archive of `3 139` files.
2. **Option 2 (Recommended) — DO NOT touch the templates and rules of agents, do the stitching in the one-way projector at export time:**
   - *Pros:* AI agents work with clean GFM without extra noise and risk of breaking YAML; the current `status`, `task`, `createdByClient` are pulled from `GET /api/board` / `state.db` on every export run; the archive of all 3 projects is stitched uniformly without editing 3 139 historical files.
   - *Cons:* the projector has to be run (manually, by a button on the board or on a schedule/hook) to update the mirror in Obsidian.

#### Specific minimal "stitching" format (standard for the projector and new notes in `Concepts/`)

So that any document in Obsidian lands cleanly in `Bases`, gives no collisions on `Graph View` and builds `Backlinks` correctly, the projector forms:

1. **An unambiguous file name (UID):** `<proj-prefix>-<TicketId>-<IN|OUT>.md` (for example `lab-T0082-OUT.md`, `cryptan-T0080-OUT.md`, `loadgen-T0082-OUT.md`), where `<proj-prefix>` ∈ `{lab, cryptan, loadgen}`.
2. **Minimal YAML frontmatter (strictly valid for Obsidian `Properties` and `Bases`):**
   ```yaml
   ---
   project: gray-factory-lab        # gray-factory-lab | cryptan-one | ingestion-lab | cross-project
   kind: report                     # ticket | report | handoff | doc | plan | hub | concept
   uid: lab-T0082-OUT               # globally unique node identifier in the vault
   ticket_id: T0082                 # original number (for filtering/comparing namesakes)
   role: ANALYST                    # ANALYST | CODER | TESTER | REVIEWER | WATCHDOG | LEAD | -
   status: DONE                     # canonical status from GET /api/board or the report
   task: "1"                        # task binding (as a string, so that numbers and names are of one type)
   date: "2026-12-15"               # YYYY-MM-DD for sorting in Bases
   source_path: "D:/.DEV/..."       # exact path of the primary source, read-only
   aliases:
     - lab-T0082-OUT
     - "gray-factory-lab T0082 (OUT)"
     - "Short document title"
   tags:
     - project/gray-factory-lab
     - kind/report
     - role/ANALYST
   ---
   ```
   *(Important: **never** add a bare `T0082` to `aliases`, otherwise link autocompletion and Unlinked Mentions would again glue together namesakes of different projects.)*
3. **A navigation callout block above the document body (`> [!info]+`)** with four types of stitched `[[wikilinks]]`:
   - project hub: `[[lab-Hub|gray-factory-lab]]`;
   - the `IN ↔ OUT` pair: `[[lab-T0082-IN|Task statement (IN): T0082]]`;
   - an explicit link to the namesake on a collision (helps a human without mixing nodes): `[[loadgen-T0082-OUT|ingestion-lab: T0082 (OUT)]]`;
   - relevant cross-cutting concepts: `[[Concepts/Ticket-ID-Collisions-and-Link-Graphs|...]]`.
4. **Rules for rewriting links inside the document text:**
   - Bare `Txxxx` and relative paths `MAIL/.../Txxxx_...md` are resolved **strictly within the `project` of the current document** and replaced with `[[<proj>-Txxxx-IN|Txxxx]]` / `[[<proj>-Txxxx-OUT|Txxxx]]`.
   - Context protection: do not touch the contents of `` ```...``` ``, inline code `` `...` ``, headings `#`, URLs `https?://...` and paths to non-Markdown files (`.py`, `.log`, `.html`, `.png`, `.cs`, `.go`).
   - If `[[stem|alias]]` ends up inside a GFM table row (`| ... |`), the separator is escaped as `[[stem\|alias]]`.
   - If a local file is not part of the slice/vault (for example, source code `src/...` or a log `RUNLOGS/...`), the Markdown link `[label](path)` is converted into ``label (`path`)``, so that "ghost" non-existent nodes do not multiply in Obsidian.

*(A minimal optional improvement on the agents' side that does not break current templates: when issuing a ticket, ask `LEAD` to always state `Task:` in the header without leaving it empty and to keep the format `# \`Txxxx\` — ...` instead of free text, which `commit_ticket` and `rules/lead.md` already do, but in `T0098`/`T0105`/`T0111` and `cryptan-one` deviations still occurred.)*

---

### 5. A short guide for the owner: 5 steps to run the demo vault in Obsidian

1. **Open the folder as a Vault:** launch Obsidian → *Open folder as vault* (*Open a folder as a vault*) → choose `runtime\BUILD\obsidian-demo-vault\`. If a question about trusting plugins appears (if there are community plugins; only built-in functions are used here) you can safely open it, `.obsidian/` holds only the configured `graph.json`. The first thing to open is the starting map `00_Start_Here.md`.
2. **Look at the overall link graph (`Graph View`):** press `Ctrl+G` (or the graph icon in the left panel). You will immediately see 4 color clusters (`Concepts` — the purple center, `gray-factory-lab` — turquoise, `cryptan-one` — amber, `ingestion-lab` — emerald), enabled direction arrows and how `8` concepts stitch the projects together with bridges, while `lab-T0082-OUT` and `loadgen-T0082-OUT` live as separate nodes without merging.
3. **Look at `Local Graph` and `Backlinks` on live examples:**
   - In `00_Start_Here.md` click on `[[Frontend-React-TS7-and-Storybook]]` → in the right sidebar click the **Local Graph** icon (set `Depth = 2`) and the **Backlinks** tab (*Backlinks*): you immediately see side by side `loadgen-T0297-OUT` (upgrade to TS 7.0.2) and `lab-T0080-OUT` (rollback from TS 7.0.2 to TS 6.0.3).
   - Then open `[[lab-T0082-OUT]]` and look in its header at the link to the namesake `[[loadgen-T0082-OUT]]` and its local graph `IN ↔ OUT ↔ Concepts`.
4. **Open the 2D map `Cross-Project-Map.canvas`:** select the file `Cross-Project-Map.canvas` in the left file tree (or click the link from `00_Start_Here.md`). Scroll the mouse wheel with zoom: inside 4 colored groups live interactive document cards are laid out (in any of them you can click, scroll the text and jump to the note) and 18 labeled arrows of key findings.
5. **Open the catalog base `All-Tickets-and-Docs.base`:** click `All-Tickets-and-Docs.base` in the file tree (requires Obsidian `1.9+` with the built-in Core plugin **Bases**; if it is turned off in the left panel or in the *Core plugins* settings — turn `Bases` on). Switch the 3 ready views in the drop-down list at the top: *"All tickets and docs by project"* (a table with a count of incoming/outgoing links), *"Grouped by roles"* and *"Cross-project concepts and docs"* (cards). *(A backup option for old Obsidian versions or the Dataview plugin — the note `Dashboard-Dataview.md` and the static Markdown register in `00_Start_Here.md`.)*

---

## INCONCLUSIVE

- **`UNCHECKED` — live rendering of the assembled demo vault directly in the owner's desktop Obsidian window:** within the read-only analytical ticket the Obsidian GUI client was not launched on the machine, so the visual display of `All-Tickets-and-Docs.base`, `Cross-Project-Map.canvas` and `.obsidian/graph.json` in the `Obsidian` application itself was not checked live. The `.base` format was checked against the official documentation `help.obsidian.md/bases/syntax`, `.canvas` — against `jsoncanvas.org/spec/1.0`, and all YAML/JSON/links/tables were checked programmatically after the final build.
- **`HYPOTHESIS` — the exact shares of "closed / cancelled" statuses in `cryptan-one` and old reports without access to `state.db`:** since access to `state.db` files is strictly forbidden, the `status` and `task` metadata for `56` demo vault documents were reconstructed from the texts of `IN`/`OUT`, `HANDOFF.md` and `DOCS/loadgen-tasks/tasks.md`. In a future one-way projector the exact statuses must be taken from `GET /api/board` (or `show_ticket` / `list_tickets`).

## FACTS

### Delivered

1. **Converter and validator prototype:** `runtime\BUILD\T0111\build_demo_vault.py` — a deterministic Python script that reads 56 real documents of the three projects strictly read-only, adds YAML frontmatter, removes `Txxxx` collisions with project prefixes, stitches internal and cross-project `[[wikilinks]]` and performs automatic validation of the whole vault (`validation_summary.json`).
2. **Ready demonstration Obsidian Vault:** `runtime\BUILD\obsidian-demo-vault\`:
   - `00_Start_Here.md` — starting guide and a full Markdown register;
   - `Projects/gray-factory-lab/` (`22` real documents + `lab-Hub.md`);
   - `Projects/cryptan-one/` (`17` real documents + `cryptan-Hub.md`);
   - `Projects/ingestion-lab/` (`17` real documents + `loadgen-Hub.md`);
   - `Concepts/` (`8` cross-project hubs);
   - `.obsidian/graph.json` (`5` color groups, `showArrow: true`, tuned graph forces);
   - `Cross-Project-Map.canvas` (JSON Canvas 1.0: `4` groups, `35` file cards, `3` text cards with conclusions, `18` labeled edges);
   - `All-Tickets-and-Docs.base` (YAML for Obsidian Bases with formulas `file.backlinks.length`/`file.links.length` and `3` views);
   - `Dashboard-Dataview.md` (backup dashboard with 3 Dataview queries).

### ChecksRun

- **Inventory of all `.md` and non-`.md` files of the three projects (without `state.db`, `BUILD/`, `RUNLOGS/`, `calls/`):** the Python script recorded:
  - `gray-factory-lab`: `229` `.md`, `15` `.html`, `18` `.png`, `1` `.mp4`, `2` `.tsv`, `1` `.diff`; `0` BOM, `0` YAML frontmatter; `111` tickets (`T0001`–`T0111`); `IN` headings `# Txxxx ...` (`98`) / `# Ticket Txxxx:` (`13`); `Task:` empty (`64`) / filled (`47`).
  - `cryptan-one`: `1 135` `.md`, `6` `.png`, `3` `.py`, `2` `.txt`, `2` `.jsonl`, `1` `.html`, `1` `.json`, `1` `.ps1`, `1` `.patch`; `0` BOM, `0` YAML frontmatter; `527` tickets (`T0001`–`T0527`); `IN` with `$(System.Collections.Hashtable.Id)` (`2`: `T0474`, `T0475`), without a number (`2`: `T0451`, `T0463` in `LEAD/IN`); `Task:` empty (`439`), absent (`52`), filled (`38`).
  - `ingestion-lab`: `1 775` `.md`, `21` `.csv`, `1` `.py`, `2` `.ps1`, `1` `.json`, `2` `.txt`, `1` `.html`; `0` BOM, `0` YAML frontmatter; `845` tickets (`T0001`–`T8420`); `60` non-standard headings in `MAIL/`; `Task:` filled (`828`), absent (`17`), empty (`1`).
  - **`Txxxx` collisions:** `lab ∩ cryptan = 111`, `lab ∩ ingestion-lab = 108`, `cryptan ∩ ingestion-lab = 510`, intersection of all three projects = `108` (`T0001`–`T0111` minus 3 gaps in `ingestion-lab`).
- **Check of current specifications through `search_web`:** verified `help.obsidian.md/bases/syntax` and `help.obsidian.md/bases/functions` (`filters`, `formulas`, `properties`, `views`, `table`/`cards`, `groupBy`, `order`, `file.backlinks.length`, `file.links.length`), `jsoncanvas.org/spec/1.0` (`nodes`, `edges`, `group` z-index, colors `1..6`) and the `.obsidian/graph.json` schema (`colorGroups` with `(r << 16) + (g << 8) + b`, `showArrow`).
- **Build and automatic validation of the demo vault (`python runtime\BUILD\T0111\build_demo_vault.py`, exit code `0`):**
  - `ok: true`, `errors: []`;
  - `total_md_files: 69` (`real_project_docs: 56`, `project_hubs: 3`, `concept_hubs: 8`, `00_Start_Here.md`, `Dashboard-Dataview.md`);
  - `canvas_nodes: 42`, `canvas_edges: 18` (all target `file`s exist on disk, all `fromNode`/`toNode` are valid);
  - `base_views: 3` (valid YAML without BOM);
  - `wikilink_edges: 726` (`cross_project_wikilinks: 420`, by project: `cross-project: 278`, `gray-factory-lab: 213`, `ingestion-lab: 122`, `cryptan-one: 113`);
  - `broken_wikilinks: 0`, `broken_md_links: 0`, `unescaped_table_pipes: 0`;
  - checked the absence of `UTF-8 BOM`, the uniqueness of all `69` file names, the absence of shared bare `Txxxx` aliases between projects and the absence of secret patterns (`sk-`, `ghp_`, `xoxb-`, `AIza`).
- **Check of the cleanliness of the source repositories (`git -C ... status --short`):** in `D:\.DEV\gray-factory`, `gray-factory-mcp` and `D:\.DEV\cryptan-one` the output is empty, not a single source file or `state.db` was changed or opened.

### EvidenceAndArtifacts

- `runtime\BUILD\T0111\build_demo_vault.py` — reproducible generator and validator of the demo vault.
- `runtime\BUILD\T0111\validation_summary.json` — machine report of the final validation (`exit 0`, `0` errors).
- `runtime\BUILD\obsidian-demo-vault\` — ready demonstration Obsidian Vault (`00_Start_Here.md`, `Cross-Project-Map.canvas`, `All-Tickets-and-Docs.base`, `Dashboard-Dataview.md`, `.obsidian/graph.json`, `Concepts/`, `Projects/`).
- Primary sources studied (read only):
  - `gray-factory-lab`: `HANDOFF.md`, `runtime/DOCS/board/requirements.md`, `runtime/DOCS/loadgen-tasks/tasks.md`, `runtime/PLANS/P4.md`, `runtime/ARCHIVE/00_STATE.md`, tickets and reports `T0001`, `T0003`, `T0040`, `T0064`, `T0073`, `T0079`, `T0080`, `T0082`, `T0092`, `T0095`, `T0098`, `T0104`, `T0105`, `T0106`, `T0109`, `T0110`.
  - `cryptan-one-runtime`: `HANDOFF.md`, documents in `DOCS/` and `PLANS/`, `ARCHIVE/00_STATE.md`, tickets and reports `T0080`, `T0145`, `T0221`, `T0223`, `T0431`, `T0474`, `T0512`, `T0513`.
  - `ingestion-lab-agents-runtime`: `LEAD-HANDOFF.md`, `ARCHIVE/PLANS/gray-factory-portability.md`, `ARCHIVE/00_STATE.md`, `AUDIT/lead-architecture-audit-2026-11-25.md`, `AUDIT/analyst-report-sections-2026-11-26.md`, `ROADMAP/research/{s3_kafka_outbox_research_2026-11-22.md,batch_size_compression_research_2026-11-22.md}`, tickets and reports `T0001`, `T0082`, `T0098`, `T0297`, `T8241`, `T8413`, `T8415`.

## JUDGMENT

### LimitsOfAnalysis

- All conclusions on links, formats and collisions rest on direct reading of `.md` artifacts and a programmatic cut of `3 139` files; not a single `state.db` SQLite database and not a single closed chat outside text files was opened.
- The demo vault contains a representative slice of `56` real documents (`~1.8%` of the total corpus of `3 139` files), chosen for link density and demonstration of collisions; when scaling to all `3 139` files, the global Graph View will require enabling filters by path/task or working through `Local Graph` and `Bases`.
- The behavior of `.base` and `.canvas` in the specific installed version of Obsidian on the owner's PC remains `UNCHECKED` until the folder is opened in the application.

### IssuesAndRisks

- **Risk of a visual "hairball" on a full export of all 3 139 files without filters:** even on 56 documents there are `726` links; on export of the whole `LoadGen` corpus (`826` tickets) + `cryptan-one` (`527`) the global graph would become overloaded — so in an industrial projector it is worth either exporting `MAIL/` by an explicit filter (for example, `DOCS/`, `PLANS/`, `HANDOFF`, `AUDIT/` + active or key tasks), or configuring a starting filter in `.obsidian/graph.json`.
- **Risk of the demo slice going stale:** since `obsidian-demo-vault` is a static demonstration copy in `BUILD/T0111`, changes in the live `runtime/` will not get into it automatically until `build_demo_vault.py` is rerun or a permanent one-way projector is created.
- **Risk of accidentally editing copies instead of originals:** even with a one-way projector it is important to clearly separate in the vault the mirror folder (`Projects/`, overwritten by the projector) and the personal/analytical part (`Concepts/`, `Notes/`, edited by the owner), otherwise manual edits in `Projects/` will be overwritten on the next synchronization.

### FollowUp

- **The owner:** open `runtime\BUILD\obsidian-demo-vault\` in Obsidian following the 5-step guide (section 5) and check live Graph View, Local Graph, `Cross-Project-Map.canvas`, `All-Tickets-and-Docs.base` and `Backlinks`.
- **The owner / `LEAD` (if the demo is assessed positively):** open a separate task to create a permanent one-way projector (extending the logic of `build_demo_vault.py` to incremental export of `DOCS/`/`PLANS/`/`HANDOFF`/`AUDIT/` + selections of `MAIL/`, pulling statuses and tasks from `GET /api/board` of the three projects into a single permanent vault outside `BUILD/`).
