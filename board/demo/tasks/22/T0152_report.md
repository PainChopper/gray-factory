# `T0152` — Report section icons, forward links and board view fixes

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0152_20261222-2143_CODER_board-report-badges-and-fixes.md`

## Summary

Items 1–4 and 6–8 are implemented. The Release build is without warnings, .NET and page tests passed.
On cryptan-one: the `BLOCKED` icon on 45 tickets, `OUT_OF_SCOPE` on 125 (both on 9); 28 forward links out of 1395, 0 mutual dependencies.
The board with the fixes runs on `127.0.0.1:5190`, PID 29692. The board on 5180 (PID 50604) is not touched.
Limitation: icons in open tickets by role were not checked on live data, because there are no open tickets in cryptan-one now.
Limitation: the red mutual dependency is checked only by tests, there are no such links in cryptan-one.
A noticeable view change: in the task kanban at 1024 pixels the role badge of any role wraps to the second line of the card.
A noticeable view change: on a tree card with three rows of chips (`T0558`) the outcome text is hidden entirely.
Outside the task: for `T0002` the board takes the `replay-B` file as the report, not the report with a date.

## FAILED

- I ran `npm run build-storybook` to check the stories: the build passed but created `board/storybook-static/`, which is not in `WriteAllowlist`. I deleted the folder, it was ignored by Git. After that only the arc layout changed, the Storybook build was not rerun.
- The first run of the screenshot script in headless Edge hung at the report window step and was stopped together with my Edge processes. Repeated runs passed completely. The cause is not established.

## BLOCKED

none

## OUT_OF_SCOPE

- `TicketDocumentReader` picks the last by name `T####_*_<ROLE>_*_report.md`. For `T0002` in `MAIL/REVIEWER/OUT/` lie `T0002_replay-A_…` and `T0002_replay-B_…`, by name they come after `T0002_20261128-0329_…`. So the report window shows `replay-B`, and the `OUT_OF_SCOPE` icon is not there, although in the dated report the section is filled. The rule from the assignment is kept. If needed, pick only names with a date after the number.
- The arc lanes stand to the right of all the cards of the canvas. In `#13` the canvas is wide, and the label is visible only after scrolling right from the card. If needed, the arc can be run closer to its cards, that is a separate layout fix.

## IMPLEMENTED

- Items 1 and 2. The host returns `hasBlocked` and `hasOutOfScope` for each ticket. The report selection rule is moved into `ReportLocator`, used by both the report window and the icons. The report folder is listed once per role, an unchanged report is not reread. The common component `ReportBadges`: a yellow triangle, pale for `OUT_OF_SCOPE` (opacity 0.4), with a tooltip. It is in `KanbanCard`, in the top line of the tree card and in `TicketCard`. If a report has several sections with one heading, the section counts as filled when at least one is filled.
- Item 3. The link got a field `mutual`: each of the two tickets names the other in `RequiredReads`, lines with its own number are not counted. A forward link is drawn as a gray-blue arc `forward link`, only a mutual one remains red `cycle`. The distinction is in the legend, the header counter and filter, on the card, in tooltips and in `TicketDialog`.
- Item 4. The arcs go along vertical lanes, the label stands 5 pixels from its line. Arcs that do not overlap in height share a lane. For a short arc the label may shift slightly above or below its ends.
- Item 6. The card title does not shrink; the outcome text gives up room by whole lines (2, 1 or 0).
- Item 7. The top line of the kanban card wraps.
- Item 8. `color-scheme: dark` and `scrollbar-color` for the whole board.
- Added tests for the rules of items 1–3, tests of the old meaning of `cycle` brought to the new one, Storybook stories extended. `README.md` did not change.

## FACTS

### Delivered

- Changes in the `gray-factory-mcp` working copy, without commit.
- Host build for acceptance: `BUILD/T0152/board/`, launched with `--runtime-root D:/.DEV/cryptan-one-runtime --port 5190`, PID 29692.
- Screenshots 1024×768: tree #13 (tree-13-initial.png), labels #13 (tree-13-labels-1.png), label #13, second (tree-13-labels-2.png), #13 at T0451 (tree-13-T0451-forward.png), #13 at T0464 (tree-13-T0464-forward.png), tree #22 (tree-22-initial.png), T0554 (tree-22-T0554.png), T0555 (tree-22-T0555.png), T0558 (tree-22-T0558.png), kanban #13 (kanban-13.png), window: task statement (report-window-T0451-ticket.png), window: report (report-window-T0451-report.png).

### Files

- `gray-factory-mcp/src/GrayFactory.Board/`: created `ReportLocator.cs`, `ReportSectionIndex.cs`, `ReportSectionParser.cs`, `ReportSections.cs`, `MarkdownFence.cs`; changed `BoardHost.cs`, `BoardSnapshotReader.cs`, `BoardTicket.cs`, `TicketDocumentReader.cs`, `TicketLink.cs`, `TicketLinkIndex.cs`; `wwwroot/` rebuilt (ignored by Git).
- `gray-factory-mcp/board/src/`: created `components/ReportBadges.tsx`; changed `model.ts`, `sample.ts`, `styles.css`, `layout/ticketLayout.ts` and its test, `clientActivity.test.ts`, the components `KanbanCard`, `TicketCard`, `TicketTreeView`, `TaskDetail`, `TicketDialog` and the stories.
- `gray-factory-mcp/tests/GrayFactory.Board.Tests/`: created `ReportSectionTests.cs`, changed `TicketLinkIndexTests.cs`.

### ChecksRun

- `dotnet build -c Release GrayFactory.Mcp.slnx`: 0 warnings, 0 errors.
- `dotnet test -c Release GrayFactory.Mcp.slnx`: all passed (61, 37, 126, 261, 102).
- `npm run typecheck`, `npm test` (42 of 42), `npm run build` in `board/`: code 0.
- The layout tests failed before the edit (4 tests). Host tests were written after the code; checked that they fail if the exclusion of lines with its own number or the requirement of a mark after a negative answer is temporarily removed. Both temporary edits are undone.
- `GET /api/board` on 5190: 561 tickets, `hasBlocked` 45, `hasOutOfScope` 125, both 9; links 1395, `direction=forward` 28, `mutual` 0. Task #13: 5 forward links, icons 9 and 12; #22: 2 links, icons 0 and 3.
- Cross-check of icons by independent parsing of the reports with a date in the name. `BLOCKED` starts with "no"/"none"/"not" but is filled: none such. Starts differently but empty: none such. The same for `OUT_OF_SCOPE`, except one discrepancy: `T0002` (the cause is in `OUT_OF_SCOPE` of this report). 4 reports have no `BLOCKED` section, 3 have no `OUT_OF_SCOPE`: no icon.
- `/api/board` time, median of 20 requests, two alternating passes: 5180 — 13.4/13.0 and in the last measurement 12.8/11.7 ms; 5190 — 22.1 (first pass right after launch) / 15.8 and 15.1/15.2 ms. The increase in steady state is 2–4 ms.
- Headless Edge 1024×768 (#13 and #22): labels do not cross cards, each other or lines; titles are not cut; nothing goes beyond the edge of the cards; 0 red links and outlines; there is no horizontal page scroll; in the columns of kanban #13 there is no horizontal scroll and the chips do not go beyond the card.
- Browser pane tab: #22 opens in 1024×768, two `forward link` labels, 0 red, no errors in the console. I opened my own tab and closed only it.
- Not checked by eye: Storybook stories, full screen mode, click on the `forward links` filter.

## JUDGMENT

### IssuesAndRisks

- A negative answer is recognized only in the forms from the assignment: an answer like "Blockers: none" will give an icon. In the current cryptan-one reports none such were found by a selective phrase search.
- The arc lanes became wider (96 pixels per lane), because of this a canvas with several crossing arcs is wider and `Fit` smaller. Item 5 did not change.

### FollowUp

- `LEAD`: acceptance on `127.0.0.1:5190`, after it stop PID 29692.
