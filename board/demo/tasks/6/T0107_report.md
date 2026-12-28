# `T0107` — Implementation of client and session indicators on the board frontend (Variant D, Quiet monochrome)

Role: `CODER`
Task: `6`
SourceTicket: `MAIL/CODER/IN/T0107_20261215-1833_CODER_board-client-badges-ui.md`

## Summary

- Updated the board frontend model (`BoardTask` and `BoardTicket` in `board/src/model.ts`) according to the `T0106` JSON contract, along with the test and Storybook fixtures (`board/src/model.test.ts`, `board/src/sample.ts`).
- Moved the pure logic of resolving clients and session chains, with no React dependencies, into `board/src/clientActivity.ts` and covered it with 9 permanent `node --test` tests in `board/src/clientActivity.test.ts`.
- Implemented the components `ClientIcon.tsx` (4 vector SVG icons from the reference mockup `DOCS/board/client-badges/index.html`), `ClientIndicator.tsx` (Variant D, Quiet monochrome, a micro-dot for a client/session change, a portal tooltip in `document.body`) and `ClientTrail.tsx` (colored chain of steps and a fallback for legacy `claimedInSessionId`).
- Integrated the indicators into all board surfaces (`TaskCard.tsx`, `TicketCard.tsx` for `RoleBox`, `TicketTreeView.tsx`, `KanbanCard.tsx`, `TaskDetail.tsx`, `TicketDialog.tsx`) and added Deep Sea styles to `board/src/styles.css` without adding a filter to the board header and without adding npm/NuGet packages.
- Added a Storybook story gallery `board/src/components/ClientIndicators.stories.tsx`.
- After the final fix all 5 checks finished successfully: `npm test` (38/38), `npm run typecheck` (0 errors), `npm run build` (0 errors), `npm run build-storybook` (0 errors) and `dotnet test` (505/505 in `Release`); the `T0106` backend, `package-lock.json`, external directories and live `state.db` files were not affected.
- Risk (`UNCHECKED`): visual verification of contrast, the hover tooltip and positioning in a real browser and on live board snapshots remains with `TESTER` / the owner (pure logic, TypeScript types, the Vite build and the Storybook build were checked automatically).

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

none

## IMPLEMENTED

- **Model and fixtures (`board/src/model.ts`, `board/src/model.test.ts`, `board/src/sample.ts`):**
  - `BoardTask` got `createdByClient`, `createdInSessionId`, `claimedByClient`, `lastMovedByClient`, `lastMovedInSessionId` (`string | null`), `BoardTicket` got `createdByClient`, `createdInSessionId`, `lastMovedByClient`, `lastMovedInSessionId` (`string | null`), exactly matching `BoardTask.cs` and `BoardTicket.cs`.
  - Updated the fixture factories `laneTask` (`model.test.ts`), `task` and `ticket` (`sample.ts`).
- **Pure logic module (`board/src/clientActivity.ts`) and tests (`board/src/clientActivity.test.ts`):**
  - Implemented `shortSession`, `normalizeClientSlug`, `getClientMeta` (known `claude-code` → `Claude Code` / `cc`, `antigravity` → `Antigravity` / `ag`, `codex` → `Codex` / `cx`, an unknown non-empty slug → key `unknown`, the original slug as the name and a 2-letter prefix by segments), `resolveTaskClientActivity`, `resolveTicketClientActivity`, `hasClientActivity`, `formatClientActivityAriaLabel`.
  - `resolveTaskClientActivity` and `resolveTicketClientActivity` compute `leadClient`, `handoffClient`, `hasSessionSwitch`, a `steps` array deduplicated over consecutive `(client, session)` (`Created` / `Claimed` / `Moved` with 8-character hashes) and `legacySession` for old tasks with only `claimedInSessionId`.
  - All 7 required scenarios are covered in `board/src/clientActivity.test.ts` (9 tests).
- **Icons, indicator and chain (`board/src/components/ClientIcon.tsx`, `ClientIndicator.tsx`, `ClientTrail.tsx`):**
  - `ClientIcon.tsx`: 4 SVG icons `viewBox="0 0 20 20"` (`claude-code` 8-ray sunburst `#e68867`/`#f8b89f`, `antigravity` floating `Λ` arch `#7aa8ff`/`#bfd6ff`, `codex` 6-petal knot `#dce6f0`, `unknown` dashed terminal `>_` `#94a3b8`/`#cbd5e1`); renders `null` for a `null` / empty slug.
  - `ClientIndicator.tsx`: renders `null` when `leadClient === null`; by default shows one icon of the lead client in Quiet monochrome mode with the brand color revealed on `:hover`/`:focus-visible`, a micro-dot `.cli-pip` (`8px` for a client change, `7px` `.is-sess` for different sessions of one client), a clear `aria-label` and a portal tooltip in `document.body` (`position: fixed`, `z-index: 200`) that closes when the cursor leaves, focus is lost, on click, scroll or `Esc` and does not intercept the click on the card.
  - `ClientTrail.tsx`: a colored chain of step badges with 8-character session prefixes for the `TaskDetail` and `TicketDialog` headers, or a compact `Claimed session <8hex>` badge for legacy tasks with only `claimedInSessionId`, or `null` when there is no data.
- **Integration and styles (`TaskCard.tsx`, `TicketCard.tsx`, `TicketTreeView.tsx`, `KanbanCard.tsx`, `TaskDetail.tsx`, `TicketDialog.tsx`, `styles.css`):**
  - `TaskCard.tsx`: `<ClientIndicator size={14} />` built into `.card-top` on the right.
  - `TicketCard.tsx` (open ticket row in `RoleBox.tsx`): `<ClientIndicator size={13} />` built in after `StatePill`.
  - `TicketTreeView.tsx`: `<ClientIndicator size={14} />` built into `.task-root` on the right in `.tr-top`; in the `220×132` ticket cards an `.n-foot` with `<ClientIndicator size={13} />` is built into the bottom right corner without changing `.n-top` or the `132px` height.
  - `KanbanCard.tsx`: `<ClientIndicator size={13} />` built into `.card-meta` on the right; for closed tickets with a client a compact bottom row `.card-meta-compact` was added.
  - `TaskDetail.tsx`: removed the raw line `taken by session ...`, added `<ClientTrail />` under the metadata in the header.
  - `TicketDialog.tsx`: under the `.dlg-head` header (before `.rel-strip` and the `Ticket` / `Report` tabs) a `.dlg-cli-strip` strip with `<ClientTrail />` was added when there is a client or session.
  - `styles.css`: added tokens and `.cli-*` styles (monochrome by default, color reveal on hover, `.card.sel` contrast — `#d6efec`/`#ffffff` at rest and the brand color on a dark backing on hover/focus, `.cli-pip` outlined to match the card background, `.cli-trail`, `.dlg-cli-strip`, `.cli-tooltip`) without changing `laneWidth`, `Full screen` or the tree layout.
- **Storybook (`board/src/components/ClientIndicators.stories.tsx`):**
  - Added the story group `Board/ClientIndicators`: `IconGallery` (all 4 icons + `null`, mono and color, `card` / `DONE` / `.card.sel`, cross-check with `StateIcon` and `RolePlate`), `TaskCards`, `TreeAndRoleAndKanban`, `TaskDetailChain`, `TicketDialogHeader`.

## FACTS

### Delivered

- Pure logic module and unit tests: [clientActivity.ts](../../../gray-factory-mcp/board/src/clientActivity.ts), [clientActivity.test.ts](../../../gray-factory-mcp/board/src/clientActivity.test.ts).
- Client indicator components and Storybook stories: [ClientIcon.tsx](../../../gray-factory-mcp/board/src/components/ClientIcon.tsx), [ClientIndicator.tsx](../../../gray-factory-mcp/board/src/components/ClientIndicator.tsx), [ClientTrail.tsx](../../../gray-factory-mcp/board/src/components/ClientTrail.tsx), [ClientIndicators.stories.tsx](../../../gray-factory-mcp/board/src/components/ClientIndicators.stories.tsx).
- Integration on all board surfaces and Deep Sea styles: [model.ts](../../../gray-factory-mcp/board/src/model.ts), [TaskCard.tsx](../../../gray-factory-mcp/board/src/components/TaskCard.tsx), [TicketCard.tsx](../../../gray-factory-mcp/board/src/components/TicketCard.tsx), [TicketTreeView.tsx](../../../gray-factory-mcp/board/src/components/TicketTreeView.tsx), [KanbanCard.tsx](../../../gray-factory-mcp/board/src/components/KanbanCard.tsx), [TaskDetail.tsx](../../../gray-factory-mcp/board/src/components/TaskDetail.tsx), [TicketDialog.tsx](../../../gray-factory-mcp/board/src/components/TicketDialog.tsx), [styles.css](../../../gray-factory-mcp/board/src/styles.css).

### Files

- `board/src/model.ts` — changed: added the `T0106` client and session fields to `BoardTask` and `BoardTicket`.
- `board/src/model.test.ts` — changed: updated the `laneTask` factory for the new `BoardTask` fields.
- `board/src/sample.ts` — changed: updated the `task` and `ticket` factories for the new fields (`null` by default).
- `board/src/clientActivity.ts` — created: client dictionary, slug normalization, `shortSession`, `resolveTaskClientActivity`, `resolveTicketClientActivity`, helper functions.
- `board/src/clientActivity.test.ts` — created: 9 permanent unit tests (`node --test`).
- `board/src/components/ClientIcon.tsx` — created: 4 vector SVG client icons.
- `board/src/components/ClientIndicator.tsx` — created: Variant D indicator in Quiet monochrome with a portal tooltip.
- `board/src/components/ClientTrail.tsx` — created: colored chain of client and session steps for headers.
- `board/src/components/TaskCard.tsx` — changed: added `<ClientIndicator size={14} />` to `.card-top`.
- `board/src/components/TicketCard.tsx` — changed: added `<ClientIndicator size={13} />` to the open ticket row of `RoleBox`.
- `board/src/components/TicketTreeView.tsx` — changed: added `<ClientIndicator size={14} />` to `.task-root` and `.n-foot` with `<ClientIndicator size={13} />` in ticket nodes.
- `board/src/components/KanbanCard.tsx` — changed: added `<ClientIndicator size={13} />` to `.card-meta` (with a compact bottom row for closed tickets with a client).
- `board/src/components/TaskDetail.tsx` — changed: removed the `taken by session ...` text, added `<ClientTrail />`.
- `board/src/components/TicketDialog.tsx` — changed: added a `.dlg-cli-strip` strip with `<ClientTrail />` under the dialog header.
- `board/src/styles.css` — changed: added the `--c-*` palette, `.cli-*`, `.n-foot`, `.dlg-cli-strip`, `.cli-tooltip` styles.
- `board/src/components/ClientIndicators.stories.tsx` — created: icon gallery, task cards, tree/roles/kanban, `TaskDetail` and `TicketDialog`.

### ChecksRun

1. **JS/TS unit tests (`npm --prefix gray-factory-mcp\board test`, Node.js `v24.21.0`):**
   - Preliminary run after adding `clientActivity.test.ts` before creating `clientActivity.ts`: the 29 old ones passed, 1 failed (`ERR_MODULE_NOT_FOUND` for `clientActivity.ts`).
   - Run after the final fix: `38/38` passed (`29` existing + `9` new in `src/clientActivity.test.ts`), `0` failed, `0` skipped, exit code `0`.
2. **Type check (`npm --prefix gray-factory-mcp\board run typecheck`):**
   - The first run caught an unused import `resolveTicketClientActivity` (`TS6133`) in `ClientIndicators.stories.tsx`; the import was removed.
   - Rerun after the final fix: `0` errors (`tsc --noEmit`), exit code `0`.
3. **Production build of the board (`npm --prefix gray-factory-mcp\board run build`):**
   - After the final fix: `tsc --noEmit && vite build` finished without errors (`292 modules transformed`, output in `src/GrayFactory.Board/wwwroot/`), exit code `0`.
4. **Storybook build (`npm --prefix gray-factory-mcp\board run build-storybook`):**
   - After the final fix: Storybook `11.0.5` (`341 modules transformed`) built `board/storybook-static` without errors, exit code `0`.
5. **.NET solution tests (`$env:NUGET_PACKAGES = "runtime/BUILD/nuget/"; dotnet test gray-factory-mcp\GrayFactory.Mcp.slnx -c Release`):**
   - After the final fix: `505/505` passed (`29` `GrayFactory.Mcp.Hook.Tests`, `44` `GrayFactory.AntiGravityHook.Tests`, `106` `GrayFactory.Board.Tests`, `90` `GrayFactory.Mcp.Server.Tests`, `236` `GrayFactory.Tracking.Tests`), `0` failed, `0` skipped, exit code `0`.
6. **Working copy check (`git -C gray-factory-mcp status -s`):**
   - Confirmed there are no changes in `board/package.json`, `board/package-lock.json`, `hooks/`, `plugins/` and no new edits in `src/` and `tests/` on top of the `T0106` backend already in the working copy (except the `vite build` output in `src/GrayFactory.Board/wwwroot/`, ignored by `.gitignore`).

## JUDGMENT

### IssuesAndRisks

- **`UNCHECKED` — visual rendering and interactive behavior in a live browser:** automated checks covered the `clientActivity.ts` logic, strict TypeScript typing and the Vite/Storybook build, but actual rendering in a browser (positioning of the fixed tooltip at window edges and inside the scalable `TicketTreeView`, visual hover contrast on `.card.sel`, fitting into `220×132` with long names and many chips) was not opened in a headless/desktop browser at this step and requires acceptance by `TESTER` / the owner.
- All interfaces and rules of the `T0106` contract and the `T0104` mockup were followed without widening the scope of work.

### FollowUp

- `LEAD` / `TESTER`: perform a visual and smoke check of the built board and the `Board/ClientIndicators` stories in Storybook (check contrast on a regular card, `DONE` and `.card.sel`, color reveal on hover, the portal tooltip with 8-character prefixes inside `lane-body` and the scalable `TicketTreeView`, no regressions on `50%`/`80%`, `Full screen`, `Tree | Kanban` and `null` data).
