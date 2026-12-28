# `T0168` — Acceptance from the board: attachments in the note form

Role: `ANALYST`
Task: ``
SourceTicket: `MAIL/ANALYST/IN/T0168_20261223-0338_ANALYST_board-acceptance-attachments.md`

## Summary

Attachments are added to variant A: a new section at the end of the [variants page](../../../DOCS/board-acceptance/variants/index.html) and 11 PNG `att-*`.

Under the note field there is a strip with an `Attach file` button and the hint "Ctrl + V — paste a screenshot, or drag a file"; attachments are visible as thumbnails with a cross.

A returned task shows the note and the file paths in the description; the page needs nothing new for this, but the paths are not clickable and the pictures are not visible.

Proposed limits: up to 4 files, up to 5 MB each.

It is recommended not to send a picture without text: at least a short phrase is needed.

Risk: with attachments the header is tall, on a low full screen the send button will end up behind the scroll.

The mockups are static; pasting and dragging were not run in a live browser.

The owner's decisions are needed: limits, a picture without text, whether thumbnails in the description are needed.

Product code and live boards were not changed.

## FAILED

- In the first run the cut-off check counted one protruding element: the drag highlight went beyond the form by 4 px. The mockup is fixed, after reshooting — 0.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- **Form states** (at 1024):

| State | Behavior | Screenshot |
|---|---|---|
| Empty | a hint about pasting, `Attach file`, sending disabled | att-empty (att-empty-1024.png) |
| After pasting a screenshot | a thumbnail with a `Pasted` mark and a cross | att-pasted (att-pasted-1024.png) |
| Two pictures and a file | pictures as thumbnails, a file — by icon, name, size | att-three (att-three-1024.png) |
| Dragging | the whole form highlighted, `Drop to attach` | att-drag (att-drag-1024.png) |
| A big file, a fifth file | not attached, the reason in words, the rest stays | att-toobig (att-toobig-1024.png) |
| Sending | everything locked | att-sending (att-sending-1024.png) |
| Refusal (the state changed; does not fit into the description) | text and attachments kept | att-refused (att-refused-1024.png) |
| A picture without text | sending disabled, a request to add words | att-image-only (att-image-only-1024.png) |
| Full screen, 1920 | the form in the header | att-full (att-full-1920.png) |

- **A returned task** (att-returned (att-returned-1024.png), collapsed and expanded). The order in the description: `Returned <date> · N files`, the note text, one path per line, an empty line, the previous description. The collapsed three lines show the heading and the start of the note, the paths — after `Show more`. The description is output as plain text with line breaks ([TaskContent.tsx](../../../../gray-factory-mcp/board/src/components/TaskContent.tsx), `styles.css:161-162`), so no page changes are needed. The separate block in picture 8 from `T0167` is replaced by this; the previous picture is left on the page.
- **Beyond the simple look** (att-extra (att-extra-1024.png), not recommended in the first variant). To see the pictures, `TaskContent` must recognize paths in the text and take them through `/api/runtime-file`. The host serves only png, jpg, jpeg, gif, webp, svg ([RuntimeFileResolver.cs:9-17](../../../../gray-factory-mcp/src/GrayFactory.Board/RuntimeFileResolver.cs)).
- **Limits: up to 4 files, up to 5 MB (5 × 1 048 576 bytes) each.** Reasons:
  - by the plan attachments go in JSON, that is, in base64 (+1/3): 4 × 5 MB give about 28 million bytes, this is less than the standard Kestrel request body limit of 30 000 000 bytes ([documentation](https://learn.microsoft.com/en-us/dotnet/api/microsoft.aspnetcore.server.kestrel.core.kestrelserverlimits.maxrequestbodysize)); no host setting and separate total limit are needed, a margin of about 2 million bytes remains for text and names;
  - a 5 MB picture in base64 — about 7 MB, within the 10 MB per picture of the Claude API ([documentation](https://platform.claude.com/docs/en/build-with-claude/vision)). How the client with which the lead reads the file observes this is `UNCHECKED`;
  - 4 files fit into one row of thumbnails at 1024.
- **A picture without text: technically possible, I recommend not allowing it.** It is not always clear from a screenshot what is wrong and whether it should be the same or different, and the lead will not ask again until someone writes to it. The rule "a note is mandatory" stays one. The price is a few words. Alternative, if speed matters more to the owner: allow it when there is at least one picture.
- **What the browser gives on pasting and dragging:**
  - files from the clipboard are read in the `paste` handler through `clipboardData`, dragged ones — in `drop` through `dataTransfer.files` ([MDN, DataTransfer.files](https://developer.mozilla.org/en-US/docs/Web/API/DataTransfer/files));
  - `image/png` from the clipboard must be available in `paste` ([W3C Clipboard API](https://w3c.github.io/clipboard-apis/), section 6.4.1);
  - ordinary pasting of text into a `textarea` happens by itself until a handler cancels it ([MDN, paste](https://developer.mozilla.org/en-US/docs/Web/API/Element/paste_event));
  - for `drop` to work, `dragover` must be cancelled; otherwise the browser may open or download the file, and the draft will be lost. It must be cancelled on the whole window too ([MDN, File drag and drop](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API/File_drag_and_drop)).

## INCONCLUSIVE

- **The name of a pasted screenshot.** What name the browser gives is `UNCHECKED`; it is proposed that the page names it itself: `screenshot-1.png`.
- **A clipboard that has both text and a picture** (a copy from office programs). The behavior of specific programs is `UNCHECKED`. Proposal: if there is text — paste only the text; if not — attach the picture.

## FACTS

### Delivered

The section "Attachments to the note in variant A" in `DOCS/board-acceptance/variants/index.html` and 11 PNG: 10 at 1024, 1 at 1920. The interface is in English, the explanations in Russian.

For implementation on the page on top of `T0167`: handlers `paste`, `dragover`/`drop` (on the form and cancellation on the window), file choice, the list of attachments in the draft by task number, limit checks, reading into base64 for the request.

### ChecksRun

- Read the requirements, the plan, the `T0167` page, `RuntimeFileResolver.cs`, `BoardHost.cs`, `Markdown.tsx`.
- Headless Edge screenshots by the script `BUILD/T0168/shots.mjs`: at 1024 and 1920 page overflow 0, elements protruding by width 0. All 11 PNG were opened and looked through.
- The sums of the previous PNGs (`BUILD/T0168/png.before.sha`) matched: not changed.
- `git status --short` in `gray-factory-mcp` is empty, `HEAD` — `0a30a7f`; Edge processes with profile `BUILD/T0168` after the shooting 0. Live boards and `state.db` were not opened.

### EvidenceAndArtifacts

- [index.html](../../../DOCS/board-acceptance/variants/index.html) — the new section at the end; the `T0167` sections did not change.
- The screenshots are in the `CONCLUSIVE` table.

## JUDGMENT

### LimitsOfAnalysis

- The mockups are static: pasting, dragging, file choice and sending were not performed. The thumbnails are drawn schematically.
- Heights are taken from the mockup, not from the real board.

### IssuesAndRisks

- **Height in full screen.** The header with three attachments in the mockup is about 470 px (att-three (att-three-1024.png)), and in full screen it is limited to half the height with scrolling (`styles.css:178`). With a window height less than about 950 px the buttons will go behind the scroll. Cured by lifting the limit while the form is open, or with lower thumbnails.
- **Description limit of 2000 characters.** A path takes about 50 characters and more with a long name; notes accumulate, and after several returns the next one will not fit. The refusal message is drawn, but "shorten the note" will not always help: then old records take the space.
- Attachments live in page memory: a reload or closing the tab loses them.
- Dragging a folder was not checked and not drawn (`UNCHECKED`).

### FollowUp

The owner's decisions:

1. **Limits.** Recommendation: 4 files of 5 MB.
2. **A picture without text.** Recommendation: do not send, ask for a few words.
3. **Thumbnails in the description.** Recommendation: do not do them in the first variant, paths are enough.

For implementation: `LEAD` passes to `CODER` the risk of the height in full screen and cancelling `drop` on the whole window.
