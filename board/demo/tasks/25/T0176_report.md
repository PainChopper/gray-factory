# `T0176` — How pictures from a return look on the board

Role: `ANALYST`
Task: ``
SourceTicket: `MAIL/ANALYST/IN/T0176_20261223-0447_ANALYST_return-pictures-mockup.md`

## Summary

Both places are drawn: [the comparison page](../../../DOCS/return-pictures/index.html) and the PNGs next to it.

The task description: "now", variant 1 (the path became a link), variant 2 (thumbnails under the note). The recommendation is variant 1: only the page changes.

The ticket: a picture inserted as `![…](path)` is already shown by the board now (checked on an own board). No need to change the page and the host, one sentence in the lead rules is needed.

An ordinary link to a picture from a ticket takes you away from the board to a "not found" page (checked).

A path with spaces in `![…](…)` does not become a picture; the form `![…](<path>)` is needed.

A limitation of variant 1: with a note longer than one line the link in the collapsed description goes under `Show more`.

The owner's decisions are needed: variant 1 or 2; whether to allow an edit of `rules/lead.md`.

Product code, live boards and databases were not changed.

## FAILED

- The first run of the screenshot script broke off after a click on an ordinary link: the script did not withstand the browser's response and hid the original error. I fixed the error handling, the repeated run passed completely.
- The first shots of the ticket window at 1024 came out unusable: the window crop shifted, and the picture did not fit in height. The ticket example was shortened, the shot is taken of the whole browser window, the shots were redone.

## BLOCKED

none

## OUT_OF_SCOPE

- An ordinary relative link in the text of a ticket or report opens in the same tab at the board address and gives "not found", closing the board ([Markdown.tsx](../../../../gray-factory-mcp/board/src/components/Markdown.tsx), `MarkdownAnchor`). A link to a picture was checked; links to other files are `UNCHECKED`. Proposal: open links to pictures in a new tab through `/api/runtime-file`, show the other relative ones as text.

## CONCLUSIVE

- **What will have to be changed.**

| Variant | Page | Host | Lead rules |
|---|---|---|---|
| Description 1: path is a link | in `TaskContent` make the lines with picture paths links to `/api/runtime-file` | nothing | nothing |
| Description 2: thumbnails | in `TaskContent` parse the return record and draw a row of thumbnails instead of the picture paths | nothing | nothing |
| Ticket: picture is visible | nothing | nothing | one sentence: insert the owner's pictures as `![…](<path>)` |

- **For the description I recommend variant 1.** It is the smallest change, and the picture opens in one click. Variant 2 is worth choosing if it is important to the owner to see pictures without a click: then the task header is taller by about 80 px (according to the shots), and the page has to recognize the format of the return record.
- **For the ticket** a rule is enough. The current sentence in `rules/lead.md` ("link the owner's files in it") allows an ordinary link, and it does not work on the board. PDF and other non-pictures remain a path as text: the host does not serve them ([RuntimeFileResolver.cs](../../../../gray-factory-mcp/src/GrayFactory.Board/RuntimeFileResolver.cs)).
- **Angle brackets are mandatory for names with spaces.** On the name `…_Screen shot (2).png` the form without brackets is shown as raw text, with brackets — as a picture. A file chosen in the form keeps the spaces in its name ([ReviewAttachments.cs](../../../../gray-factory-mcp/src/GrayFactory.Board/ReviewAttachments.cs), `Clean`).

## INCONCLUSIVE

none

## FACTS

### Delivered

- [index.html](../../../DOCS/return-pictures/index.html): four cases of the description (one picture and three attachments, collapsed and expanded) in three views each, and the ticket "now" and "after".
- 19 PNGs there: 14 at 1024, 5 at 1920.
- Decisions for the owner: variant 1 or 2; whether to allow an edit of the lead rules; whether to leave the path next to the picture in the ticket (in the mockup it is left); for variant 2 — whether he agrees that picture paths are hidden on screen (in the description itself they remain).

### ChecksRun

- An own copy of the `BUILD/T0175/publish/` build on port 5193 with a trial database `BUILD/T0176/runtime/`; two returns were made through `/api/tasks/{id}/review`, the records in the description are real.
- The ticket window is the real board without changes: `![…](path)` gave a picture 1028 px wide with a link to `/api/runtime-file` in a new tab. The opening of a new tab by a click itself was not performed.
- A click on an ordinary link: the tab left the board to the error "This 127.0.0.1 page can't be found".
- "Now" in the description is the real board; variants 1 and 2 were obtained by replacing the DOM on the same page.
- Description shots at 1024 and 1920: horizontal overflow 0, cut-off elements 0, pictures loaded. The shots were viewed.
- The comparison page at 1024 and 1920: no overflow, 14 images loaded, links to PNGs lead to existing files. The beginning of the page was viewed on shots, the rest through separate PNGs.
- `git -C gray-factory-mcp status --short`: only ` M AGENTS.md`.
- Own board and Edge processes were stopped.

### EvidenceAndArtifacts

- [seed.py](../../../BUILD/T0176/seed.py), [shots.mjs](../../../BUILD/T0176/shots.mjs), [page.py](../../../BUILD/T0176/page.py) — the trial database, the shots and the page assembly.
- ticket-now (ticket-now-1024.png), ticket-after (ticket-after-1024.png) — the ticket window.

## JUDGMENT

### LimitsOfAnalysis

- Variants 1 and 2 are mockups: the behavior in React under board polling and width change is `UNCHECKED`.
- Only Edge without a window was checked; the sample is screenshots and a PDF stub, names like `screenshot-1.png`. Very tall or wide pictures in thumbnails and in the ticket are `UNCHECKED`.
- The ticket example was shortened to the `Inputs` section; in a real ticket the picture may end up below the edge of the window, and one has to scroll to it.

### IssuesAndRisks

- If the lead inserts an ordinary link, the owner will lose the open board on click.
- Variant 2 depends on the format of the return record: if it is changed, the thumbnails will disappear.

### FollowUp

- `LEAD`: show the owner the page and get two decisions; changes to the page and rules — as separate tickets on his command.
