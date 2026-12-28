# T0133 — Ticket forest and task header

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0133_20261216-1800_CODER_ticket-forest.md`

## Summary

- The graph starts with root tickets on one top level, without the task node, its indent and edges.
- The header shows the state, age, client indicator with a tooltip, the trail and counters. The merges and cycles buttons highlight links and, when needed, switch Kanban to the tree.
- A new test reproduced the old root layout; after the fix 39 tests, typecheck, the Vite build and `git diff --check` passed.
- The browser check was left to the owner by his decision. An interactive example was prepared in Storybook.

## FAILED

- Before the fix, the check with six roots failed on matching vertical coordinates. The old algorithm laid the roots out in two rows. After removing the virtual fan the check passed. [Log before the fix](../../../RUNLOGS/T0133_20261216-1800_CODER_ticket-forest_red.log)

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- `TaskDetail` uses one layout result for the counters and the tree. On switching tasks, highlighting and collapsed branches are reset; on a poll with the same structure, coordinates and the manual view setting are kept. The transitive links toggle keeps its value on switching tasks.
- `TicketTreeView` draws edges between tickets. Highlighting merges marks direct parents, cycles — cyclic links. The fan of child tickets of a real parent can still take several rows.
- For an empty task a message is shown without a canvas. In normal viewing the graph is centered at the top, in Full screen it is automatically fitted into the window, manual Fit and zoom are available.

## FACTS

### Delivered

- Changes to the React board in the working copy. The area of changes is limited to `board/src/`.
- Storybook `Board → TicketTreeView → Forest And Task Switch`. Run from `gray-factory-mcp/board` with the command `npm run storybook`. In `Forest task` check three roots, the merges and cycles buttons, collapsing the `T0057` branch, transitive links, Fit, Kanban and Full screen. Then choose `Single-ticket task` and `Empty task`, return to `Forest task` and check that highlighting and collapsing are reset.

### Files

- Changed [TaskDetail.tsx](../../../../gray-factory-mcp/board/src/components/TaskDetail.tsx), [TicketTreeView.tsx](../../../../gray-factory-mcp/board/src/components/TicketTreeView.tsx) and [styles.css](../../../../gray-factory-mcp/board/src/styles.css).
- Changed [ticketLayout.ts](../../../../gray-factory-mcp/board/src/layout/ticketLayout.ts), [treeViewportMath.ts](../../../../gray-factory-mcp/board/src/components/treeViewportMath.ts) and their tests.
- Updated [TicketTreeView.stories.tsx](../../../../gray-factory-mcp/board/src/components/TicketTreeView.stories.tsx) and [ClientIndicators.stories.tsx](../../../../gray-factory-mcp/board/src/components/ClientIndicators.stories.tsx).

### ChecksRun

- `node --test "src/**/*.test.ts"` — 39 of 39, including an empty task, one and several root branches, collapsing, merges, cycles, transitive links and zooming. [Log](../../../RUNLOGS/T0133_20261216-1800_CODER_ticket-forest_tests.log)
- Local `tsc --noEmit` and `vite build --outDir …/runtime/BUILD/T0133/vite` — exit code 0. [Typecheck](../../../RUNLOGS/T0133_20261216-1800_CODER_ticket-forest_typecheck.log) · [Build](../../../RUNLOGS/T0133_20261216-1800_CODER_ticket-forest_vite.log)
- `git diff --check` — exit code 0, Git warned only about LF/CRLF normalization. [Log](../../../RUNLOGS/T0133_20261216-1800_CODER_ticket-forest_diff.log)

## JUDGMENT

### IssuesAndRisks

- **UNCHECKED** — the visual result in a narrow and in a full-screen window, tooltips, clicks, task switching and keeping the view on browser auto-refresh. The stories passed typecheck.

### FollowUp

- The owner will check the interface in the browser on the prepared example.
