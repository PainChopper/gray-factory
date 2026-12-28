# `T0066` — Two dark mockups of the owner's board

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0066_20261214-2131_ANALYST_board-design-dark.md`

## Summary

- Two dark mockups were made: `board-mockup-6.html` (Deep Sea, the layout of variant 1) and `board-mockup-7.html` (Dark Rail, the layout and typography of variant 5). Two lines were added to `DOCS/board/index.html`, seven links in total.
- An addition from the owner, received from LEAD after the ticket was published: "By the way, I quite like Claude's minimalist design." Taken as a guide for the tone of both variants: calm and minimalist, a soft dark background (not pure black), few colours, restrained accents, generous spacing. Claude's logo, name and brand marks are not used.
- Three additions from the owner, received from LEAD during the work (written down here at LEAD's demand):
  1. Distinguish roles by colour: "roles need to be highlighted in different colours on the diagram. Who took it — say, maybe the whole little square is painted, or a little stripe on it with the role".
  2. Variants of colour layouts by role: "give me, please, variants of colour layouts by role". A "Role colours" switch with four schemes was added to the header of both mockups.
  3. A forgotten ticket or task reddens over time: "a forgotten ticket, a forgotten task, reddening with time … or the border reddens". A second switch "Aging" (Border, Tint, Mark, Off) was added to the header and the thresholds are printed under it.
- The sample data, elements, owner actions and drag are the same as in T0065: the script was copied from the T0065 mockups without changes, only the styles, the title and the "Variant …" line were replaced. There is no repeated cross-check with the server: it is in the T0065 report.
- All checks of the ticket passed. I did not check a live mouse and the Claude Windows app window (`UNCHECKED`).

## FAILED

- In the first build of variant 7 horizontal scroll appeared in the right panel: the ticket table did not fit into 380 pixels. Fixed by narrowing the cell padding and disabling the panel's horizontal scroll; the screenshot and the check after the fix passed.

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## CONCLUSIVE

- Variant 6 is built on variant 1: dark base `#161a1d`, sea-wave accent `#4fc9c0`, system sans-serif font (monospace only for numbers and roles, as in variant 1), spacing no smaller than in variant 1. There are no amber or brown tones: `PAUSED` is lavender, `IN_REVIEW` and `REJECTED` orchid, `DONE` is sea-wave.
- Variant 7 repeats the layout and typography of variant 5 (flat columns, bold lines, the selected task panel on the right, the strip of roles and tickets without a task), base `#131718`, accent `#3fd0c6` instead of red. So that there is no scroll in a 1500-pixel window, the panel on the right was narrowed from 440 to 380, task columns became `minmax(0,1fr)`, cards wrap words.
- Red (`#f07272`) is used only for `Cancel task` and the `BLOCKED` state (variables `--bad` and `--s-blk` in the styles of both files). The warning about open tickets in the confirmation is styled lavender, not red.

## INCONCLUSIVE

- The look of both variants at widths other than 1500: `UNCHECKED`.

## FACTS

### Delivered

| File | Name | Idea |
|---|---|---|
| `DOCS/board/board-mockup-6.html` | Deep Sea | A soft dark board with a single sea-wave accent and the spacious layout of Sea Glass: roles on top, seven task columns, tickets below. |
| `DOCS/board/board-mockup-7.html` | Dark Rail | The strict typography and the task panel on the right from Swiss Rail on a soft near-black background, a sea-wave accent instead of red. |

The name and idea are shown on the page of each file and in the lines of `DOCS/board/index.html`. The names of states and roles in the styles did not change and match the server's (the script is the same as the one checked in T0065).

Role colours (the same on the role blocks, ticket table rows and the ticket card; a task card has no role, none was invented for it). The "Role colours" switch, the first scheme by default:

| # | Scheme | How it is applied | ANALYST | CODER | TESTER | REVIEWER |
|---|---|---|---|---|---|---|
| 1 | Stripe (default) | a stripe along the edge of the role block (top), the row (left) and the ticket card header | `#e8d05a` yellow | `#a6dc6a` lime | `#f2a45c` orange | `#ff7eb6` pink |
| 2 | Tint | a fill of the whole block, row and card header | `#ffd54a` | `#8be07a` | `#ff9f4a` | `#ff6fd8` |
| 3 | Label | only the role name is coloured | `#ff9ccf` pink | `#f2e05a` yellow | `#b9f27c` lime | `#ffb36b` orange |
| 4 | Chip | the role name is a filled badge with dark text | `#e9d58a` sand | `#b5d99c` sage | `#f0b48f` peach | `#e8a0c4` dusty pink |

The schemes differ in palette and way of applying; scheme 3 rearranges the shades of scheme 1. Red and turquoise are not used for roles, role colours do not coincide with the colours of state icons (light blue, lavender, orchid, turquoise, grey, red), but pink and orchid are close in tone: the meaning is distinguished by shape (a stripe or a badge for a role, an oval icon for a state) and by the role's label.

Aging ("the forgotten reddens"). The "Aging" switch: Border, Tint, Mark, Off; Border by default. The thresholds are printed next to the switch: fresh — less than 1 day, "warming" — from 1 to 3 days, red — 3 days and more. The time counted is the time in the current state from `updatedAt` (`now − updatedAt`); closed tasks and tickets (`DONE`, `REJECTED`, `CANCELLED`) have no aging. The ways: Border — a red border on the task card; on a ticket row and role block, a red edge on the right (the role, if it is a stripe, is on the left); Tint — a reddish fill of the whole card or row; Mark — a "!" icon next to the time (an outline — warming, filled — red). For "warming" the colour is a muted salmon `#d98a82`, for red `#ff4d4d`. Red here is one more permitted use alongside `Cancel task`, `BLOCKED` and warnings. For the demo I changed the time of two tickets in the sample (in both files): `T0037` is now in its state since 10 December (red), `T0057` — since the morning of 13 December (warming); the rest is as before. In the sample: red are tasks 1 (9 days) and 4 (`PAUSED`, 3 days 13 hours), warming are 3 (28 hours) and 5 (2 days 1 hour), fresh are 2 and 6; tickets: `T0037` red, `T0057` warming, the rest fresh. A check by script produced exactly these levels.

Combinations of role colour schemes and aging. Joints that get in the way:
- Role `Tint` + Aging `Tint`: both paint the whole row or block; the red fill lies on top of the role colour, and for TESTER (orange) and REVIEWER (pink) red reads badly, the row can be taken for the role colour. I recommend not combining them; a working pair is Role `Tint` with Aging `Mark` or `Border`.
- Role `Stripe` + Aging `Border`: stripes on opposite edges of the row (role on the left, aging on the right); readable, but for `TESTER` (orange) the stripe and the dim red "warming" edge are close in tone; the position saves it.
- Aging in red and the `BLOCKED` state (red icon): a `BLOCKED` task can also be red by age; they are distinguished by shape (the state icon is a rectangular icon on the left in the column header, aging is a border, a fill or a round mark by the time). A red `BLOCKED` may be taken for aging on a card with a red border in the same column: in the sample task 5 from the `BLOCKED` column got a muted "warming" border (2 days 1 hour), and next to the red `BLOCKED` chip they are easy to confuse. `UNCHECKED` by the owner's eye.
- Role `Label`/`Chip` are compatible with any way of aging: the role is expressed in the name, aging occupies the border, the fill or the mark.

### ChecksRun

- `grep -c -E 'http://|https://|<link|<script src'` on `board-mockup-6.html`, `board-mockup-7.html`, `index.html` → 0 in each.
- Screenshots in a 1500×1000 window (headless Edge) were viewed: all seven task columns are visible, the header is whole, the text is readable. Checked by script: `#lanes.scrollWidth > clientWidth` is false and there is no document scroll in both files.
- Behaviour in the same way as in T0065 (synthetic events in test copies outside `RUNTIME_ROOT`): 8 cards, 7 columns, 4 role blocks; for task 3 three buttons are enabled; the allowed drag targets are `IN_PROGRESS`, `DONE`, `CANCELLED`; `dragover` over `PAUSED` is not accepted, over `DONE` it is accepted; `drop` opens the confirmation "Accept … IN_REVIEW → DONE"; the confirmation moves the card; a click on a ticket opens the card. The result is the same in both files.
- For the additions: in headless Edge it was checked that scheme 1 and Border are set by default; the aging levels of cards (`6:0,1:2,2:0,4:2,5:1,3:1,7:0,8:0`) and of role block tickets (`T0057:1`, `T0037:2`, the rest 0) are correct; the "Aging" switch changes the display of the mark (`Mark` shows, `Off` hides); the "Role colours" switch repaints (scheme 4 gives the role badge `#e9d58a`; the ticket card is painted with the role colour). Screenshots of schemes 1–4 and of the aging ways in both files were viewed at 1500×1000, columns without scroll. After the fixes the behaviour checks were repeated (task selection, drag with refusal by the `PAUSED` column, confirmation, ticket card): they work in both files. The five previous mockups: checksums matched.
- SHA-256 checksums of `board-mockup-1.html` … `board-mockup-5.html` before and after: matched in all five.
- `git -C gray-factory-mcp status --short` → empty.
- The temporary directory (build script, test copies, screenshots) lay in the session directory outside `RUNTIME_ROOT` and was deleted.

### EvidenceAndArtifacts

- `DOCS/board/board-mockup-6.html`, `DOCS/board/board-mockup-7.html`, `DOCS/board/index.html` (extended).

## JUDGMENT

### LimitsOfAnalysis

- Checked were a 1500×1000 window in headless Edge and synthetic events; live mouse drag and display in the Claude Windows app window — `UNCHECKED`.
- Readability and contrast were judged from screenshots, there was no formal contrast check.

### IssuesAndRisks

- At widths under 1000 pixels in both variants the seven columns again scroll horizontally (in variant 7 the columns gather into a scrollable strip): the mockup is designed for a wide window.

### FollowUp

- The owner is to choose a look out of seven, a role colour scheme out of four and a way of showing aging out of three (or none); the five questions from the T0065 report remain open.
- Questions to the owner on aging (no more than five per ticket; these are additional, not part of the five questions of T0065):
  1. Real thresholds: how many days count as "warming" and "red" (1 and 3 days in the sample)? The same for tasks and tickets or different? For a ticket an assignee does quickly three days is a lot, for a big task it is little.
  2. Do tasks in the `PAUSED` state age (in the sample they age and redden)? A pause is deliberate waiting; perhaps only `IN_PROGRESS`, `BLOCKED`, `IN_REVIEW` and `NEW` should redden.
  3. Should aging be shown more strongly for `IN_REVIEW` tasks than for the rest: the task is waiting for acceptance by the owner specifically.
