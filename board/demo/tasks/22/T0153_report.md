# `T0153` — Report section icons and coloring of small cards

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0153_20261222-2148_ANALYST_badge-and-state-color-variants.md`

## Summary

- The page and two pictures are ready: icons `A1`–`A5` against `A0` (now) and small cards `B1`–`B5` against `B0` (now).
- Recommendation for A: `A4`, a speech bubble with "!" and with an ellipsis. Weak side: can be taken for comments.
- Recommendation for B: `B5`, "only the live one is lit". Weak side: `DONE` and `CANCELLED` differ mainly by strikethrough.
- At Fit of task #13 the current number is not readable (about 1.4 px). A large number without "T0" (`421`) is readable already at Fit (about 10 px), the full `T0421` — about 7 px, confidently from a scale of 15%.
- `T0152` is now building variant `A1`; its pale icon gives a contrast of 2.6:1.
- There are no open tickets in cryptan-one, so some states and icons on the pictures are substituted and labeled.
- The owner's decision is needed: variant A, variant B, number with "T0" or without.

## FAILED

- The first picture build stopped at cropping: `python -I` does not see Pillow. I ran the cropping with `-P`, the pictures were obtained.
- In the first version of row `B0`, under `NEW` and `IN_PROGRESS` got other cryptan-one tickets with the same numbers (`T0500`, `T0152`). I fixed and rebuilt; the invented `NEW` example got the number `T0999`.

## BLOCKED

none

## OUT_OF_SCOPE

- In the working copy `gray-factory-mcp/board/src/styles.css` (the `T0152` edit, not accepted) `.rep-badge.pale` has `opacity:.4`: contrast with the card 2.6:1, on a cancelled one 1.7:1. I propose `.55` (3.7:1 on an open and `DONE` one), if `A1` stays.
- The tokens `--s-new` (`#7dd3fc`) and `--s-prog` (`#38bdf8`) are two close light blues. In any coloring "by state" they must be separated by brightness or fill, which is done in `B1`, `B5` (`NEW` almost white).
- The transparency of `REJECTED` (.68) and `CANCELLED` (.55) cards dims the icons on them too. If an icon must be equally noticeable, it has to be drawn outside this transparency.

## CONCLUSIVE

### Question A: icons

| Variant | What is good | What is bad | What it can be confused with | Contrast `BLOCKED` / `OUT_OF_SCOPE`: `DONE`; `IN_PROGRESS`; `REJECTED`; `CANCELLED` |
|---|---|---|---|---|
| `A1` triangle (being built by `T0152`) | the familiar "attention" | the pale icon is weak | amber links and the merge point, age | 9.0/2.6; 8.9/2.6; 5.3/2.0; 3.9/1.7 |
| `A2` square with diagonal stripes | not like the state icons; fill against outline | the stripes get tiny at 16 px | orange age steps | 6.2/4.1; 6.1/4.0; 3.9/2.8; 3.0/2.2 |
| `A3` label `BL` / `OS` | the section is named with letters | wide | role badge | 13.0/6.2; 12.8/6.1; 7.3/3.9; 5.3/3.0 |
| `A4` speech bubble "!" / "…" | sections are distinguishable without color and brightness | a non-obvious metaphor | comments; yellow next to `ANALYST` | 10.7/5.4; 10.6/5.3; 6.2/3.4; 4.5/2.7 |
| `A5` card corner | does not take a line | two corners read as one | age border | 11.2/6.2; 11.0/6.1; 6.4/3.9; 4.7/3.0 |

No variant resembles by shape the red octagon of the `BLOCKED` task state or the client colors.

I recommend `A4`. `OUT_OF_SCOPE` is filled in 125 reports out of 548, `BLOCKED` in 45, so the icon will often be alone. In `A1` a single icon differs only by brightness, in `A4` also by the sign inside, with the same shape and paleness. Weak side: the "comment" metaphor and the yellow color close to the `ANALYST` badge. If it matters more not to redo the `T0152` work, `A1` will do with `opacity` `.55`.

### Question B: small card

| Variant | What is good | What is bad | What it can be confused with | Number contrast `NEW` / `IN_PROGRESS` / `DONE` / `REJECTED` / `CANCELLED` |
|---|---|---|---|---|
| `B1` solid fill | the state is visible from afar | #13 is a green wall | the green `CODER` badge | 15.8 / 8.5 / 11.4 / 4.9 / 4.8 |
| `B2` tone and left stripe | calm, high-contrast number | `NEW` and `CANCELLED` are similar | the current `DONE` stripe (matches in meaning) | 11.5 / 10.7 / 10.6 / 12.9 / 8.1 |
| `B3` colored number | little color, the age border is well visible | the state is only in thin strokes | client and role colors | 12.5 / 6.7 / 9.0 / 5.2 / 5.1 |
| `B4` patterns | distinguishable without color | motley, the pattern barely visible at Fit | hatching competes with the `BLOCKED` corner | 10.1 / 8.5 / 9.8 / 9.9 / 6.7 |
| `B5` only the live one is lit | the open and `REJECTED` are visible at once | `DONE` and `CANCELLED` are close | the bright `IN_PROGRESS` fill — with a selected card (`UNCHECKED`) | 15.8 / 8.5 / 8.1 / 4.9 / 4.7 |

I recommend `B5`. In #13 57 of 59 tickets are `DONE`: muting them, the variant leaves noticeable the work, the deviations and the `BLOCKED` corners (there are nine in #13). Weak side: `CANCELLED` is told from `DONE` by the struck-through number and a darker background.

`BLOCKED` on a small card in all `B` — a yellow corner `#ffe14d` (at Fit about 7 px), regardless of the choice in A. `OUT_OF_SCOPE` is not shown on a small card: this is a proposal, so that at Fit there is one mark. The border stays only age: open tickets have it (14 px in canvas scale, about 1.6 px at Fit), closed ones do not.

### Readability of the number at Fit

Tree #13: canvas 3343×4458, tree area in a 1024×768 window — 909×558, Fit 11.4% (the board shows 11%). A 220×132 card becomes about 25×15 px.

| What is written | Font height at Fit | Readable |
|---|---|---|
| current card, `T0421` | about 1.4 px | no; by calculation from a scale of about 70% |
| small, `T0421` (62 px on canvas) | about 7 px | at the limit; confidently from 15% |
| small, `421` (90 px on canvas) | about 10 px | yes |

## INCONCLUSIVE

none

## FACTS

### Delivered

The page, two pictures and this report. Product code did not change.

For moving into Storybook (all in `DOCS/board/report-badges/index.html`; the class name equals the variant label):

| Variant | Source in the page | Colors |
|---|---|---|
| `A1` | `<span class="A1">`, inside `<i class="blk">`, `<i class="oos">` with SVG 16×16; rules `.A1 .blk`, `.A1 .oos` | `#ffc233`; `OUT_OF_SCOPE` opacity .4 |
| `A2` | same with `A2`; `oos` has a separate outline SVG | `#ff8a3d`; opacity .75 |
| `A3` | same with `A3`; SVG 21×15 with text | `#eef3f3` and `#b6c2c4`; opacity .85 |
| `A4` | same with `A4`; SVG `blk` and `oos` differ inside | `#e9e16a`; opacity .65 |
| `A5` | `<span class="A5">` in the upper right corner; `.A5.two` for two | `#ffe14d`; opacity .7 |

The icon on all ticket states is one color; `REJECTED` and `CANCELLED` mute it by card transparency.

Small card: `<div class="mini B5 [open]" data-st="…">`, rules `.mini.B5[data-st=…]`, corner `<svg class="bm">`. Background / number:

| Variant | `NEW` | `IN_PROGRESS` | `DONE` | `REJECTED` | `CANCELLED` |
|---|---|---|---|---|---|
| `B1` | `#e0f2fe` / `#10171a` | `--s-prog` / `#10171a` | `--s-done` / `#10171a` | `--s-rej` / `#10171a` | `#64748b` / `#ffffff` |
| `B2` (background / number; stripe) | `#2c3b45` / `#ffffff`; `#e0f2fe` | `#17425a` / `#ffffff`; `--s-prog` | `#1d463a` / `#ffffff`; `--s-done` | `#52222e` / `#ffffff`; `--s-rej` | `#2b3138` / `#c3ccd6`; `--s-canc` |
| `B3` | `--card` / `#e0f2fe` | `--card` / `--s-prog` | `--card` / `--s-done` | `--card` / `#ff6b81` | `#1d2226` / `#8592a4`, struck through |
| `B4` | `#2a3b47` / `#e0f2fe`, dots | `--s-prog` / `#10171a` | `#1d463a` / `#d9fff0` | `#7a2334` / `#ffffff`, hatching | `#1a1f23` / `#9aa6b6`, line |
| `B5` | `#e0f2fe` / `#10171a` | `--s-prog` / `#10171a` | `#213632` / `#9fd9c4` | `--s-rej` / `#10171a` | `#191e21` / `#7c8898`, struck through |

### ChecksRun

- `GET http://127.0.0.1:5180/api/board` (`D:\.DEV\cryptan-one-runtime\state.db`): 561 tickets, 1395 links; #13 — 57 `DONE`, 2 `CANCELLED`; there are no open tickets.
- I counted the report sections with my script by the rule from `T0152`: 548 reports found by names, `BLOCKED` filled in 45, `OUT_OF_SCOPE` in 125.
- Tree layout — `ticketLayout.ts` from `e0e5736`: canvas 3343×4458, 59 nodes, 76 links.
- Opened the board in my own tab at 1024×768, pressed Fit on #13: area 909×558, scale 11%. Closed the tab.
- Opened the page in the Browser panel: no console messages, no network requests; the page text has no `<script>`, `http(s)://`, `url(`.
- Pictures taken with Edge headless at device scale 1; looked through both, the labels are readable.
- Contrast — the WCAG formula, taking into account the transparency of icon and card, on the background `#1a2024`; for gradients the average color is taken.

### EvidenceAndArtifacts

- [Page with variants](../../../DOCS/board/report-badges/index.html): markup, CSS and SVG of all variants.
- Picture A (variants-a-badges.png): icons on kanban and tree cards, 8 state columns.
- Picture B (variants-b-states.png): five states, tree #13 at Fit as is and with substituted states, a row of scales.

## JUDGMENT

### LimitsOfAnalysis

- The cards on the page are simplified copies of the `e0e5736` styles: without client indicators, bottom chips of the tree and hover. The crowding of the top line with two icons and `REVIEWER` is not checked.
- Substituted: icons on `T0121` and `T0152`, a second icon on `T0438`; `IN_PROGRESS` — the lab ticket `T0152`; `NEW` `T0999` is invented; in the right tree in B — states are reassigned.
- Readability is my estimate from a headless Edge picture; not checked on the owner's monitor or at another DPI.
- I did not specially model color blindness. A selected, hovered and highlight-muted small card are not shown.
- The links on the trees are drawn with forward links in a calm color, as intended in `T0152`; arc labels are omitted.

### IssuesAndRisks

- A small card requires switching by scale; the threshold of about 70% is a `HYPOTHESIS`, it has to be tuned in Storybook. Otherwise at an intermediate scale the number of a normal card is again unreadable.
- The short number `421` differs from the notation `T0421` in tickets and reports; the full number stays in the tooltip, if that is done.

### FollowUp

- The owner chooses variant A, variant B and the look of the number by the two pictures.
- After the choice `LEAD` gives `CODER` the move into Storybook; there check the row with `REVIEWER` and the switching threshold.
