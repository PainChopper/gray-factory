# `T0086` — Academic algorithms for positioning nodes on a tree and a layered graph

Role: `ANALYST`
Task: `4`
SourceTicket: `MAIL/ANALYST/IN/T0086_20261215-0131_ANALYST_board-positioning-algorithms.md`

## Summary

- An overview was done of classic, dissertation and modern algorithms for positioning nodes `(x, y)` across the four requested classes of problems (trees with cards of different size, Phase 3 Sugiyama, constrained stress / `IPSep-CoLa`, dynamic stability *Mental Map*) with a special focus on hybrid approaches for **mostly tree-like graphs ("near-trees") with local tangling closer to the leaves and the lower part**.
- In the **tree** class the evolution Reingold–Tilford (1981, $O(n)$) → Walker (1990, $O(n^2)$) → Buchheim–Jünger–Leipert (2002, $O(n)$) → van der Ploeg (2014, $O(n)$ for *non-layered* trees with cards of different width and height through contour threads and the `IYL` structure) was traced.
- In the **layered DAG (Phase 3 Sugiyama)** class quadratic programming / Priority Method (Sugiyama–Tagawa–Toda 1981), Pendulum / Manhattan (Sander 1995/1996), Network Simplex (Gansner–Koutsofios–North–Vo 1993, the basis of `dot`) and the linear Brandes–Köpf (2001/2002, $O(V+E)$) were examined, including the critical pitfalls of the latter: two bugs in `horizontal_compaction` / `place_block` per the Erratum Brandes–Walter–Zink (2020) and the base paper's unsuitability for variable node width and ports (fixed in Rüegg et al. 2015 / ELK).
- In the **force/stress and hybrid methods** class Kamada–Kawai (1989), Fruchterman–Reingold (1991), Stress Majorization (Gansner–Koren–North 2004), `DIG-CoLa` (Dwyer–Koren 2005), `IPSep-CoLa` (Dwyer–Koren–Marriott 2006) were examined, as well as *near-tree* approaches: spanning tree + controlled arcs (*TreePlus*, Lee et al. 2006) and decomposition into biconnected blocks and the tree of articulation points (Tarjan 1972; *TopoLayout*, Archambault–Munzner–Auber 2007; *HOLA*, Kieffer et al. 2016).
- A key limitation of the "blind" undirected block-cut tree on directed ticket graphs was shown: a single long bypass edge from the upper part of the tree to a lower leaf turns the whole trunk into one giant biconnected component; for `GrayFactory.Board` graphs a **tree-anchored hybrid layout** is optimal (a clean spanning tree skeleton at the top + a local reordered cluster with a diagnostic "⚠ interweaving" highlight at the bottom).
- On the question **Brandes–Köpf vs Network Simplex vs anchored barycenter** on graphs of 10–60 nodes it was established that writing our own Brandes–Köpf (~220–320 lines counting the 2020 fixes and different widths) or Network Simplex (~250–400 lines) inside `ticketLayout.ts` is not reasonable: the base layer-by-layer barycenter + straightening of `dummy` corridors cover typical tasks, and with real growth of tangledness it is simpler to switch the engine to `@dagrejs/dagre` in one file (as already laid down in `T0083` and `DOCS/board/requirements.md`).
- On the question of **Mental Map** on the 5-second auto-update the models of Misue et al. (1995), *DynaDAG* (North 1995/1996; North–Woodhull 2001/2002), Branke (2001), *Foresighted Layout* (Görg et al. 2004) and the ELK `modelOrder` / `semiInteractive` options were examined, and 4 simple stabilization techniques without shaking the screen were put together.
- A prioritized shortlist of **4 targeted improvements** was prepared (from ~15 to ~55 lines of TypeScript each) for the next step of developing `ticketLayout.ts` and an explicit list of excessive techniques.
- Limitation of the analysis: the `board/src/` code (where `T0085` works in parallel) and `state.db` were not opened, so the exact binding to lines of the `T0085` implementation and the effects on future graphs of `40–60+` tickets are marked as `HYPOTHESIS` / `UNCHECKED`.
- Recommendation for `LEAD` and the owner: accept `T0085` and evaluate the base heuristic on live tasks; if card jumps on the 5-s poll or a visual "pulling" of the upper tree by the lower interweavings are found, introduce points #1 (Mental Map + order anchoring) and #2 (tree-anchored skeleton + diagnostic zone of local interweaving) one after another.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **Question 1 (Map of positioning algorithms and near-trees):**
  A full systematization by 5 algorithm classes with authors, years, complexity and essence is given in the `FACTS / Delivered` section (§ 1 and the summary table § 2). The key architectural conclusion for graphs with a prevalence of tree and local tangling toward the leaves:
  1. Pure tree algorithms (Buchheim–Jünger–Leipert 2002; van der Ploeg 2014) keep the upper hierarchy and different card sizes perfectly in $O(n)$, but with merges at the bottom (`2+` parents) and cycles they do not bring branches to common sinks, because of which cross arcs cut through unrelated columns.
  2. Pure stress algorithms (`Stress Majorization`, `DIG-CoLa`, `IPSep-CoLa`) remove rectangle overlaps through gradient projection but blur the cascading tree structure (turn it into a web with slanted edges and a global reaction to a local insertion).
  3. A pure *near-tree* decomposition by undirected biconnected components (*Block-Cut Tree* / *TopoLayout* / *HOLA*) is theoretically ideal precisely for "a tree + tangled clusters at the ends", but on a DAG it requires mandatory transitive reduction and filtering of long skip edges: without that one crosspiece from the root to a leaf glues the whole chain into a single block. The optimal one for our board is a **tree-anchored modification of Sugiyama**: the upper branches are fixed by the spanning tree order, and the local cluster of merges/cycles at the bottom is reordered within itself and explicitly framed as a warning to the owner.

- **Question 2 (Comparison by aesthetic metrics for ticket cards):**
  A detailed summary table for 8 algorithms is given in `FACTS / Delivered` (§ 2). On ticket cards of width ~204–220 px and variable height (`68–135 px` depending on the title, description and external chips):
  - **Absence of "skew to the right"** is achieved either by symmetric 4-pass averaging (Brandes–Köpf), or by symmetric layer-by-layer repulsion from the layer center with two-sided relaxation (the variant from the `T0083` prototype), or by an exact contour tree (Buchheim / van der Ploeg). A naive single-pass shift of collisions from left to right is guaranteed to create rightward drift.
  - **Straightness of the main branches** is maximal in Buchheim / van der Ploeg on a clean tree (the parent strictly above the center of the children, vertical lines along branch axes) and in Brandes–Köpf / Network Simplex on long through paths of a DAG thanks to prioritizing *inner segments* (chains of dummy nodes).
  - **Height compactness with variable card height:** the classic layered approach with a single `layerMaxH[r]` wastes extra height when one tall card (with external chips `extChip`) forces a parallel branch of short cards to move down; a continuous non-layered computation of $y$ (the idea of van der Ploeg 2014 and component-wise vertical compaction) compresses linear branches without loss of readability.

- **Question 3 (Brandes–Köpf vs Network Simplex vs simple barycentric centering on 10–60 nodes and pitfalls of BK 2001):**
  A detailed examination is given in `FACTS / Delivered` (§ 3). At the scale of 10–60 nodes the computation speed of all three approaches fits in milliseconds (`HYPOTHESIS`), so the choice is determined by the price of implementation, defects and stability:
  - Implementing the classic **Brandes–Köpf** (~100–150 lines by textbook expectations) by hand in `ticketLayout.ts` is **not worth it**: the original 2001/2002 paper contains two documented errors in `horizontal_compaction` / `place_block` (Erratum Brandes–Walter–Zink, 2020, `arXiv:2008.01252`), which on non-trivial graphs give block overlaps or broken gaps $\delta$. Counting the 2020 fixes, the matrix of `type-0` / `type-1` / `type-2` conflicts and adaptation to different widths of real cards (`~204 px`) and narrow `dummy` nodes (`12–24 px`, per Rüegg et al., 2015), a correct TS implementation grows to ~220–320 lines of fragile code.
  - **Network Simplex (Gansner et al. 1993)** for X coordinates requires building an auxiliary graph of size $O(V + E + 2D)$ nodes (~300+ lines of TS) and is excessive on 10–60 nodes; even in Phase 1 (layer assignment) iterative tightening of the free slack (slack tightening in ~20 lines) covers almost all the gain without a simplex solver.
  - **Conclusion:** at the base stage an improved barycentric centering with strengthened alignment of `dummy` corridors and tree anchoring is enough; if in real tasks of 30–60+ tickets a dense interweaving accumulates, one should not write one's own BK but switch the engine behind the `layoutTicketGraph` interface to `@dagrejs/dagre` (as already approved in `DOCS/board/requirements.md`).

- **Question 4 (Preserving the mental map on the auto-update every 5 s):**
  The examination of formalisms and techniques is given in `FACTS / Delivered` (§ 4). Since Gray Factory tickets have natural monotonic `Txxxx` numbering and overwhelmingly grow down/right (`100%` in the lab and `97.9%` in `cryptan-one` per `T0082`), stability on the 5-second poll is solved without the heavy *DynaDAG*:
  1. **A structural cache key** (do not recompute coordinates when only the status, age or outcome of a ticket changes);
  2. **Chronological `modelOrder` (`num`) + `primaryParent` priority** as a hard tie-breaking rule (in the spirit of ELK `modelOrder`);
  3. **Anchor stabilization by the previous snapshot (`prevOrder` / `semiInteractive`)**: existing nodes in a layer are initialized in the order of the previous frame, and new `Txxxx` tickets are inserted by their barycenter/number and with restrictions on rearranging old siblings (*Orthogonal Ordering* per Misue et al. 1995 is preserved);
  4. **Camera isolation (`Pan/Zoom`)** and a short CSS transition only when the topology changes.

- **Question 5 (Practical extract for `ticketLayout.ts` — 4 targeted improvements):**
  The prioritized shortlist is laid out in `FACTS / Delivered` (§ 5):
  1. **Structural cache + `prevOrder` anchor (`semiInteractive` Mental Map)** (~25–35 lines of TS, minimal risk) — removes jumps on the 5-s poll; needed almost immediately with active work of agents.
  2. **Tree-anchored order fixing + diagnostic contour of local interweaving** (~40–55 lines of TS, low risk) — keeps the upper downward tree untouched, localizes lower merges/cycles into a compact group and explicitly highlights them as a "time to step in" signal; needed when the first tasks with local tangling at the bottom appear.
  3. **Targeted straightening of `dummy` corridors (`inner segment lock`) + vertical compaction for different card height** (~20–35 lines of TS, low risk) — takes the main aesthetic plus of Brandes–Köpf and van der Ploeg without their complexity; needed with a visual "snake" of long edges or extra vertical voids.
  4. **Fallback `@dagrejs/dagre` adapter** (~30 lines of adapter, by the threshold of `30–60+` nodes and `30%+` non-tree edges) — instead of a home-written Brandes–Köpf or Network Simplex.

## INCONCLUSIVE

none

## FACTS

### Delivered

#### 1. Map of node positioning algorithms (with reference to near-trees)

##### 1.1. Compact trees with cards of different size

1. **Reingold & Tilford (1981)** — *Tidier Drawings of Trees* (*IEEE Trans. Software Engineering*):
   - **Complexity:** $O(n)$ for binary trees.
   - **Essence:** bottom-up (post-order) the left and right **contours** of each subtree are computed with thread pointers (`threads`) that allow jumping over "voids" between levels in $O(1)$; the right subtree is pressed against the left one to the minimum safe gap, and the parent is placed strictly in the center between the children; a second pass (pre-order) accumulates the shifts.
   - **Limitation for us:** only binary trees and a fixed step by levels/height.

2. **Walker (1990)** — *A Node-positioning Algorithm for General Trees* (*Software: Practice and Experience*, 20(7), pp. 685–705):
   - **Complexity:** conceived as linear, but in the original formulation works in **$O(n^2)$** in the worst case (shown in Buchheim et al. 2002).
   - **Essence:** generalizes Reingold–Tilford to trees of arbitrary degree (`k` children) with even distribution of "squeezed" middle subtrees (`apportion`). The quadratic behavior arises from recomputing the shifts of all intermediate siblings when deep contours meet.

3. **Buchheim, Jünger & Leipert (2002)** — *Improving Walker's Algorithm to Run in Linear Time* / *Drawing Rooted Trees in Linear Time* (*GD 2002*, LNCS 2528):
   - **Complexity:** strictly **$O(n)$**.
   - **Essence:** removes Walker's $O(n^2)$ bottleneck with deferred accumulation of shifts of intermediate siblings (`shift` / `change`) and pointers to ancestors with a set-union heuristic (Union-Find-like `ancestor` links).
   - **Applicability to the board:** this is the benchmark for a **strictly layered tree** with equal card height, but: (a) does not support merges (`2+` parents) and cycles; (b) with different card height requires aligning the whole depth to the maximum level height (`layerMaxH[depth]`).

4. **Atze van der Ploeg (2014)** — *Drawing Non-layered Tidy Trees in Linear Time* (*Software: Practice and Experience*):
   - **Complexity:** strictly **$O(n)$** (and it is shown that a naive adaptation of Walker's extensions to non-layered trees with variable sizes degrades to $O(n^2)$).
   - **Essence:** removes the requirement of discrete horizontal layers — each child is placed vertically right under its parent ($y_v = y_u + h_u + \text{gap}_y$), and cards may have **any width and height**. So that walking the contours by continuous `y` coordinates does not become quadratic, `firstWalk` maintains a special list of active lower coordinates and subtree indices **`IYL`** together with the contour threads (`tl`, `tr`) and extreme descendants (`el`, `er`), discarding subtrees already "closed" by height in amortized $O(1)$.
   - **Applicability to the board:** perfectly solves compact packing of **clean** branches with cards of different height (without stretching short cards because of a tall neighbor at the same level). However, for a DAG with merge diamonds and cycles it is not applicable by itself, and on wide trees it loses the single visual "horizon of generations" unless a minimum alignment by rank is imposed.

##### 1.2. Alignment in a layered DAG (Phase 3 Sugiyama)

The classic 4-phase framework of **Sugiyama, Tagawa & Toda (1981)** (*Methods for visual understanding of hierarchical system structures*, *IEEE TSMC*, 11(2), pp. 109–125) splits the layout into: (1) cycle reversal, (2) layer assignment + insertion of `dummy` nodes for long edges, (3) crossing minimization within layers and (4) **X coordinate assignment** (Phase 3 / Stage 4 in different numberings). Key Phase 3 algorithms:

1. **Sugiyama Quadratic Programming and Priority Layout Method (1981):**
   - **Essence and complexity:** an exact formulation of Phase 3 as a quadratic programming problem (a balance of a node's closeness to the mean of its neighbors and verticality of `dummy` chains; an expensive solution — on the order of $O(n^3)$ / depends on the solver) and a fast **Priority Layout** heuristic that makes passes up and down, giving `dummy` nodes a high alignment priority.
   - **Downside:** the Priority method tends to push nodes to the edges on collisions and keeps global width balance worse than modern schemes.

2. **Gansner, Koutsofios, North & Vo (1993)** — *A Technique for Drawing Directed Graphs* (*IEEE TSE*, the basis of `dot` from Graphviz):
   - **Essence:** uses **Network Simplex** twice:
     - in Phase 1 — to assign layers with minimal total weighted edge length (reduces the number of `dummy` nodes and the length of "wires");
     - in Phase 3 — builds an **auxiliary constraint graph** (for $V$ nodes, $E$ edges, $R$ layers and $D$ dummy nodes the auxiliary graph has size $V + E + 2D$ vertices and $V + 2E + 3D - R$ edges) encoding the minimum gaps between neighbors in a layer and the deviation `|x(v) - x(u)|`, after which the Network Simplex spanning tree problem is solved on it (with an increased weight on the inner segments of long edges).
   - **Complexity:** in the worst case it theoretically does not guarantee a polynomial bound for arbitrary simplex pivoting rules, but on layout graphs in practice works very fast (close to linear/weakly polynomial dynamics).
   - **Pros/cons:** gives benchmark global compactness and short edges, but is too complex for a home-written implementation (~300+ lines for Phase 3 + ~250+ for Phase 1) and on the slightest change of edge costs may rearrange the whole skeleton.

3. **Georg Sander (1995/1996)** — *A fast heuristic for hierarchical Manhattan layout* (*GD '95*, LNCS 1027) and *Layout of Compound Directed Graphs* (1996, the VCG tool):
   - **Essence and complexity:** introduces a physical **Pendulum heuristic** (nodes are treated as pendulums on threads to neighbors, iteratively shifted taking into account forces and gap constraints without QP/LP) and fast orthogonal ("Manhattan") routing with no more than 4 bends per edge in $O(n + ek)$, as well as a formalism of nested/cluster layered graphs (following Sugiyama & Misue 1991).
   - **Applicability:** a good alignment heuristic, but its simplified physical analogue (two-sided barycentric relaxation with symmetric spreading from the center) is already described in the `T0083` prototype in ~50 lines of code.

4. **Brandes & Köpf (2001/2002)** — *Fast and Simple Horizontal Coordinate Assignment* (*GD 2001*, LNCS 2265, pp. 31–44):
   - **Complexity:** strictly **$O(V + E)$** on the extended graph with dummy nodes (that is, $O(V + D + E_{\text{seg}})$).
   - **Essence:** long edges are divided into outer and inner ones (`inner segments` connecting two `dummy` nodes). Crossings are classified into `type-0` (two outer edges), `type-1` (an outer + an inner segment — always resolved in favor of the verticality of the inner segment) and `type-2` (two inner segments — not allowed and removed before Phase 3). Then **4 extreme passes** are built (`up-left`, `up-right`, `down-left`, `down-right`) with alignment of each node under its median neighbor and compaction of blocks; the final $x$ equals the average/median of the 4 layouts (aligned relative to the narrowest of them), which excludes skew to the right or left.
   - **Further development:** Eiglsperger, Siebenhaller & Kaufmann (2004/2005, *JGAA*) sped up the whole Sugiyama pipeline for sparse graphs with many long edges through sparse segments; Rüegg, Schulze, Carstens & von Hanxleden (2015, *GD 2015*) adapted BK to **variable node width and ports** (in ELK); Brandes, Walter & Zink (2020, `arXiv:2008.01252`) released an **official Erratum** fixing two hidden errors in the original paper (see § 3).

##### 1.3. Force and stress methods with constraints

1. **Kamada & Kawai (1989)** and **Fruchterman & Reingold (1991):**
   - **Kamada–Kawai:** minimizes the energy of pairwise springs to the graph-theoretic shortest path distances $d_{ij}$; APSP preprocessing $O(|V|^3)$ or $O(|V||E| + |V|^2\log|V|)$, one Newton–Raphson iteration on the node with the maximum gradient — $O(|V|^2)$; no strict guarantee of monotonic energy decrease.
   - **Fruchterman–Reingold:** attraction of adjacent + repulsion of all pairs with a cooling schedule (*cooling schedule*); $O(|V|^2 + |E|)$ per iteration ($O(|V| + |E|)$ with a grid). Does not take into account hierarchy and rectangle sizes without add-ons.

2. **Gansner, Koren & North (2004)** — *Graph Drawing by Stress Majorization* (*GD 2004*, LNCS 3383):
   - **Complexity:** APSP $O(|V||E| + |V|^2\log|V|)$ + $O(|V|^2)$ per dense iteration (sped up by sparse/pivot approximations).
   - **Essence:** minimizes stress $\sigma(X) = \sum_{i<j} w_{ij}(\|\mathbf{x}_i - \mathbf{x}_j\| - d_{ij})^2$ through **quadratic majorization** — reducing each step to solving a linear system with the graph Laplacian matrix. Unlike Kamada–Kawai guarantees **strictly monotonic convergence**.

3. **`DIG-CoLa` (Dwyer & Koren 2005, *InfoVis 2005*) and `IPSep-CoLa` (Dwyer, Koren & Marriott 2006, *IEEE TVCG*, the basis of `WebCola`):**
   - **Essence:** combine Stress Majorization with **hard linear separation constraints** (*separation constraints* of the form $y_v - y_u \ge g$ for flow direction, $|x_i - x_j| \ge (w_i + w_j)/2 + \text{gap}$ to forbid rectangle overlaps, and cluster boundaries). The problem at each step reduces to quadratic programming (QP), which is solved by an incremental **gradient projection** method (*IPSep*) in almost the same time as ordinary stress.
   - **Why they lose as the main algorithm on our graphs (including "interweavings of leaves"):**
     1. Stress tries to equalize *all* pairwise Euclidean distances with $d_{ij}$: on trees and near-trees this bends branches into a radial fan with slanted edges instead of clear vertical trunks;
     2. When a new ticket appears at the bottom, $d_{ij}$ and the active non-overlap constraints change — a cascading shift of the whole picture is possible (low preservation of *Mental Map*);
     3. On a dense interweaving of leaves stress piles nodes into a compact "cloud", mixing the directions of transitions, which is harder to read with rectangular cards 204 px wide than a locally ordered DAG with bypass arcs.

##### 1.4. Hybrid and Near-Tree approaches (tree at the top + local tangling at the bottom)

This very group answers the owner's accent best of all: keep a readable downward tree as the main skeleton, but not break on tangled lower fragments, and show them at once as a diagnostic signal.

1. **Spanning tree + controlled cross arcs (*TreePlus*, Lee et al. 2006; *TreeReductionStage* in yFiles):**
   - A spanning tree is extracted from the graph (by BFS/link weights), laid out by a strict tree algorithm (Buchheim / Reingold–Tilford), and non-tree edges are drawn on top as arcs or on click/hover.
   - **Plus:** the upper tree is 100% stable; any cross arc is immediately visible as an "anomaly" relative to the tree.
   - **Minus:** inside the most tangled lower subgraph the nodes remain placed without regard to cross links — siblings connected by a diamond or cycle may stand at opposite ends of a row, producing crossing arcs (`8` crossings in Scenario 3 of `T0083` against `3–4` for layered layouts).

2. **Decomposition by biconnected components (*Block-Cut Tree*, Tarjan 1972) and hybrid layout (*TopoLayout*, Archambault–Munzner–Auber 2007, *IEEE TVCG*; *HOLA*, Kieffer–Dwyer–Marriott–Wybrow 2016, *IEEE TVCG*):**
   - **Essence:** in linear time $O(V + E)$ (Tarjan 1972) any connected graph is split into **bridges** (single tree edges) and **biconnected components (blocks)** — maximal subgraphs without articulation points, that is, areas where merge diamonds and cycles arise. The graph of blocks and articulation points (*Block-Cut Tree*) **is always a strict tree**.
   - **How the hybrid works (*TopoLayout* / *HOLA*):** the global tree of blocks is laid out by a tree algorithm (in *TopoLayout* — area-aware Walker in $O(N)$ or bubble-tree in $O(N\log N)$; in *HOLA* — peripheral trees are moved outside as clean trees), and each non-trivial block inside its rectangular "pocket" is laid out by a local algorithm for dense subgraphs (local Sugiyama, orthogonal compaction or constrained stress) and substituted into the macro tree as a meta node of known size `w × h`.
   - **A critical correction for directed Gray Factory graphs:** in the *undirected* sense a long bypass edge from the upper part of the tree straight to a lower leaf (for example, `T0072 → T0078` in Task #1 or an uncut transitive link) closes a big cycle, and Tarjan's algorithm merges the whole trunk from root to leaf into **one giant block**, destroying the tree skeleton!

3. **Solution for our DAGs — "Tree-anchored layout + local cluster of tangling" (an adapted hybrid):**
   - Instead of blind undirected biconnectivity, first a **transitive reduction** is performed (by the `T0082` measurements it removes `46.9%–49.5%` of long edges), cycles (`fromNum > toNum`) are marked separately, and the remaining forward edges are divided by "tree-ness":
     - Each node gets **one canonical parent** (`primaryParent`: priority of `strong` over `weak`, then the nearest rank/number) — this forms a clean **spanning tree** and its **DFS branch order**.
     - **Short non-tree links** ($\Delta \text{rank} \le 2$) and **cycles** are grouped into a **local cluster of tangling** (connected components of nodes affected by cycles and/or local merges of `2+` parents within a window of 1–2 layers), whereas rare **long skip edges** ($\Delta \text{rank} \ge 3$) do not break the upper tree and go along a side arc.
     - The global order of branches is set by the spanning tree; inside a local cluster (usually closer to the leaves/bottom) rearranging neighboring nodes and barycentric pulling toward both parents is allowed, and the cluster itself is visually marked with a soft diagnostic frame backing (`⚠ Interweaving: N tickets · M merges/cycles`). This solves both of the owner's problems at once: the local tangle becomes neater *and* instantly signals a problem.

##### 1.5. Dynamic layout stability (*Mental Map*)

1. **Misue, Eades, Lai & Sugiyama (1995)** — *Layout Adjustment and the Mental Map* (*Journal of Visual Languages & Computing*, 6(2), pp. 183–210): formulates 3 mathematical invariants of preserving the mental map when a graph is updated:
   - *Orthogonal Ordering* (preserving the relative order "left/right" and "above/below" between old nodes);
   - *Proximity* (preserving the closeness of neighboring nodes);
   - *Topology* (preserving clusters and nesting).
2. **North (1995/1996)** — *Incremental Layout in DynaDAG* (*GD '95*) and **North & Woodhull (2001/2002)** — *Online Hierarchical Graph Drawing*: step by step update layers, order in layers and coordinates when a DAG is edited, limiting rearrangements and movement of old nodes to the local neighborhood of the inserted edge/node only.
3. **Branke (2001)** — *Dynamic Graph Drawing* (*LNCS 2025*, pp. 228–246): systematizes 4 strategies: anchor penalties (*anchoring*), smooth transition animation, offline supergraph (*supergraph layout*, when future steps are known) and *re-layout* with stability constraints.
4. **Görg, Birke, Pohl & Diehl (2004)** — *Dynamic Graph Drawing of Sequences of Orthogonal and Hierarchical Graphs* (*GD 2004*): the *Foresighted Layout* method with an explicit trade-off coefficient between static beauty (minimum crossings) and inter-frame stability for hierarchical graphs.
5. **ELK Layered (`modelOrder` & `semiInteractive`):** uses the original order of elements in the data model (`modelOrder`) as deterministic tie-breaking in all Sugiyama phases (cycle breaking, crossing minimization) and a `semiInteractive` mode in which the order of nodes within a layer is fixed/initialized by their previous $x$ coordinates.

---

#### 2. Summary comparison table of algorithms (for `GrayFactory.Board` graphs and cards)

*Note:* the estimates for `ticketLayout.ts` are given for a stack of cards of width `~204–220 px` and variable height (`~68–135 px`) on tasks of `5–60` tickets.

| Algorithm (Authors, year) | Time complexity | Complexity in TS (lines and risks) | Straightness of branches and no rightward drift | Compactness and different card height | Clean tree | Merge diamonds (`2+` par.) | Interweaving of leaves + cycles | *Mental Map* support |
|---|---|---|---|---|---|---|---|---|
| **Reingold–Tilford / Buchheim** (1981 / 1990 / 2002) | $O(n)$ | ~90–130 lines (low risk on a clean tree) | **Excellent**: symmetry by contours, zero drift | Width is compact; by `Y` bound to `layerMaxH[depth]` | **10/10** | **5/10** (needs skeleton + outer arcs) | **3/10** (long arcs cut branches) | **High** with leaves growing to the right by `num` |
| **van der Ploeg** (2014, *Non-layered Tidy Trees*) | $O(n)$ | ~140–190 lines (medium risk: `IYL` + `tl/tr` threads) | **Excellent** on trees; no rightward drift | **The benchmark** for different `w×h` without extra gaps | **10/10** | **4/10** (not a DAG; no layer alignment for merges) | **2/10** | **High** (subtrees change locally) |
| **Barycenter + symmetric relaxation** (the `T0083` prototype) | $O(k \cdot (V+D)^2)$ for counting crossings (< 1 ms on 60 nodes, `HYPOTHESIS`) | ~70–110 lines (low risk) | **Good** (no drift thanks to `packSymmetric`), but `dummy` paths bend slightly | Medium; loses height on `layerMaxH[r]`; with fan packing — excellent | **8.5/10** | **8.5/10** | **7.5/10** | **Medium** without an anchor; **High** with `prevOrder` |
| **Brandes–Köpf** (2001/2002 + Erratum 2020 + Rüegg 2015) | $O(V + D + E_{\text{seg}})$ | ~220–320 lines by hand (high risk of `shift` bugs); **0** as part of `@dagrejs/dagre` | **The benchmark** of verticality of `inner segments` and the median of 4 passes | Good by `X`; by `Y` layered (`layerMaxH[r]`); needs fixes for different widths | **7.5/10** (sometimes shifts the root off the center of the subtree) | **9/10** | **8.5/10** | **Medium** (4 passes are sensitive to a median change) |
| **Gansner Network Simplex** (1993, `dot` Phase 1 + 3) | Exp. in theory, fast in practice (aux. graph $O(V+E+D)$) | ~300–450+ lines by hand (high risk) | **The benchmark** of minimizing total length and straight lines | Very compact; good with node sizes | **8/10** | **9.5/10** | **8.5/10** | **Low** (a change of the skeleton basis may shift a branch) |
| **Sander Pendulum / Manhattan** (1995/1996) | $O(n + ek)$ (routing), iterative pendulum | ~140–220 lines (medium risk, bend channels) | **Good** (balance without skew) | Moderate (channels for Manhattan bends add height) | **8/10** | **8.5/10** | **8.5/10** | **Medium** (with initialization from `prevX`) |
| **Stress Majorization / `DIG-CoLa` / `IPSep-CoLa`** (2004–2006) | APSP $O(V E + V^2\log V)$ + $O(V^2)$/iter. + QP projection | ~250–450 lines (high risk of QP convergence) | **Bad for a tree**: slanted edges, no strict branch axis | Dense "cloud" packing, uneven diagonals | **4/10** | **6.5/10** | **7/10** (visually like a web, not a process) | **Low** (without anchor springs local minima jump) |
| **Near-Tree Hybrid** (*Tree-Anchor + Local Tangle Cluster*, an adaptation of *TopoLayout/HOLA*) | $O(V + E + k_{\text{cluster}}^2)$ | ~120–160 lines together with the skeleton (low/medium risk) | **Excellent** on the upper tree; no drift | Compact; clearly separates a clean tree from a tangle of merges | **9.5/10** | **9/10** | **8.5/10** + **an explicit alarm signal** | **Very high** (lower edits do not move the upper tree) |

---

#### 3. Brandes–Köpf versus Network Simplex versus simple barycentric centering (on 10–60 nodes)

##### 3.1. What the real difference is on graphs of 10–60 tickets

On 10–60 cards the computation time of all three methods on the client in TypeScript is negligible (< 1–3 ms, `HYPOTHESIS`, not profiled on real `board/` data). The whole difference shows up in **geometry and the price of code**:

1. **Simple layer-by-layer barycentric centering + `packSymmetric` (the base of the `T0083` prototype):**
   - *How it behaves:* in `DOCS/board/layout-compare/index.html` (lines 1335–1388) `relaxLayer` makes 8 two-sided passes (`0.2 * old + 0.8 * target`), and `packSymmetric` pushes collisions apart *from the middle of the layer outward* (fixing the classic bug of shifting only to the right).
   - *Where it falls short:*
     - If a long edge goes through 3–5 layers (a `dummy` segment), ordinary averaging of coordinates is shifted by neighbors and may slightly bend the span into a "snake" instead of an even vertical;
     - If one branch of the tree is wider than another, 8 passes of local relaxation without a hard binding to the subtree centroid may shift the root not perfectly symmetrically (although for `10–25` tickets the difference is barely noticeable).
2. **Brandes–Köpf (2001/2002):**
   - *Where it wins:* on multi-layer graphs with `3+` long through arcs (typical for interweavings of 30–60 nodes) BK guarantees that each inner segment between `dummy` nodes will be **strictly vertical**, and each long edge has no more than 2 bends (at entry and exit), and 4 extreme passes remove the slant both ways.
   - *Where it unexpectedly loses on near-trees:* the median of four extreme compactions strives to squeeze the graph as much as possible in width ("dense block packing"), because of which the parent of a small subtree on a clean tree is sometimes pressed to the left or right edge of a wide neighbor instead of a nice tree centering; besides, BK optimizes **only Phase 3** — it does not fix a bad node order in a layer (Phase 2) and does not prevent stretching of branches vertically because of one skip arc (Phase 1).
3. **Network Simplex (Gansner et al. 1993):**
   - *Split by phases:* the main strength of `dot` is in **Phase 1 (layer ranking)**, where the simplex minimizes total edge length and places "hanging" leaves closer to their immediate children/parents. However, on a DAG of up to 60 nodes a simple `longest-path` with backward tightening of the free slack (`slack tightening` in `classifyEdgesAndRanks`, lines 997–1003 of `layout-compare/index.html`, extended to iterative alignment until convergence with ~15 lines) gives almost the same result without implementing the simplex algorithm.
   - *In Phase 3:* building an auxiliary graph with $V + E + 2D$ vertices and a simplex update of the spanning tree (~300+ lines of TS) on 10–60 tickets gives no visual advantage over BK (`@dagrejs/dagre`), but radically complicates debugging and spoils the *Mental Map* on skeleton jumps.

##### 3.2. Specific pitfalls of the original Brandes–Köpf 2001 (why "100–150 lines from scratch" is a trap)

If one still writes Brandes–Köpf oneself by the 2001/2002 paper, the developer almost inevitably runs into 4 documented problems:

1. **Error #1 in `horizontal_compaction` / `place_block` (Erratum Brandes–Walter–Zink, 2020, `arXiv:2008.01252`):** a discrepancy between the authors' original implementation and the simplified pseudocode in the paper leads to an incorrect traversal/shift of non-root vertices of a block (`root`) if the order of processing classes does not guarantee that the root has already been shifted; many independent implementations ran into this (Fischer 2004, Carstens 2012).
2. **Error #2 (a previously undocumented structural problem of `shift` accumulation — "Problem A" in Erratum 2020):** in the original pseudocode, when computing `shift[sink[v]]` between neighboring blocks it was implicitly assumed that the current class `sink` is itself not shifted any further afterwards. In a number of configurations of dependent classes this assumption is violated, shifts are not propagated transitively, and the algorithm violates the minimum gap $\delta$ (up to **card overlap**). The fix in Erratum 2020 requires separate logic of offsets/DAG pass over classes while keeping $O(V + E)$.
3. **Narrow `dummy` nodes and cards of different width/height (Rüegg, Schulze, Carstens & von Hanxleden, 2015, *GD 2015*):** the base BK 2001 works assuming equal width/point nodes and a constant step `delta`. In `GrayFactory.Board` cards are ~204–220 px wide, and `dummy` corridors ~12–24 px (plus collapsed `+N DONE` capsules ~196 px wide and 3-column fan blocks are possible). Without tracking the width of each block (`blockWidth`, *inner shifts* from Rüegg et al. 2015) BK either leaves huge holes in place of `dummy` or runs a wide card into a neighboring block.
4. **`type-1` conflicts and routing artifacts in ready ports:** marking of `type-1` conflicts (when an outer edge crosses an inner `dummy` segment) is sensitive to layer indexing and edge cases with extreme nodes; even in the mature library `@dagrejs/dagre` (`lib/position/bk.js`) visual artifacts of *overshoot* at edge bends and incorrect expansion of cluster (subgraph) frames were historically recorded.

**Conclusion on question 3:** implementing a full Brandes–Köpf by hand inside `ticketLayout.ts` is not reasonable — it is 220–320 lines of a complex algorithm with a high risk of edge overlaps. For 5–30 tickets it is better to improve the simple relaxation with a 15-line fixing of vertical `dummy` corridors (`inner segment lock`), and when complex graphs of 30–60+ nodes appear, enable the ready `@dagrejs/dagre` (as planned in `T0083` and `DOCS/board/requirements.md`).

---

#### 4. Preserving the "mental map" on the 5-second auto-update

By the `T0082` measurements, the live task statement graph is strictly monotonic in the lab (`177/177` edges `dst < src`) and `97.9%` monotonic in `cryptan-one` (`1251/1278` edges; `27` forward links — paired batches with an interval of 0–30 minutes). This means that in real work new `Txxxx` board cards almost always **grow at the bottom or right of the graph's tail**, and already existing edges are rarely rebuilt. From the works on *Incremental Hierarchical Graph Drawing* (Misue et al. 1995; North 1996 / North–Woodhull 2001 *DynaDAG*; Branke 2001; Görg et al. 2004; ELK `modelOrder` / `semiInteractive`) 4 techniques work for `ticketLayout.ts` without overcomplication:

1. **Separation of topology and metadata (structural cache):**
   - The layout hash/key is built only from `(sorted nodeIds, rounded node heights, forward/back edges, user-collapsed branch keys)`.
   - A change of status (`NEW → IN_PROGRESS → DONE`), border age, update time or `outcome` **does not trigger coordinate recalculation at all** — on 90%+ of ordinary 5-second polls the screen stays absolutely motionless.
2. **Deterministic model order by `TicketId` (`modelOrder` from ELK):**
   - With equal barycenter (`|bary(a) - bary(b)| < ε`) and on the initial sorting of the children of the spanning tree, the numeric `num` of the ticket always serves as the tie-breaker (`T0081 < T0082`). This excludes random branch swaps when the order of traversing the array from the JSON snapshot changes.
3. **Anchor stabilization of the order in a layer (`semiInteractive` / `prevOrder`):**
   - Instead of blindly recomputing the initial order of layers from scratch by BFS (as in `computeSugiyamaGrid` of the `T0083` prototype), a position map of the previous snapshot `prevLayout: Map<ticketId, { rank, orderIdx, x }>` is kept.
   - For nodes that already existed, the initial order within a layer is taken from `prevX` / `prevOrderIdx`; a new ticket is inserted into the layer at the position of the barycenter of its parents (or to the right of existing siblings by `num`).
   - The `adjacent transpose` and `barycenter` passes are applied **in a limited way**: (a) swapping two *old* nodes is allowed only if it reduces the number of crossings by at least `Δ >= 2` (or is forbidden outside the local cluster where the new node landed — preserving *Orthogonal Ordering* from Misue et al. 1995); (b) during `X` relaxation old nodes get an anchor pull toward `prevX` (for example, blending with the past center `prevX` or fixing the relative order, as in ELK `semiInteractive`).
4. **Preserving the viewport camera and a soft transition:**
   - On the 5-second auto-update the user's `pan/zoom` must not be reset (calling `fitToView()` only on first opening of the task or by the "Fit" button). On an actual change of coordinates — a short CSS `transition: transform 200ms ease-out` (disabled while the canvas is being dragged with the mouse).

---

#### 5. Practical shortlist for `ticketLayout.ts` (in the order of "effect / TS lines")

Since the `board/src/` code is closed for reading for the duration of `T0085`, the shortlist is bound to the base architecture of the layered layout approved in `T0083` and `DOCS/board/requirements.md` (item 6: ~160–200 lines of TS, 0 npm packages, fan packing of 5+ children into 3 columns, the `layoutTicketGraph` interface, manual branch collapsing). The estimates of edit volume are marked `HYPOTHESIS`.

##### Priority 1. Structural cache + `prevOrder` anchor for the 5-s auto-update (`Mental Map`)
- **Volume (`HYPOTHESIS`):** ~25–35 lines of TS. **Risk:** minimal.
- **Mechanics:** cache the result of `layoutTicketGraph` by a topological key (with card height rounded to ~4 px); pass an optional `prevPositions` from the previous render so that cards existing in a layer keep `Orthogonal Ordering`, and new ones are inserted toward their parents without flipping neighboring branches.
- **When it is really needed:** **almost right away** (on any live run of the board during active ticket issue, when the 5-second poll is on constantly).

##### Priority 2. Tree-anchored layout + diagnostic zone of local interweaving (`Near-Tree Hybrid`)
- **Volume (`HYPOTHESIS`):** ~40–55 lines of TS (+ ~15 lines of rendering the zone frame in `TicketGraphView`). **Risk:** low.
- **Mechanics (specifically for the scenario "clean tree at the top, tangling at the bottom"):**
  1. For each node a `primaryParent` is chosen (`strong > weak`, nearest rank/number) and a clean **DFS order of the spanning tree** is computed.
  2. At the crossing minimization step the edges of the spanning tree are given a high weight (`w_tree = 3..4`, `w_cross = 1`), and nodes *outside* local interweaving clusters are not allowed to jump over other subtrees — the upper part of the tree stays a symmetric downward skeleton.
  3. **Detector of local interweaving:** on the reduced graph all participants of cycles (`backEdges`) and nodes with `2+` direct parents are marked if the spread of their links fits in a local window ($\Delta \text{rank} \le 2$, so that a single long skip arc from above does not "infect" the whole graph). Connected components of such nodes (together with their immediate parents 1 step up) form **interweaving clusters** (bounding box with a padding of `14 px`).
  4. Inside an interweaving cluster full local barycenter + `adjacent transpose` is allowed (so that the local tangle at the bottom is as legible as possible), and around the bounding box a calm dashed warning backing is drawn (`⚠ Local interweaving · N tickets`) — a native visual trigger for the owner.
- **When it is really needed:** as soon as tasks of 15–40+ tickets appear with merge diamonds and batch cycles closer to the finish (an analogue of Scenario 3 from `T0083` or fix chains of `cryptan-one`), and pure Sugiyama starts "jerking" the upper branches or masking the tangled zone.

##### Priority 3. Fixing verticality of `dummy` corridors + per-branch Y compaction (ideas of BK and van der Ploeg in mini format)
- **Volume (`HYPOTHESIS`):** ~20–35 lines of TS. **Risk:** low.
- **Mechanics:**
  1. Before the ordinary X relaxation compute the ideal X for chains of `dummy` nodes (averaging the `x` of the upper and lower real end of the chain and giving these nodes an increased retention coefficient, so that long edges do not go in a diagonal wave — a light surrogate of `inner segment alignment` without the 4-pass BK).
  2. For clean tree subtrees (or on clean vertical chains without crossing horizontal segments inside the gap) compute `y[v] = max(y[u] + h[u] + vGap)` individually by parents + a safe gap with neighbors in the adjacent `x` range, instead of a hard `layerMaxH[r]`. This removes vertical "holes" in a long chain of short cards if parallel to it at the same rank there happens to be one tall card with `extChip`.
- **When it is really needed:** when noticeable visual bends of long arcs or excessive graph height appear on tasks with very different card heights.

##### Priority 4 (Fallback). Single-file connection of `@dagrejs/dagre`
- **Volume (`HYPOTHESIS`):** ~25–35 lines of adapter behind the `layoutTicketGraph` interface (+1 MIT dependency ~17–18 KB gzip, per `T0083`). **Risk:** low if the adapter is kept, but requires rebuilding/installing the package.
- **When it is really needed:** strictly by the threshold from `T0083` — only if live tasks get dense graphs of **30–60+ tickets with `30%+` cross merges and long spans over 3–6 layers**, where the own heuristic gives extra crossings.

##### What is definitely excessive (do not carry into `ticketLayout.ts`)
- Manual implementation of a full **Brandes–Köpf** (220–320 lines counting Erratum 2020 and variable node sizes — if needed, it is cheaper to take `dagre`).
- Manual **Network Simplex** (Gansner et al. 1993) in Phase 1 or Phase 3 (~300–450+ lines for a micro gain on < 60 nodes).
- **Stress Majorization / `IPSep-CoLa` / QP solvers** (break tree verticality, heavy in code, keep the *Mental Map* poorly).
- The full **van der Ploeg (2014)** algorithm with `IYL` structures (~140–190 lines, works only on clean trees and does not solve merges/cycles).
- Full-fledged **orthogonal ports and channel buses of the `elkjs` / Sander Manhattan level** from scratch (on 5–30 tickets smooth Bezier curves and a right bypass channel for cycles are enough).

---

### ChecksRun

- **Check of the product and rules repositories (independent of the parallel ticket `T0085`):**
  - `git -C "gray-factory-mcp" status --short` → `exit=0`; only the working changes of the parallel ticket `T0085` in `board/src/*`, `src/GrayFactory.Board/*` and `tests/GrayFactory.Board.Tests/*` are shown (no own edits of `ANALYST`).
  - `git -C "D:\.DEV\gray-factory-2\gray-factory" status --short` → empty (`exit=0`).
- **Check of compliance with the bans (`state.db` and `board/src/`):**
  - Neither `state.db` nor any file from `board/src/` or `src/GrayFactory.Board/` was opened or changed.
- **Check of the `T0083` prototype in `DOCS/board/`:**
  - `DOCS/board/requirements.md` (lines 1–99) and fragments of `DOCS/board/layout-compare/index.html` (lines 500–800, 940–1010, 1000–1799) were read for exact comparison with the owner's already accepted decisions and the prototype heuristic.
- **Cross-check of primary sources through web search (`search_web`):**
  - Authors, years, venues and key details were checked for: Reingold & Tilford (1981), Walker (1990), Buchheim–Jünger–Leipert (2002), van der Ploeg (2014), Sugiyama–Tagawa–Toda (1981), Gansner–Koutsofios–North–Vo (1993), Sander (1995/1996), Brandes & Köpf (2001/2002), Erratum Brandes–Walter–Zink (2020, `arXiv:2008.01252`), Rüegg–Schulze–Carstens–von Hanxleden (2015), Eiglsperger–Siebenhaller–Kaufmann (2004/2005), Kamada–Kawai (1989), Fruchterman–Reingold (1991), Gansner–Koren–North (2004), `DIG-CoLa` (2005), `IPSep-CoLa` (2006), Tarjan (1972), *TreePlus* (2006), *TopoLayout* (2007), *HOLA* (2016), Misue et al. (1995), North (1995/1996) / North–Woodhull (2001/2002) *DynaDAG*, Branke (2001), Görg et al. (2004) *Foresighted Layout*, ELK `modelOrder` / `semiInteractive`.
- **Check of the saved report file (a Python script on UTF-8 and structure):**
  - The encoding was checked (`BOM: False`), `SelfRef: False`, all headings of the `ANALYST` template are present (`Missing headings: []`, `exit=0`).

### EvidenceAndArtifacts

- Internal project materials (within the `ReadAllowlist`):
  - `MAIL/ANALYST/OUT/T0082_20261215-0034_ANALYST_board-task-links_report.md` — measurements of the real graphs of the lab and `cryptan-one` (`46.9%–49.5%` transitive arcs, `19.5%–26.4%` nodes with `2+` parents after reduction, monotonicity of `Txxxx`).
  - `MAIL/ANALYST/OUT/T0083_20261215-0052_ANALYST_board-layout-algorithms_report.md` — the accepted base architecture of `ticketLayout.ts` and measurements of 4 algorithms on 3 scenarios.
  - `DOCS/board/requirements.md` (lines 90–99) — the owner's approved decisions of 15.12 on the tree view, color icons, fan packing and the `layoutTicketGraph` interface.
  - `DOCS/board/layout-compare/index.html` (lines 962–1799) — the original JS implementation of the base layout of the `T0083` prototype (`classifyEdgesAndRanks`, `layoutStrictTree`, `computeSugiyamaGrid`, `layoutSugiyama`, `layoutOrthogonalELK`, `layoutCustomFolded`).
- External academic sources (confirmed by search):
  - Reingold & Tilford (1981), *IEEE TSE*; Walker (1990), *SP&E* 20(7); Buchheim, Jünger & Leipert (2002), *GD 2002 / LNCS 2528*; van der Ploeg (2014), *SP&E*.
  - Sugiyama, Tagawa & Toda (1981), *IEEE TSMC* SMC-11(2); Gansner, Koutsofios, North & Vo (1993), *IEEE TSE*; Sander (1995/1996), *GD '95 / LNCS 1027*; Brandes & Köpf (2001/2002), *GD 2001 / LNCS 2265*; Brandes, Walter & Zink (2020), *Erratum*, `arXiv:2008.01252`; Rüegg, Schulze, Carstens & von Hanxleden (2015), *GD 2015*; Eiglsperger, Siebenhaller & Kaufmann (2005), *JGAA* 9(3).
  - Kamada & Kawai (1989); Fruchterman & Reingold (1991); Gansner, Koren & North (2004), *GD 2004 / LNCS 3383*; Dwyer & Koren (2005), *InfoVis 2005* (`DIG-CoLa`); Dwyer, Koren & Marriott (2006), *IEEE TVCG* (`IPSep-CoLa`).
  - Tarjan (1972), *SIAM J. Comput.* 1(2); Lee et al. (2006) (*TreePlus*); Archambault, Munzner & Auber (2007), *IEEE TVCG* (*TopoLayout*); Kieffer, Dwyer, Marriott & Wybrow (2016), *IEEE TVCG* (*HOLA*).
  - Misue, Eades, Lai & Sugiyama (1995), *JVLC*; North (1995/1996) & North–Woodhull (2001/2002), *DynaDAG*; Branke (2001), *LNCS 2025*; Görg, Birke, Pohl & Diehl (2004), *GD 2004*; Eclipse Layout Kernel documentation (`ELK Layered` `modelOrder` / `semiInteractive`).

## JUDGMENT

### LimitsOfAnalysis

- **No access to the live `T0085` code in `board/src/` (`UNCHECKED`):** according to the explicit ban of the ticket, `board/src/` was not read, so it is unknown which techniques from the prototype `DOCS/board/layout-compare/index.html` have already been carried into `ticketLayout.ts` (for example, whether there is already a structural cache there or only the base `computeSugiyamaGrid`). All TS line estimates for the 4 improvements in the shortlist are of a `HYPOTHESIS` nature.
- **Unverified metrics in the browser runtime (`HYPOTHESIS` / `UNCHECKED`):** running time (< 1–3 ms on 10–60 nodes), the real height saving from per-branch Y compaction and the visual quality of the cluster detector on new tasks of `40–60+` tickets were estimated analytically without running benchmarks and without building a new HTML test instance (outside the ticket's scope).
- **Accounting of real card sizes:** the conclusions about variable height rely on the parameters of the `T0083` prototype (`CARD_W = 204 px`, variable `h` from the presence of a description/chips); if `T0085` fixed the card height differently, the relevance of Priority 3 will change.

### IssuesAndRisks

- **Risk of the whole tree "sticking together" with a naive decomposition into biconnected components:** if in a future task even one unreduced long edge from an early ticket straight to the final review/test appears, the blind undirected Tarjan algorithm will merge the whole trunk into one big block, depriving the user of a clean tree. *Mitigation:* use a windowed cluster threshold ($\Delta \text{rank} \le 2$) and keep rare long skip edges as overlay arcs on top of the tree skeleton.
- **Risk of overcomplicating `ticketLayout.ts` before real need:** an own implementation of Brandes–Köpf or Network Simplex will add 250–400 lines of non-trivial code with edge case bugs, although for tasks of 5–30 tickets a simpler relaxation and anchored order are enough. *Mitigation:* rely on the shortlist only by actual visual defects after accepting `T0085`.
- **Risk of coordinate jumps on the auto-update every 5 s:** even with an ideal static algorithm, adding a new ticket without a cache and a `prevOrder` anchor can rearrange branches from left to right, throwing off the owner's eye. *Mitigation:* Priority 1 in the shortlist.

### FollowUp

- **`LEAD` and the owner (after finishing and accepting `T0085`):**
  1. Check the live layout of `ticketLayout.ts` from `T0085` on Task #1, Task #4 and on one stress scenario with interweaving of leaves and 5-second auto-update.
  2. Based on the observations decide which of the shortlist improvements to put into a separate ticket for `CODER`:
     - if card jumps/flicker are noticeable on the 5-s poll or when new tickets are added → set up **Priority 1** (*Mental Map*: structural cache + `prevOrder` anchor);
     - if on tasks with diamonds/cycles at the bottom the clean tree at the top gets blurred or the tangle of merges visually blends with the norm → set up **Priority 2** (*Tree-anchored fixing + diagnostic contour of local interweaving*);
     - if long edges wriggle noticeably or cards of different height create empty spans → add **Priority 3**;
     - if real tasks reach `30–60+` tickets with a high density of cross links → switch the engine behind `layoutTicketGraph` to `@dagrejs/dagre` (**Priority 4**).
