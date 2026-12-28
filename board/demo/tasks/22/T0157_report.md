# `T0157` — Color of the ordinary link in the tree legend

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0157_20261222-2242_CODER_legend-tree-line-color.md`

## Summary

The "Tree branch" line in the legend became gray and takes its color from `--edge-tree`.
`typecheck`, `test` (46 of 46) and `build` finished with code 0.
In the browser the color of the legend line and the ordinary tree line is `rgb(75, 97, 105)`.
One file, one line changed; there is no commit or publication.
Noticed outside the ticket: the colors of the tree arrows are set by numbers, not variables.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- In `gray-factory-mcp/board/src/components/TicketTreeView.tsx` the arrow markers (`gf-arr-*`) and the other three legend lines set colors by hexadecimal values repeating the `--edge-*` variables from `styles.css`. Now the values match; if a variable changes they will diverge. They can be moved to variables by a separate ticket.

## IMPLEMENTED

- `TicketTreeView.tsx:269`: `stroke="#4fc9c0"` replaced with `stroke="var(--edge-tree)"`. Confirmed by the computed color in headless Edge and a screenshot.

## FACTS

### Delivered

- The color fix in the legend; a screenshot of the legend together with the tree: legend-and-tree.png (legend-and-tree.png).

### Files

- `gray-factory-mcp/board/src/components/TicketTreeView.tsx` — one line changed.
- `gray-factory-mcp/src/GrayFactory.Board/wwwroot/` — rebuilt, not included in Git.
- `BUILD/T0157/` — `shots.mjs`, `legend-and-tree.png`, logs `typecheck.log`, `test.log`, `build.log`, `storybook-build.log`, the `storybook/` build, the profile `edge-profile/`.

### ChecksRun

- `npm run typecheck`, `npm test`, `npm run build` in `board/`, at the same time → code 0 for all; tests 46 pass, 0 fail.
- `npm run build-storybook -- -o BUILD/T0157/storybook` → code 0.
- `node BUILD/T0157/shots.mjs` (story `board-tickettreeview--merges-and-cycle`, window 1024×768, ports 6157 and 9357) → legend "Tree branch" `rgb(75, 97, 105)`, all unhighlighted `.edge-path.tree` — `rgb(75, 97, 105)`. The other legend rows: `rgb(245, 158, 11)`, `rgb(141, 162, 214)`, `rgb(251, 113, 133)`.
- `git -C gray-factory-mcp diff --stat` → 1 file, 1 insertion, 1 deletion. Git warns about a future replacement of LF with CRLF.
- After the run ports 6157 and 9357 are not listening; 5180 is listened on by the previous PID 26756 (launched from `gray-factory-core/board-0004`).

## JUDGMENT

### IssuesAndRisks

- On board 5180 the fix will appear only after publication: it runs from a separate folder.

### FollowUp

- `LEAD`: accept the result; commit and publication — by the owner's decision.
