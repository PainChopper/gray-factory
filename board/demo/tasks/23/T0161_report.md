# `T0161` — Board page: task description and links between tasks

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0161_20261222-2329_CODER_task-content-page.md`

## Summary

- Done in `board/` per variant A: links and description in the header of the open task, a red lock with the number on the waiting card, jump by a link and return `← #N`.
- Type check, 53 tests, Vite and Storybook builds into `BUILD/T0161/` finished with code 0; the jumps were checked in headless Edge on a page with a substituted `/api/board` response.
- The live host does not return the new fields yet, the page was not checked with it; `wwwroot/` was not rebuilt.
- The mockup did not specify two looks, I chose them: a gray link for a closed waiting task and a cancellation marker on the `holds` side.

## FAILED

- The tests and code were written in one step, tests failing before the code were not observed. Instead 4 violations were introduced into `taskLinks.ts` on a copy, the tests caught each one (1–2 failed tests).
- The first `typecheck` failed: the task factory in `clientActivity.test.ts` did not know the `description` field. The field was added.
- The first run of the browser check failed on an error of my test server (`ERR_HTTP_HEADERS_SENT`); the Edge with my profile left over from it was closed, the server fixed.
- The second run did not fit my limit of 70 seconds on one of the card stories. The cause is not established; after splitting into two runs they took about 18 and 15 seconds.
- The first screenshots of two card stories were taken in the middle of a CSS transition and came out gray. The computed styles were red; a pause was added, the screenshots retaken.

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- Model: `description: string | null` for a task, a separate array `taskLinks` (`BLOCKS` | `RELATED`) in the snapshot; `links` did not change.
- Header: rows `waits for`, `holds`, `related` (inside a row the bigger number first), then the description as plain text with line breaks, 3 lines, `Show more` / `Show less` only on overflow, expanded — up to 12 lines with scroll. Without a description and links the block is not drawn.
- The kinds of link differ by icon and border: red (closed lock, thick border), `done` (lock with a tick), cancelled (dashed, lock with a cross, `cancelled, not done`), `related` (chain links). For a started waiting task the tooltip does not say "cannot be started".
- A closed waiting task with an open blocking one: gray thin border, open lock without a tick, the blocking task's state on the right.
- The `holds` side with a cancelled blocking task: the chip shows the waiting task, so the caption is `NEW · #18 cancelled, not done`, its number is not struck through.
- Card: a lock, the first number and `+N`, tooltip `Waits for #…`; there is no description on the card. The lock and the client badge wrap to the second line together.
- Jump by click and `Enter`, a return button; selecting a card clears the way back. After a jump and return only the lane and the row of lanes scroll. `Tree | Kanban` and `Full screen` are kept.
- Stories: a long description and five links, empty, a cancelled blocking task, a closed waiting task, a card with one and several blocking tasks, a lock together with the yellow `BLOCKED` badge.

## FACTS

### Delivered

- Code, tests and stories in `gray-factory-mcp/board/`, without a commit.
- Screenshots: description and links (app-a.png), expanded (app-a-open.png), after a jump (app-after-link.png), Full screen (app-full-24.png), 1920 (app-1920.png), empty header (app-empty.png), closed waiting task (app-closed-waiting.png), cards (card-blocked-and-lock.png), stories `BUILD/T0161/story-*.png`. They lie in `BUILD/`, as the ticket orders: cleaning the folder will delete them.

### Files

- Changed in `gray-factory-mcp/board/src/`: `App.tsx`, `model.ts`, `sample.ts`, `styles.css`, `components/{TaskDetail,TaskCard,TaskLane}.tsx`, `components/{TaskDetail,TaskCard}.stories.tsx`, `model.test.ts` and `clientActivity.test.ts` (only the `description` field).
- Created there too: `taskLinks.ts`, `taskLinks.test.ts`, `components/TaskContent.tsx`, `components/TaskLinkIcon.tsx`, `components/revealCard.ts`.
- `BUILD/T0161/check.mjs` — the browser check (`node check.mjs app`, `node check.mjs stories`), output to `app.log` and `stories.log`.

### ChecksRun

- `npm run typecheck`, `npm test` (53 of 53), `vite build --outDir BUILD/T0161/dist`, `storybook build -o BUILD/T0161/storybook`, simultaneously → codes 0. `npm run build` was not run.
- Headless Edge, debug port `9361`, servers `6161` (page) and `6162` (stories), window 1024×768:
  - click and `Enter` open a task, `← #24` returns, selecting a card removes the button;
  - the selected card after a jump is visible in the lane and the row (lane scroll up to 996, row up to 421);
  - `Kanban` and `Full screen` are kept on jumps, `Esc` leaves `Full screen`;
  - `Show more` expands (55 → 219 px) and collapses; a one-line description has no button;
  - nothing goes past the edges of the header and cards, including with a word of 220 letters and a long title; at 1920 too;
  - there are no errors in the console, only `GET` requests.
- Page position after jumps: unchanged or trimmed to the new end of the page when the other task's header is shorter (437→267, 267→267, 501→386).
- The screenshots were looked through.
- `git -C gray-factory-mcp status --short -- board` — only the listed files. `git diff` warns about a future replacement of LF with CRLF.
- After the checks ports `6161`, `6162`, `9361` are free, there are no Edge processes with my profile. I did not touch port `5180`.

## JUDGMENT

### IssuesAndRisks

- On a 190 px lane a card with `BLOCKED` and a lock with `+N` takes two lines in the top part.
- After a jump from the keyboard the focus is not moved to the new header: the next `Tab` starts over. The ticket did not ask for this.
- Not checked: a live host, other browsers, scrolling to a card in an expanded lane, the height of the tree with tickets in `Full screen` under a long header, `Show more` disappearing when the window is widened.

### FollowUp

- LEAD, host ticket: return `description` and `taskLinks` in `/api/board` per the contract from the ticket and rebuild `wwwroot/`.
- LEAD or the owner: look at the two looks I chose (a closed waiting task, `holds` on cancellation).
