# T0134 — publishing the React board

Role: `CODER`
Task: `Publish the board frontend from commit 4e0fa6f to both local boards.`
SourceTicket: `MAIL/CODER/IN/T0134_20261216-1809_CODER_publish-forest.md`

## Summary

The static files from the clean HEAD `4e0fa6f2936306f1142dcf964e51aa2b3a501228` were built and published to `D:/.DEV/gray-factory-core/board/wwwroot`. Ports 5180 and 5182 serve the named JS/CSS with HTTP 200.

## FAILED

- The first, mistaken command passed Vite the path `D:/ .DEV/...` with a space. It created index.html and two assets in `D:/.DEV` with a space. With LEAD's permission, I cross-checked the SHA-256 of all three files against `runtime/BUILD/T0133/vite` (they matched) and deleted only these files and their empty folders from the bottom up.

## BLOCKED

- None.

## OUT_OF_SCOPE

- None.

## IMPLEMENTED

- The regular build was run with `--outDir D:/.DEV/gray-factory-core/board/wwwroot --no-emptyOutDir`; the static files were published without cleaning the directory.

## FACTS

### Delivered

- The publication was checked on both local HTTP ports.

### Files

- Core wwwroot was updated by the regular build; the mistaken path was cleaned up after cross-checking the hashes.
- `runtime/MAIL/CODER/OUT/T0134_20261216-1809_CODER_publish-forest_report.md` — this report.

### ChecksRun

- Git status before the build was clean; HEAD matched the required commit.
- The links from the T0133 reference and from the published index.html match: `/assets/index-U1zbcCNT.js`, `/assets/index-CqKmUgTX.css`.
- Both resources on ports 5180 and 5182 were checked by HTTP GET and returned 200.
- The UI was not checked, per the task condition.

## JUDGMENT

### IssuesAndRisks

- The first, mistaken command affected only a separate directory with a space; my three files were deleted after checking that they were identical to the reference.

### FollowUp

- The owner checks the interface.

- At LEAD's request, the empty directories of the mistaken path were deleted from the bottom up: `board`, then `gray-factory-core`, then `D:\ .DEV`. Emptiness was checked immediately before deleting each directory. `Test-Path 'D:/ .DEV'` returned `False`.
