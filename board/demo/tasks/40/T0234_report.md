# `T0234` — Lit chip: remove the named ticket, and if the card itself would leave with it, then only the card

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0234_20261228-0135_ANALYST_lit-chip-click.md`

## Summary

- I recommend variant 3 (LEAD's proposal). The rule in one sentence: **"A lit chip removes the ticket named on it, and if without it the card itself would not hold either (or it is a ticket of the open task), it removes only the card".**
- I do not advise disabling the chip: it is lit and cannot be pressed, and on a canvas with a chain of three such ones are 28% of lit chips between foreign tickets.
- Now a click takes away the card that was clicked in 34,7% of lit chips between foreign tickets with a chain of two steps and in 27,9% with three. Such a chip exists on 69–75% of canvases.
- In the owner's case with variant 3 only `T0147` with the `#18` folder leaves; `T0141` and `T0144` stay.
- The weak spot of variant 3: the chip names one ticket, and another leaves (the card itself). On the owner's `T0147`, `#14: T0141` removes `T0147` itself, and the neighboring `#16: T0144` removes `T0144`.
- There are no cards without lines after a click in any variant.
- Product code and test instances 5189 and 5190 were not changed. The decision on the rule is the owner's.

| Before the click | Click `#14: T0141` on `T0147`, now | The same click, variant 3 |
|---|---|---|
| before | now | variant 3 |

## FAILED

- The screenshot scenario crashed twice: after `Fit` the canvas is at small zoom, and there are no chips on the cards. I added zooming in before pressing, the third run passed without page errors. My test instances and headless Edge did not remain after it (ports 5191 and 9910 are free).

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

### What a lit chip does now

A chip is lit when the ticket named on it is already on the canvas (`TicketTreeView.tsx:667`). Click logic: `walk.ts:168-171`. After any closing `withoutStrays` removes foreign tasks from which the tree cannot be reached along links (`TaskDetail.tsx:239-240`, `walk.ts:196-215`); a task stays or leaves as a whole.

| Where the chip is and where it leads | What is removed now | Does the card with the chip leave (two steps / three steps) |
|---|---|---|
| On a tree card, to a pulled-in ticket | The named ticket and everything that held only on it | No, it is an own card |
| On a foreign card, to a ticket of the open task | The card itself and everything that held only on it (`walk.ts:169`) | Yes, always; this is `T0232`, the owner likes it |
| On a foreign one, back to the one that pulled it in | The named ticket | Yes in 69,4% / 55,5%; otherwise it holds by another path |
| On a foreign one, back further along the chain (the owner's case) | The named ticket | Happens only with three steps: 59,2% |
| On a foreign one, forward to the one it pulled in | The named ticket | No in the counted chains |
| On a foreign one, forward further along the chain | The named ticket | No in the counted chains |
| To a ticket of the same foreign task | There are no such chips: links inside a task are drawn only by arrows (`TicketTreeView.tsx:144`) | — |
| Several paths to the tree | Only what does not hold by any path leaves | On a click back to the caller the card stays in 30,6% / 44,5% |

Hidden "redundant" arrows are taken into account too: a card holds by them as well. So for the owner `#16: T0144` on `T0147` leaves `T0147`, and a straight arrow from `T0141` appears to it, which was not visible before the click (screenshot (T0234_3_other_chip_v3.png)).

### Variants on the same numbers

Board `b5186`, all tasks. Chain: a chip on an own card, then a chip on the one just pulled in. In every resulting canvas each lit chip was pressed separately. Two steps: 268 canvases, 1584 clicks. Three steps: 478 canvases, 4116 clicks. Numbers are written as "two steps / three steps".

I added variant 5: remove whichever of the two cards appeared on the canvas later (a tree card is earliest of all).

| Variant | Cards leaving per click, average / max | The card that was clicked leaves | The named ticket stays on the canvas | The click does nothing | Without lines |
|---|---|---|---|---|---|
| 1. As is | 1,46 / 2 — 1,70 / 3 | 44,8% / 38,7% | 0 | 0 | 0 |
| 2. Disable the chip | 1,22 / 2 — 1,33 / 3 | 33,1% / 24,4% | 11,7% / 14,3% | 11,7% / 14,3% | 0 |
| **3. Remove the card** | 1,34 / 2 — 1,51 / 3 | 44,8% / 38,7% | 11,7% / 14,3% | 0 | 0 |
| 4. Only show | 0 / 0 | 0 | 66,9% / 75,6% | 100% | 0 |
| 5. Remove the later one | 1,34 / 2 — 1,53 / 3 | 50,0% / 50,0% | 16,9% / 25,6% | 0 | 0 |

Percentages are counted from all clicks, so "the card leaves" includes chips of tickets of the open task too (there it is intended behavior).

Only for those clicks where the card is taken away too now (186 / 589):

| Variant | Cards leaving, average / max |
|---|---|
| 1 | 2,00 / 2 — 2,57 / 3 |
| 2, 4 | 0 |
| 3, 5 | 1,00 / 1 — 1,30 / 2 |

Variant 3 never removes a card that variant 1 would have left. So it only reduces what flies off.

### The owner's case and the worst case

| Variant | `#14: T0141` on `T0147` | Where it will surprise |
|---|---|---|
| 1 | `T0141`, `T0144`, `T0147` leave | This very case: everything disappears, including the card under the cursor |
| 2 | The chip is disabled | A lit chip does not respond. The branch cannot be removed from here: only by another chip or the close cross, and the cross closes the task entirely. One and the same chip works or does not, as the canvas changes |
| 3 | `T0147` leaves | `T0141` is named, but `T0147` leaves. The neighboring `#16: T0144` removes `T0144`. With a card what holds on it may leave too: in the chain `T0001` → `T0082` → `T0111` → `T0098` (`#15`) the chip `T0082` on `T0111` removes `T0111` and `T0098` |
| 4 | Nothing leaves, the canvas shifts to `T0141` | There is nothing to remove a single foreign ticket with: only the folder has a close cross. A repeat press of the pull-in chip no longer cancels; the `T0232` rule is lost or remains an exception |
| 5 | `T0147` leaves | The order of appearance is not visible on screen. It also changes clicks nobody complains about now: `#16: T0144` on `T0147` will remove `T0147` itself |

In all variants except 4, a chip on an own card removes the whole chain behind it (up to three cards at three steps). The own card stays, it is the same "cluster flies off".

### Comparison

| Variant | One sentence | Visible in advance | Close cross and chip of the open task | Code |
|---|---|---|---|---|
| 1 | "Removes the named ticket", but with a caveat about cleanup | No | Unchanged | 0 |
| 2 | With a caveat | Yes, by the chip's look, but the reason is not visible | The cross remains the only way out | A check in `walk.ts`, the look and tooltip of the chip |
| 3 | Yes | Partly: that the card under the cursor will disappear instead of the named one is visible only if you know it has no other path | The cross does not change; the chip of the open task becomes a special case of the same rule | About five lines in `pressChip` and a test |
| 4 | Yes | Yes | The cross becomes the only way to remove; contradicts `T0232` | Shifting the canvas to the card, rework of `pressChip` |
| 5 | Yes | No, the order has to be remembered | Compatible | About two lines |

Why variant 3:

- fixes exactly the click the owner complains about, does not change the other clicks;
- no chip is left without an action;
- this is the behavior of the chip of a ticket of the open task that he already knows: the gray card under the cursor leaves;
- a repeat press of the pull-in chip still cancels the pull-in (268 of 268 and 478 of 478);
- two chips at the ends of one link more often start doing the same: in 69,4% / 55,9% of pairs against 0% now.

If it matters more to the owner that all lit chips on a later card behave the same, that is variant 5 (pairs match in 100%), but it changes more clicks.

## INCONCLUSIVE

- Whether it will seem natural to the owner that not the ticket named on the chip leaves cannot be checked by computation. That is decided by a trial on a build.

## FACTS

### Delivered

- Description of behavior, numbers for five variants, recommendation and pictures (above).
- Trial build of variant 3: `BUILD/T0234/dist`, the edit is in the copy `BUILD/T0234/src/layout/walk.ts` (applied by `BUILD/T0234/patch.mjs`). A permanent test instance is not started.

### ChecksRun

- `node BUILD/T0234/count.mjs b5186` — one script for all variants; it calls the product's `closeTicket`, `withoutStrays`, `walkLinks`. Card places are not computed: they do not affect what stays on the canvas.
- "Without lines" in the same script: from every remaining foreign card there must be a path to the tree along drawn arrows and folder lines. 0 in all variants and clicks.
- `node BUILD/T0234/build.mjs` — the build passed, the substituted `walk.ts` is loaded.
- `node --test BUILD/T0234/src/layout/walk.test.ts` — 34 of 34 on the edited copy. So the changed case is not covered by tests.
- `node BUILD/T0234/shots.mjs` — headless Edge, `b5186`, own test instance on 5191 in turn with the `T0232` build and with variant 3; page errors 0. All four screenshots were opened and viewed.
- In the same place on variant 3: after the click the chip `T0147` on `T0144` pulls `T0147` back in and removes it again.
- `git -C gray-factory-mcp status` — only the three `T0232` files are changed, which were so before this ticket.

### EvidenceAndArtifacts

- [Numbers by variants and analysis of the owner's case](../../../RUNLOGS/T0234_counts_b5186.txt)
- [Screenshot log](../../../RUNLOGS/T0234_shots_log.txt): which cards were and remained.
- Screenshots: before (T0234_1_before.png), now (T0234_2_after_now.png), variant 3 (T0234_2_after_v3.png), variant 3, chip `#16: T0144` (T0234_3_other_chip_v3.png).

## JUDGMENT

### LimitsOfAnalysis

- Only chains of two and three steps on `b5186` were counted. Two pull-ins from one card, longer chains and the canvas after a switch by double click on a folder were not counted.
- All clicks are taken with equal weight; how often the owner presses which chip is unknown.
- The screenshots were made at small zoom (`Fit`), not checked by a live hand.

### IssuesAndRisks

- With variant 3 one and the same chip in different canvases removes now the named ticket, now its own card: it depends on whether the card has another path, including by a hidden arrow.
- Variant 2: a disabled button will probably also lose the tooltip window about the link (`UNCHECKED`).

### FollowUp

- `LEAD` / owner: choose the rule; if variant 3 is agreed — a `CODER` ticket on `pressChip` (sample in `BUILD/T0234/patch.mjs`) with a test for the owner's case, then clicks on the test instance.
