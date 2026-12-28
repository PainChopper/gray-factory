# `T0138` — Publishing the new task header to both boards

Role: `CODER`
Task:
SourceTicket: `MAIL/CODER/IN/T0138_20261216-1828_CODER_publish-task-header.md`

## Summary

The build `BUILD/T0137/vite/` is published to `D:/.DEV/gray-factory-core/board/wwwroot/`. The previous `index.html` is saved in `ARCHIVE/board-index-before-T0138.html`. Both boards (ports 5180 and 5182) serve the new page, which refers to `index-BcnvHSOs.js` and `index-ZfZMWbQj.css`, both files are served with HTTP 200 and a size matching the source. The previous files in `wwwroot/assets/` and the old `index.html.br` / `index.html.gz` were not deleted.

## FAILED

- none

## BLOCKED

- none

## OUT_OF_SCOPE

- none

## IMPLEMENTED

- The current `wwwroot/index.html` is saved to `RUNTIME_ROOT/ARCHIVE/board-index-before-T0138.html` (matches the original byte for byte).
- Two new files are copied to `wwwroot/assets/`: `index-BcnvHSOs.js`, `index-ZfZMWbQj.css` (assets first, then index.html).
- `index.html` is copied from `BUILD/T0137/vite/` to `wwwroot/index.html` (matches the source byte for byte).
- The check is done: the page is served with the new links on both boards, the files are served with HTTP 200.

## FACTS

### Delivered

- The published board page: `D:/.DEV/gray-factory-core/board/wwwroot/index.html`.
- The archive of the previous page: `runtime/ARCHIVE/board-index-before-T0138.html`.

### Files

- `D:/.DEV/gray-factory-core/board/wwwroot/index.html` — replaced (the new version from T0137).
- `D:/.DEV/gray-factory-core/board/wwwroot/assets/index-BcnvHSOs.js` — created, 445914 bytes.
- `D:/.DEV/gray-factory-core/board/wwwroot/assets/index-ZfZMWbQj.css` — created, 26236 bytes.
- `runtime/ARCHIVE/board-index-before-T0138.html` — created (a copy of the previous index.html).
- Not changed and not deleted: other files of `wwwroot/assets/` (including `index-BrjfQZA9.js`, `index-CtEespIJ.css`, `index-CqKmUgTX.css`, `index-U1zbcCNT.js` and their `.br`/`.gz`), `wwwroot/index.html.br`, `wwwroot/index.html.gz`.

### ChecksRun

- `curl http://127.0.0.1:5180/` and `curl http://127.0.0.1:5182/` — both responses have links to `index-BcnvHSOs.js` and `index-ZfZMWbQj.css`. Matches the expected.
- `curl --compressed` on both ports — the same links to the new files. The old `index.html.br` / `index.html.gz` were not served (expected).
- `curl` `assets/index-BcnvHSOs.js` on both ports — HTTP 200, 445914 bytes (matches the local size).
- `curl` `assets/index-ZfZMWbQj.css` on both ports — HTTP 200, 26236 bytes (matches the local size).
- Byte-for-byte comparison: `BUILD/T0137/vite/index.html` and `wwwroot/index.html` are identical; the archive and the previous `index.html` are identical.
- The board processes were not stopped and not started; no restart was done.

## JUDGMENT

### IssuesAndRisks

- The visual look of the page was not checked: per the ticket this is the owner's area.

### FollowUp

- The owner checks the look of the page on boards 5180 and 5182. If a rollback is needed, restore `wwwroot/index.html` from `ARCHIVE/board-index-before-T0138.html`.
