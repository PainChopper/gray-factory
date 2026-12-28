# `T0238` — Layout B ported into the board, the arrow balloon shows hidden links too

Role: `CODER`
Task: 
SourceTicket: `MAIL/CODER/IN/T0238_20261228-0429_CODER_layout-b-full-balloons.md`

## Summary

- A pulled-in card stands on any side. On 196 canvases of `b5186` places, arrows and measures on 5190 and on sample B matched completely.
- There are no overlaps, on a pull-in nothing standing shifted. The side rule and the field `side` are removed.
- The last arrow before a card also shows the links without an arrow of their own. On `T0144` → `T0147` you see words about `T0144`, below about `T0141`; on `T0141` → `T0144` only its own.
- Not one hidden link is lost, not one drawn one is shown as hidden: 1492 canvases of `b5186`, snapshots of `b5182` and `b5180` checked too.
- The longest balloon is `T0090` → `T0093` in `#4`, six links. It fits into a 1920×1080 window, but the text has to be scrolled: 378 px of 1098 are visible.
- In the pull-in order from step 5 the bottom is hardly filled: five cards of six stand to the right of the tree. Sample B places them the same way.
- `layout.patch` applies to `a057f85` by itself, types and tests with it are clean.
- Test instance 5190 is replaced, new PID `29868`. Test instances 5189 and 5192 are untouched, there is no commit.
- It is not measured where pulled-in cards go when the tree grows on a poll.

## FAILED

- The first merge of `walk.ts` gave a solid conflict because of different line endings. I repeated on copies with identical endings, it went cleanly.
- A corruption check showed that three tests after porting would pass on broken code too: two lost their case with the new layout, moving one folder was not checked before either. New cases were picked, the corruption is caught.
- `sed` replaced the line endings in `walk.test.ts` with LF. I restored CRLF, there are no extra lines in the diff.
- The first run of `walk.mjs` crashed: the script did not open the page. The script was fixed, the code did not change.

## BLOCKED

none

## OUT_OF_SCOPE

- `layout/regrow.ts` passes `{ ...NEAREST, down: true }` into `findPlace`. After the side cleanup `NEAREST` is empty and is kept only for this call: the file is not in `WriteAllowlist`. Both can be replaced with `{ down: true }` and `{}`.

## IMPLEMENTED

- `freePlace.ts`, `walk.ts`, `openWay.ts`: place search per sample B, weights and steps the same. `besideCaller`, `beside`, `joining`, the type `Side`, the field `side` and the price of a step sideways are deleted.
- `ticketLayout.ts`, `hiddenLinks`: a link whose arrow is not on the finished picture is considered hidden. The decision "draw or hide" stayed in `pathRepeatTest`; their path search is shared.
- `ticketTexts.ts`, `findMentions` instead of `findMention`: words about several tickets in order. A phrase already shown is not repeated; all numbers are highlighted. For one ticket the result is as before on all 364 links of `b5186`.
- `Balloon.tsx`, `TicketTreeView.tsx`: the direct link first, the rest by number. The balloons of chips and icons are as before.

**Eight failed `walk.test.ts` tests**

| What it checked | What it checks now |
|---|---|
| The caller card's support stands on the left at the same height | The card stands close to the caller, the folder right above it, the direction of the link does not change the place |
| What leans on it stands on the right at the same height | The same, one test for both directions |
| The second ticket of a task under the first, a foreign one on the same side | The second ticket under the first and never above it; the side is cancelled |
| If there is a foreign folder under the first, the second stands next to it | The second ticket does not stand closer than 200 px under a foreign folder or ticket; the neighboring test about this merged in here |
| A link at the same height goes side to side, a folder is linked with tickets without a parent | The same, cards pulled in together with their links |
| Entering a folder: the linked ticket stays, the rest leave | The same, pull-in from the edge of a row where there is room for the tree |
| A chain through a third task and return to the same picture | The same, pull-in from the edge of a row |
| No room for the tree — it moves off, the gray stands | The same, a card placed right above a gray one |

Besides these:

- "From the middle of a wide row — to the edge of the tree" passed but checked a cancelled rule. Now it checks that the place under the tree and both sides get occupied.
- In `openWay.test.ts` the search call was converted to the new form, a test of crossings was added.
- For the case "the new place is not better — do not take it" a new example was picked, for a folder whose ticket the owner placed a test was added.

New tooltip tests: the chain from the example, two hidden ancestors, two last arrows, a drawn tree link with a path through a pulled-in card, a shared phrase, a truncated phrase.

## FACTS

### Delivered

- Test instance `http://127.0.0.1:5190/`, PID `29868`, build `BUILD/T0238/dist`. The former PID `53520` was stopped after checking the command line.
- [`layout.patch`](../../../BUILD/T0238/layout.patch) — the layout alone. Order for two commits: `git apply --cached` of this file, commit, then the rest.
- The canvas from step 5 (T0238_walk_1_field.png), after `Reset Layout` (T0238_walk_4_reset.png), after the lit chip (T0238_walk_5_chip.png).
- Balloons: `T0144` → `T0147` (T0238_walk_2_balloon_T0144-T0147.png), `T0141` → `T0144` (T0238_walk_3_balloon_T0141-T0144.png), the longest (T0238_longest_T0090-T0093.png).
- [Log](../../../RUNLOGS/T0238_20261228-0450_CODER_layout-b-full-balloons_log.txt). Layout: [5190](../../../RUNLOGS/T0238_layout_5190.md), [sample on 5192](../../../RUNLOGS/T0238_layout_5192.md).

### Files

Paths from `gray-factory-mcp/board/src/`, changed, no commit:

- In `layout.patch`: `layout/walk.ts`, `layout/walk.test.ts`, `layout/freePlace.ts`, `layout/openWay.ts`, `layout/openWay.test.ts`, `components/TicketTreeView.tsx`.
- Tooltips: `layout/ticketLayout.ts`, `layout/ticketLayout.test.ts`, `layout/walk.test.ts`, `ticketTexts.ts`, `ticketTexts.test.ts`, `components/Balloon.tsx`, `components/TicketTreeView.tsx`.

Scripts and builds are in `BUILD/T0238/`.

### ChecksRun

- `tsc` with unused names forbidden — clean; tests — 157 of 157; build and Storybook build passed; `git diff --check` — exit code 0.
- `layout.patch` applied on `a057f85` in a separate index: 153 tests of 153. `tsc` was run in the working copy when its `src` matched this tree.
- `layout.mjs` on 5190 and on `5192/?way=b&plain` (debug ports 9950–9957): 196 canvases of 196 are identical. Cards shifted on a pull-in 0, overlaps 0, errors 0.
- `fields.mjs`: the lists of hidden links cross-checked with a separately written search, differences 0. On `b5186` every arrow number is also in the balloon text. `b5182` and `b5180` checked only by snapshots and without texts.
- `walk.mjs`, headless Edge 1920×1080, port 9958, step 5 in full: refusals and page errors 0. `Reset Layout` returned the same places.
- `step.mjs` from `T0236`, port 9959: all lit chip cases passed.
- Code corrupted one place at a time on a copy, 26 cases: each was caught by at least one test.
- Search for `besideCaller`, `joining`, `beside(`, `pressed`, `Side`: no leftovers of the former rule. `aria-pressed`, `compressed` and the scroll buttons' own `Side` and `pressed` remain.

## JUDGMENT

### IssuesAndRisks

- The longest balloon was chosen by text volume; only it was measured in the browser.
- If a card is removed from the middle of a chain, a new arrow may pass under a foreign folder: in the screenshot after the lit chip `T0141` → `T0148` goes under `#16`. What stands does not move, and `Reset Layout` is inactive at this moment. I did not change the layout on closing a card.
- Repositioning of cards covered by the tree on a poll is checked only by tests. `UNCHECKED`: how noticeable it is if a card goes to the other side.
- Not checked by a live hand; Storybook was only built.

### FollowUp

- Owner: look at 5190, first of all `#14` and the long balloon in `#4`, and decide whether the scrolling is fine.
- `LEAD`: acceptance and, on the owner's word, two commits.
