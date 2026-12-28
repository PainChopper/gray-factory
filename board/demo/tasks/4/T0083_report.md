# `T0083` — Algorithms and libraries for the visual layout of the ticket tree and graph on the board

Role: `ANALYST`
Task: `4`
SourceTicket: `MAIL/ANALYST/IN/T0083_20261215-0052_ANALYST_board-layout-algorithms.md`

## Summary

- A comparative study was done of five approaches and libraries for laying out ticket graphs (`d3-hierarchy`/`d3-flextree`, `@dagrejs/dagre`, `d3-dag`, `elkjs`, `@xyflow/react` and an own layered layout in TypeScript) across the spectrum from a strict downward tree to a dense "interweaving of leaves" with cycles.
- The compatibility of the candidates with the board stack was checked (`react ^19.3.1`, `typescript 6.0.3`, `vite ^8.4.3`, `storybook ^11.0.5`, strict `tsconfig.json` settings), the features of variable-height cards and the data of live graphs from the `T0082` report were taken into account (almost half of the raw links are transitive shortcuts).
- Recommended **main variant**: an own compact layered layout in TypeScript (~160–200 lines, `0` new npm packages) + a light Pan/Zoom viewport (~50 lines), supplemented with board domain rules (transitive reduction, folding of linear `DONE` chains and multi-row packing of wide fans).
- Recommended **fallback path if graphs grow more complex**: as a first step — a single-file replacement of the layout engine with `@dagrejs/dagre` (`~17–18 KB` gzip, MIT, built-in TS types), as a second step (if dense graphs of `30–100+` tickets appear with a requirement for non-overlapping orthogonal buses and ports) — `elkjs` (`~436 KB` gzip, `EPL-2.0 OR GPL-3.0-or-later`) with lazy loading through a Web Worker.
- Using `@xyflow/react` (`~87.5 KB` gzip, MIT) was found redundant for a viewing and navigation mode: it is an interactive UI canvas, not a layout algorithm; it is justified only when moving to manual graph editing with the mouse.
- A self-contained clickable comparison page `DOCS/board/layout-compare/index.html` was created in the approved Deep Sea theme with four live algorithms in JS, three switchable complexity scenarios (`11`, `15` and `21` tickets), toggles for transitive reduction and chain folding, synchronized link highlighting and a ticket inspector; 6 PNG previews were rendered and checked visually.
- Failures during the work (fixed): on the first run the own JS Sugiyama engine on the comparison page drifted to the right and made extra crossings because indices were not recomputed in the pass and nodes were shifted without returning to the center (fixed to `0` crossings on the tree and Task #1 and `3–4` on the interweaving); `msedge.exe --headless=new` did not write a PNG, so the render was done through `chrome.exe --headless=new` (`exit=0`).
- Limitation of the analysis (`UNCHECKED`): npm packages in `board/package.json` were not installed (forbidden by the ticket), so exact bundle sizes and weights are given from open registry/search data, and compiling the candidates under `typescript@6.0.3` and the behavior of the `vite@8.4.3` bundler with the `elkjs` worker were not checked by a build.
- Noted in `OUT_OF_SCOPE` that the current cards in `board/src/` have no short description field (and no fixed width outside the kanban column), and when Pan/Zoom of the graph is added to `TaskDetail`, an explicit limit of card width and text height in the styles will be needed.
- Decisions required from the owner: (1) approve starting with an own layered layout (`0` npm dependencies) or choose `@dagrejs/dagre` right away; (2) approve or adjust the folding of long `DONE` chains (`3+` in a row) into a `+N DONE` capsule; (3) confirm that an interactive canvas with node dragging (`@xyflow/react`) is not needed now.

## FAILED

- The first implementation of the Sugiyama prototype in `DOCS/board/layout-compare/index.html` had two algorithmic defects found by visual check of the first PNG previews: (1) in the barycentric ordering pass the positions of the neighboring layer were not updated layer by layer, and leaves without outgoing links got the old index instead of a scaled position, which gave `1` crossing even on a clean tree and `24–59` crossings on the dense graph; (2) layer-by-layer alignment pushed collisions only to the right (`2898×2238` px). The algorithm was rewritten to layer-by-layer recomputation of positions with transposition polishing (adjacent transpose) and symmetric centering around the axis, and the minimum `fitTransform` scale was lowered from `0.24` to `0.10`. After the fix crossings on the clean tree and Task #1 dropped to `0`, on the "interweaving of leaves" to `3–4`.
- The first launch of headless Edge (`msedge.exe --headless=new`) to generate PNG previews finished with code `0` but did not create a single PNG file; switching to `chrome.exe --headless=new` with `Start-Process -Wait` and a separate `--user-data-dir` solved the problem (`exit=0`, all 6 PNG created and inspected).
- In `DOCS/board/layout-compare/index.html` before the final check a mismatch was noticed between the initial JS state (`state.scenario = 'task1'`) and the active button in HTML (`data-sc="tree"` with the class `active`); fixed by syncing the `active` class on `data-sc="task1"`, validation and the render of `index.png` were run again.

## BLOCKED

none

## OUT_OF_SCOPE

- `gray-factory-mcp/board/src/components/KanbanCard.tsx` and `gray-factory-mcp/board/src/model.ts` — currently the `BoardTicket` snapshot passes only `name` and `outcome` (without the 1–2 lines of short description from the task statement mentioned in the ticket inputs), and in `styles.css` the `.card` class sets no fixed width outside the `.kanban` grid. When implementing the graph view it will be necessary either to pass a short description in `BoardTicket` / `TicketLinkIndex`, or to fix the card width explicitly (`~204–220 px`) and truncate text (`line-clamp: 2`).
- `gray-factory-mcp/board/package.json` — with the current configuration `npm run build` in the `T0078` reports noted a Vite warning about chunk size; adding large packages like `elkjs` or `@xyflow/react` without code splitting would noticeably strengthen this effect.

## CONCLUSIVE

- **Question 1 (the spectrum of algorithms "clean tree → rare links → interweaving of leaves"):**
  The spectrum is covered by three main algorithm classes and one UI canvas class.
  1. **Strict tree (Reingold–Tilford / Buchheim):** optimal for a clean tree (`10/10`) and a tree with rare cross links (`8/10` after transitive reduction and extracting a spanning tree with bracket arcs on top). On the "interweaving of leaves" (`3/10`) it degrades: the skeleton hides real merges, and non-tree arcs cut the columns and cross (`8` crossings against `3–4` for layered layouts in our test bench).
  2. **Layered DAG (the Sugiyama framework — `@dagrejs/dagre`, `d3-dag`, an own mini version):** a universal balance for the whole spectrum (`7–9/10` on a tree, `9/10` on rare links, `8/10` on interweaving). Minimizes crossings in layers, introduces virtual dummy nodes to route long edges around cards and pulls merge nodes toward both parents. The weak point for a live auto-updating board is layout instability when a new edge is added (node reordering in a layer).
  3. **Orthogonal port-based layered DAG (`elkjs`, the `layered` algorithm):** best for dense interweaving and complex cycles (`9.5/10`): explicit ports on the top/bottom edges and channel separation of horizontal tracks exclude overlapping of parallel lines, and cycles go into a separate outer channel. The downside is a visually "circuit diagram" look and a heavy runtime (~436 KB gzip).
  4. **Interactive canvas (`@xyflow/react`):** not a layout algorithm at all — it is a layer of rendering, panning and node editing on top of which `dagre`, `elkjs` or own code still has to be connected.

- **Question 2 (comparison of candidates and compatibility with the `board/package.json` stack):**
  The detailed matrix is in the `FACTS / Delivered` section. Key compatibility conclusions:
  - The board stack (`react ^19.3.1`, `typescript 6.0.3`, `vite ^8.4.3`, `storybook ^11.0.5`, `strict: true`, `moduleResolution: "bundler"`, `types: ["vite/client"]`) places a hard requirement on quality built-in TypeScript declarations and clean ESM.
  - In **TypeScript 6.0** (`6.0.3` in `board/node_modules/typescript`) the `strict` option is `true` by default, and `types` is `[]` by default. Packages without their own `.d.ts` (for example, `d3-hierarchy`, which needs a separate `@types/d3-hierarchy`) or outdated wrappers create extra type noise; `@dagrejs/dagre` (v3.x), `d3-dag` (v2.x) and `elkjs` (v0.12.x) ship their own types (`elkjs` — with a caveat about setting up the Web Worker in Vite 8 and Storybook 11).
  - By weight and licenses: own layout (`0 KB`, 0 external licenses) < `d3-hierarchy` (`~4–5 KB` gzip, ISC, but without DAG support and variable height out of the box) < `@dagrejs/dagre` (`~17–18 KB` gzip, MIT) < `d3-dag` (`~41.1 KB` gzip, MIT, fails on cycles without preprocessing) < `@xyflow/react` (`~87.5 KB` gzip, MIT, needs a layout engine) < `elkjs` (`~436 KB` gzip, `EPL-2.0 OR GPL-3.0-or-later`).

- **Question 3 (solving four problems of real tasks):**
  - *A long chain (20+ tickets in a row):* any classic top-down algorithm (`d3-hierarchy`, `dagre`, `elkjs`) stretches it into a narrow ribbon `3000+ px` tall. Solved by **folding consecutive linear `DONE` nodes (`3+` in a row with `in=1, out=1`)** into an expandable `+N DONE` capsule — this reduced the height of Scenario 3 in our comparison from `2097 px` (Sugiyama/ELK) to `1569 px` (own + folding).
  - *A wide fan (10 tickets from one root):* standard `d3-hierarchy` / `dagre` / `d3-dag` put all children in one horizontal row (`2200+ px` wide). Solved by **multi-row packing of the fan (`3` columns from a vertical/comb bus)** or domain collapsing of closed siblings of the fan; at the `elkjs` level there is a partial solution through wrapping options, but tuning them on heterogeneous graphs is fragile.
  - *Cross "suspicious" links:* the decisive first step is **transitive reduction** (by the `T0082` measurements it removes `46.9%–49.5%` of duplicating edges before layout!). The remaining `2+`-parent links are drawn with an amber dashed line, and cycles (`fromNum > toNum`) with a coral arc and a `↻ cycle` badge, moved to the right bypass channel.
  - *Zoom/scroll and variable card height:* a fixed card width (`~204–220 px`) + CSS `line-clamp: 2` give a predictable height, and `useLayoutEffect` + `ResizeObserver` if needed measure the actual height of the DOM card precisely before repaint without `@xyflow/react`; zoom and dragging of the viewport background are implemented in `~50` lines through CSS `transform: translate(...) scale(...)` over plain Deep Sea HTML cards and a background `<svg>`.

- **Question 4 (recommendation: main + fallback variant and justification of dependencies):**
  - **Main variant:** **Own layered layout in TypeScript (~160–200 lines) + a light Pan/Zoom viewport (~50 lines), `0` new npm packages.** No external library is needed for tasks of `5–30` tickets given the natural chronological order of `Txxxx` and domain rules (`DONE` folding, fan packing).
  - **Fallback variant (stage 2):** **`@dagrejs/dagre`** (~17–18 KB gzip, MIT) — the minimum requirement for adding it: real tasks get dense graphs of `25–60+` tickets with `30%+` cross links and jumps over 3–6 layers, where the simplified barycenter gives extra crossings, and Dagre's Brandes–Köpf algorithm aligns long branches without skew. The secondary heavy reserve is **`elkjs`** (only through a lazy Web Worker) when a requirement appears for strictly non-crossing orthogonal channels, explicit ports and nested groups at `50–100+` nodes.

- **Question 5 (visual comparison in Deep Sea):**
  A self-contained page `DOCS/board/layout-compare/index.html` was prepared without external dependencies, with a live implementation of all 4 approaches in the browser, switching of 3 complexity scenarios, a `2×2` comparison mode and focus on one algorithm, toggles for transitive reduction and chain folding, synchronized node selection and a modal ticket inspector.

## INCONCLUSIVE

none

## FACTS

### Delivered

#### 1. Characteristics of the board stack (from `board/package.json` and `board/tsconfig.json`)

- **UI and render:** `react ^19.3.1`, `react-dom ^19.3.1`, `react-markdown ^10.1.0`, `remark-gfm ^4.0.1`.
- **Tools and types:** `typescript ^6` (installed version **`6.0.3`** per `board/node_modules/typescript/package.json`), `@types/react ^19.3.4`, `@types/react-dom ^19.3.0`, `vite ^8.4.3`, `@vitejs/plugin-react ^6.3.1`, `storybook ^11.0.5`, `@storybook/react-vite ^11.0.5`.
- **Key options of `board/tsconfig.json`:** `"strict": true`, `"moduleResolution": "bundler"`, `"module": "ESNext"`, `"target": "ES2022"`, `"isolatedModules": true`, `"types": ["vite/client"]`, `"skipLibCheck": true`.

#### 2. Comparison table of candidates (for question 2)

| Candidate | Algorithm | Version / Weight (min / gzip) | License | Compatibility with the `board/` stack | Variable height/width cards | Behavior with "interweaving" and cycles | Requirement for which the library is needed |
|---|---|---|---|---|---|---|---|
| **Own layered layout** (TS, ~160–200 lines) | Chronological cycle splitting + longest-path layers + dummy nodes + 4–12 barycenter passes + folding of `DONE` and fans | **0 KB** (0 npm packages) | Project code | **100% native** (React 19, TS 6 `strict`, Vite 8, Storybook 11) | Native: layer `h` accounting + `ResizeObserver` measurement or `line-clamp` | Copes at `5–30` nodes; routes cycles (`from > to`) to the right bypass channel; at `40%+` cross links falls behind Brandes–Köpf and ELK | **Refusing dependencies** is justified while graphs are up to ~30 nodes and domain folding of chains and fans matters more |
| **`d3-hierarchy`** (+ opt. `d3-flextree`) | Strict tree (Reingold–Tilford, `d3.tree()`) | `3.1.3` / ~14–15 KB min (~4–5 KB gzip) + `@types/d3-hierarchy` | **ISC** | No built-in `.d.ts` (needs `@types/d3-hierarchy`); `UNCHECKED` under TS 6 (`types: ["vite/client"]`) | **Poor in `d3.tree()`** (uniform `nodeSize` step); needs a level-height wrapper or the extra package `d3-flextree` | **Does not support DAGs and cycles**: requires manual construction of a spanning tree and manual drawing of cross arcs on top | A strict symmetric tree without merges (`100%` tree), if one does not want to write Reingold–Tilford contours by hand |
| **`@dagrejs/dagre`** (active fork of `dagre`) | Classic Sugiyama (Network Simplex + medians + Brandes–Köpf) | `3.1.x` (`3.1.5` by search) / ~51–53 KB min (**~17–18 KB** gzip), 1 dep. `@dagrejs/graphlib` | **MIT** | Built-in TS types, ESM + CJS; framework-independent (`UNCHECKED` in `vite@8` / `ts@6`) | **Good**: natively accepts `width`/`height` per node; returns the center `(x, y)` (needs a `-w/2, -h/2` shift) | **Good**: reverses cycles itself at the layout stage and minimizes crossings; parallel edges without ports may run close/merge; known bugs with nested clusters | Needed when **high compactness and few crossings on dense DAGs (25–60+ nodes)** are required, thanks to Network Simplex and Brandes–Köpf |
| **`d3-dag`** | Modular Sugiyama / Zherebko in TS | `2.0.x` / ~133.2 KB min (**~41.1 KB** gzip), 0 dep. | **MIT** | TypeScript-first (without `@types`), clean ESM (`UNCHECKED` under `ts@6`) | **Good**: `.nodeSize(n => [w, h])` (important to handle `null`/dummy nodes) | **Fails on cycles** (`dagStratify`/`graphConnect` require a strict DAG) — manual cycle preprocessing is needed; 2.3× heavier than `dagre` | Fine custom Sugiyama operators are needed (for example, quadratic coordinate optimization) in a pure TS package |
| **`elkjs`** (Eclipse Layout Kernel, GWT) | ELK Layered + ports + orthogonal channel routing | `0.12.x` (`0.12.1`) / ~1.28–1.4 MB raw (**~436 KB** gzip); `elk-api` 6.6 KB + worker 1.26 MB | **EPL-2.0 OR GPL-3.0-or-later** | Built-in TS types; **requires asynchronous computation and a Web Worker** (`new URL('elkjs/lib/elk-worker.min.js', import.meta.url)` or `public/`) — `UNCHECKED` in the Vite 8 + Storybook 11 combination | **Excellent**: native `width`/`height`, padding computation, automatic placement of ports and subblocks | **The benchmark for interweaving**: separate orthogonal tracks between layers (they do not merge), explicit ports, neat return of cycles | A requirement for **non-crossing orthogonal buses, explicit ports and nested groups** on graphs of `30–100+` tickets |
| **`@xyflow/react`** (formerly React Flow) | Not a layout: an interactive graph UI canvas | `13.x` (`13.1.0`) / ~259.3 KB min (**~87.5 KB** gzip) + a layout engine | **MIT** | `peerDependencies`: `react >= 18`, `react-dom >= 18` (compatible with React 19); its own CSS layer; `UNCHECKED` in Vite 8 / TS 6 | **Yes**, through a two-pass `ResizeObserver` (`useNodesInitialized` → `node.measured`) | Depends on an external engine (`dagre`/`elkjs`), on recalculation a position jump is possible on the first frame | A requirement appears to **edit the graph on the canvas**: dragging cards by hand, drawing links with the mouse, a minimap |

> **Note on the data:** exact minor/patch version numbers and bundle sizes of external libraries are taken from web search (npm / Bundlephobia / GitHub releases) and were not checked by installing into `board/` (`UNCHECKED` in the `board/` environment).

#### 3. Measurements of the live comparison on the page `DOCS/board/layout-compare/index.html`

On the self-contained Deep Sea style page all 4 layout algorithms are implemented in the browser (pure ES5/ES6 JS, without CDN) and tested on 3 scenarios:

| Scenario (reduction on) | 1. Strict tree (Reingold–Tilford) | 2. Layered DAG (Sugiyama) | 3. Orthogonal ports (ELK) | 4. Own layered + folding (recommendation) |
|---|---|---|---|---|
| **1. Clean tree** (11 tickets, 10 links, 0 merges, 0 cycles) | `1283×718` px · **0** crossings | `1256×718` px · **0** crossings | `1256×718` px · **0** crossings | `1256×736` px · **0** crossings |
| **2. Lab Task #1** (15 tickets, 19 links, 4 merges, 0 cycles) | `944×1410` px · **0** crossings *(host branch separately on the right, amber brackets)* | `851×1892` px · **0** crossings *(a line up to layer 10)* | `862×1892` px · **0** crossings *(ports and channels)* | `854×1952` px · **0** crossings |
| **3. Dense interweaving + cycle + fan** (21 tickets, 29 links, 6 merges, 1 cycle `T0055→T0054`) | `1622×1665` px · **8** crossings *(long amber arcs cut columns)* | `1439×2097` px · **4** crossings *(smooth curves through dummy corridors)* | `1546×2097` px · **4** crossings *(separate 90° tracks and a right cycle channel)* | `1432×1569` px · **3** crossings · **5 DONE folded** (`−528 px` in height!) |

The key observation for Scenario 2 (Task #1): the strict tree (`944×1410` px) here turns out to be more compact in height than the layered DAG (`851×1892` px), because the binding `T0072 → T0078` in the DAG lowers the whole right branch below the long 7-step design chain `T0065..T0072`. On the contrary, in Scenario 3 the strict tree loses readability (`8` crossings by arcs over nodes), and the own layered layout with `DONE` chain folding wins both in the number of crossings (`3`) and in height (`1569` px against `2097` px).

#### 4. Recommended architecture for `board/` (Stage 1 and Stage 2)

1. **Stage 1 (main — 0 new npm packages):**
   - Module `board/src/layout/ticketLayout.ts` (~160–200 lines):
     1. Scope by the selected task (`externalRefs` are moved out as chips on the card, as proposed in `T0082`).
     2. Transitive reduction in the forward DAG (`fromNum < toNum`).
     3. Splitting cycles (`fromNum > toNum`) into a list of back edges (`cycle`).
     4. Folding linear `DONE` chains (`in=1, out=1`, length $\ge 3$) into a `+N DONE` capsule expandable by click.
     5. Topological layers + slack tightening + dummy nodes + layer-by-layer barycenter with transposition polishing + symmetric alignment taking into account the real layer height (`max(node.h)`).
     6. Multi-row packing of wide fans ($\ge 5$ single-parent children on one layer) into a 3-column bus.
   - Component `TicketGraphView.tsx` (~100–130 lines, including ~50 lines of Pan/Zoom viewport on `transform: translate(...) scale(...)` with `+ / − / Fit` buttons and the mouse wheel):
     - Reuses the Deep Sea styles (`.rolep`, `[data-age]`, color SVG state icons, strike-through of `REJECTED`/`CANCELLED`), fixes the card width (`~204–220 px`) and truncates the description to 2 lines (`-webkit-line-clamp: 2`).
     - The `Link tree | Kanban` switch in `TaskDetail.tsx` leaves the `T0078` kanban untouched.
2. **Stage 2 (fallback — when tasks actually get more complex):**
   - The interface `layoutTicketGraph(nodes, edges): LayoutResult` isolates coordinate computation from React rendering.
   - If tasks with `25–60+` tickets and `30%+` cross merges appear, replacing the contents of `ticketLayout.ts` with a call to `@dagrejs/dagre` (`~18 KB` gzip) takes one file without reworking the viewport and cards.
   - If guaranteed non-crossing of buses, explicit ports and nested containers of adjacent tasks at `50–100+` tickets are additionally required — `elkjs` is connected into the same asynchronous interface through a lazy Web Worker.

### ChecksRun

- **Check of repositories before and after the work (cleanliness of product and rules):**
  - `git -C gray-factory-mcp status --short` → empty (`exit=0`).
  - `git -C D:\.DEV\gray-factory status --short` → empty (`exit=0`).
- **Check of the product code and the ban on `state.db` / `task-view`:**
  - `state.db` was not opened; the directory `DOCS/board/task-view/` was not opened and not changed; only the permitted files `board/package.json`, `board/tsconfig.json`, `board/vite.config.ts`, `board/node_modules/typescript/package.json`, `board/src/*.ts(x)`, `board/src/styles.css`, `DOCS/board/requirements.md`, `DOCS/board/board-mockup-6.html`, `DOCS/board/board-mockup-6.png`, as well as the `MAIL/` files in the `ReadAllowlist` were read.
- **Check of the validity and self-containment of `DOCS/board/layout-compare/index.html`:**
  - A Python check of the encoding (UTF-8 without BOM), the absence of external `http(s)://` links (`external refs: 0`) and a check of the JS script through `node --check` → `exit=0` (file size `100 363` bytes).
- **Check of the live DOM and render in headless Chrome (`chrome.exe --headless=new`):**
  - `--dump-dom` for `?sc=tangle&view=grid` → `exit=0`, `hasFold=True`, `g-nodes=80` (79 nodes in 4 panels + 1 template line in `<script>`), `edges=113`.
  - Rendered and visually inspected through `read_file` 6 PNG previews: `index.png`, `preview-1-tree.png`, `preview-2-task1.png`, `preview-3-tangle.png`, `preview-4-focus-elk.png`, `preview-5-focus-folded.png` (all `exit=0`).

### EvidenceAndArtifacts

- `DOCS/board/layout-compare/index.html` — a self-contained comparison page of layout algorithms in the Deep Sea style (3 complexity scenarios, 4 live JS algorithms, a `2×2` comparison mode and focus with pan/zoom, toggles for transitive reduction and chain folding, synchronized link highlighting and a clickable ticket inspector).
- `DOCS/board/layout-compare/index.png` — preview of the initial screen (`Task #1` in `2×2` comparison mode).
- `DOCS/board/layout-compare/preview-1-tree.png` — Scenario 1: clean tree (`0` crossings in all 4 algorithms).
- `DOCS/board/layout-compare/preview-2-task1.png` — Scenario 2: lab Task #1 (`0` crossings, comparison of compactness of the tree and layered layouts).
- `DOCS/board/layout-compare/preview-3-tangle.png` — Scenario 3: dense "interweaving of leaves" + cycle + fan (tree `8` crossings vs Sugiyama/ELK `4` vs own + folding `3` and `−528 px` in height).
- `DOCS/board/layout-compare/preview-4-focus-elk.png` — focus mode of the orthogonal port layout (ELK style) on Scenario 3 with the right cycle return channel.
- `DOCS/board/layout-compare/preview-5-focus-folded.png` — focus mode of the recommended own layout with the `+5 DONE (T0046..T0052)` folding on Scenario 3.
- Studied project sources: `gray-factory-mcp/board/package.json`, `tsconfig.json`, `vite.config.ts`, `node_modules/typescript/package.json`, `src/App.tsx`, `src/model.ts`, `src/styles.css`, `src/components/KanbanCard.tsx`, `src/components/TicketKanban.tsx`, `src/components/TicketDialog.tsx`; `DOCS/board/requirements.md`, `DOCS/board/board-mockup-6.html`; reports `T0075`, `T0076`, `T0078`, `T0080`, `T0082`.

## JUDGMENT

### LimitsOfAnalysis

- **Compatibility with `typescript@6.0.3` and `vite@8.4.3` when installing packages (`UNCHECKED`):** by the ticket rules `board/package.json` was not changed and packages were not installed; the compatibility assessment of `@dagrejs/dagre`, `d3-hierarchy`/`d3-dag`, `elkjs` and `@xyflow/react` is based on analysis of `tsconfig.json`, `package.json` and documentation/web search. Separately, the `elkjs` Web Worker (`elk-worker.min.js`) in the Vite 8 + Storybook 11 build requires a live check when added.
- **Exact bundle sizes (`UNCHECKED`):** given from public npm/Bundlephobia data from web search; the real size after tree-shaking in Vite 8 for `board/` was not measured.
- **Fidelity to the reference libraries (`HYPOTHESIS` / prototype limitation):** in `DOCS/board/layout-compare/index.html` the algorithms `Reingold–Tilford`, `Sugiyama` and `ELK Orthogonal` are implemented independently in JS without connecting npm packages. The real library `@dagrejs/dagre` (with Network Simplex + Brandes–Köpf) and the real `elkjs` (with the full GWT solver and compactor) may give slightly different coordinates on large graphs of `30–100+` tickets (`HYPOTHESIS`).
- **Interactive clicks in the browser (`UNCHECKED` in the headless run):** in Chrome the statically rendered DOM (`--dump-dom`) and 6 visual previews by URL parameters (`?sc=...&view=...`) were checked; interactive opening of the ticket dialog, switching toggles with the mouse and expanding the `+5 DONE` capsule were checked by code and JS syntax (`node --check`), but not by a script click in the browser.

### IssuesAndRisks

- **Node jumps on the 5-second auto-update (`App.tsx`):** in Sugiyama-class algorithms adding one new ticket or cross edge can rearrange the order of nodes in a layer. Mitigation: cache the layout result by a structural hash of the graph (`nodes+edges`), do not recompute coordinates when only the status/age of an existing ticket updates, and when coordinates change use a soft `transition` or anchor sorting by `TicketId`.
- **Difference between the estimated and the real height of React cards:** in the prototype the card height is computed from the title and description length. In live React code, with wrapping of long ticket names or adding chips of external tasks, it is better to fix the height with a strict `line-clamp` + fixed width, or read the actual `offsetHeight` through `ResizeObserver` in `useLayoutEffect` (once at graph mount).
- **Growth of graph height on linear design chains without folding:** as Scenario 2 (Task #1) showed, a long chain of approvals (`T0065..T0072`) with at least one connecting edge downward (`T0072 → T0078`) stretches the layered graph to `~1900 px` and leaves parallel branches high at the top. Mitigation: allow manual collapsing of long `DONE` chains (even with intermediate triangular links present, at the user's choice) or show a warning hint for the tree mode.

### FollowUp

Decisions of the owner and `LEAD` before issuing the `CODER` ticket:

1. **Choice of layout architecture:** approve starting with an **own layered layout in TypeScript (~160–200 lines, `0` new npm dependencies)** + a light Pan/Zoom viewport (the recommended main variant), or permit installing `@dagrejs/dagre` (`~18 KB` gzip, MIT) right away.
2. **Approval of domain folding for long chains and fans:** approve automatic collapsing of consecutive linear `DONE` chains (`3+` in a row) into a `+N DONE` capsule expandable by click and 3-column packing of wide fans (`5+` child tickets from one node).
3. **Confirmation of refusing `@xyflow/react`:** confirm that manual card dragging and editing links with the mouse on the canvas are not required and a viewing mode with zoom, background dragging and click into `TicketDialog` is enough.
4. **Integration with `T0082`:** when issuing the implementation ticket for `CODER`, combine `TicketLinkIndex` from `T0082` with the `layoutTicketGraph` interface and a check of the actual card height (take into account the `OUT_OF_SCOPE` note about the short description in `BoardTicket` and the `key` on `TicketDialog` from `T0082`).
