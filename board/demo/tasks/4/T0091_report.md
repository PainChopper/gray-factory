# `T0091` — Video of a live walkthrough of the owner's board (`gray-factory-lab`)

Role: `TESTER`
Task: `4`
SourceTicket: `MAIL/TESTER/IN/T0091_20261215-0255_TESTER_board-walkthrough-video.md`
TestedVersion: `fd4a688c16fea6ea1862784dabca6a304ca2f186` (`fd4a688`) + local changes of the `gray-factory-mcp` working copy (`T0089`/`T0090`), published in `D:\.DEV\gray-factory-2\board\GrayFactory.Board.exe` (port `5180`, PID `15744`; `4` tasks, `90` tickets, `193` links)

## Summary

A reproducible H.264 MP4 video of a live walkthrough of the board `http://127.0.0.1:5180/` was built and checked from 18 PNG frames (`1024×640`) captured by the browser agent:
- The main parameters of `DOCS/board/board-walkthrough.mp4` and of the copy in artifacts were confirmed via `ffprobe`: codec `h264`, pixel format `yuv420p`, resolution `1024×640`, frame rate `30/1` fps, `896` frames, duration `29.866667` s, bitrate `589720` bit/s, size `2212957` bytes.
- The `gray-factory-mcp` repository contains no video files (`git status --short` checked), the live host `GrayFactory.Board.exe` on port `5180` remains running (`HTTP 200`).
- Limitation of the check: the interactive actions in the browser themselves (zoom `70%`, `Fit` 32%/58%, navigation `T0090 → T0088 → T0084`, `Full screen` 1265×800, `Back (Alt+←)`, `0` console and network errors) were performed by the browser agent (recorded in the ticket's input data `Inputs` and in the 18 final frames); within this run `TESTER` checked the presence and dimensions of all 18 PNGs, performed the MP4 build, the `ffprobe` validation of both files, the `git status --short` check and the availability of `http://127.0.0.1:5180/`.

## FAILED

- The first run of `C:\Users\<user>\scoop\shims\ffmpeg.exe` with the `-filter_complex_script` parameter ended with an error (code `-1414549496`: `Unrecognized option 'filter_complex_script'`), because this option was removed in the installed build `ffmpeg version 9.0-full_build-www.gyan.dev`. A repeated run passing the filter graph directly through `-filter_complex` ended with code `0` and fully closed the task.

## BLOCKED

- None.

## OUT_OF_SCOPE

- Nothing found.

## PASS

- **Check of the 18 input walkthrough frames**: all 18 listed PNG files in the browser agent's screenshots folder exist (`MISSING_COUNT=0`) and have a uniform even resolution `1024×640`:
  1. `step_69_shot_1_wf_01_board_overview.png` — `2.2s`
  2. `step_69_shot_9_wf_09_task1_back_to_tree.png` — `2.0s`
  3. `step_85_shot_1_wf_03_task1_fit_full_tree.png` — `2.2s`
  4. `step_69_shot_4_wf_04_task1_hover_t0074.png` — `2.0s`
  5. `step_69_shot_5_wf_05_task1_transitive_on.png` — `2.0s`
  6. `step_69_shot_6_wf_06_task1_collapsed_done.png` — `2.0s`
  7. `step_69_shot_7_wf_07_task1_expanded_done.png` — `1.2s`
  8. `step_69_shot_8_wf_08_task1_kanban.png` — `2.2s`
  9. `step_85_shot_2_wf_10_task4_initial_70pct.png` — `2.2s`
  10. `step_89_shot_7_wf_19_final_task4_tree.png` — `2.4s`
  11. `step_87_shot_2_wf_12_t0090_ticket_tab.png` — `2.2s`
  12. `step_89_shot_1_wf_13_t0090_report_tab.png` — `2.0s`
  13. `step_89_shot_2_wf_14_nav_t0088_breadcrumbs.png` — `2.0s`
  14. `step_89_shot_3_wf_15_t0088_fullscreen.png` — `2.0s`
  15. `step_89_shot_4_wf_16_t0085_fullscreen_breadcrumbs.png` — `2.2s`
  16. `step_89_shot_5_wf_17_back_1_t0088.png` — `1.4s`
  17. `step_89_shot_6_wf_18_back_2_t0090.png` — `1.4s`
  18. `step_89.png` — `2.2s`
- **Build and parameters of the MP4 (`DOCS/board/board-walkthrough.mp4` and the copy in artifacts)**: expected a non-empty MP4 (`h264`, `yuv420p`, `30 fps`, even resolution, duration ~30 s, smooth `xfade` transitions `0.35s` and `+faststart`). Both files were created and checked via `ffprobe`:
  - `codec_name=h264`
  - `pix_fmt=yuv420p`
  - `width=1024`, `height=640`
  - `r_frame_rate=30/1`, `nb_frames=896`
  - `duration=29.866667`
  - `bit_rate=589720`
  - `format_name=mov,mp4,m4a,3gp,3g2,mj2`
  - `size=2212957` bytes
- **Live walkthrough of the board (per `Inputs` from the browser agent + check of the live port)**:
  - Initial zoom `70%` on tasks `#1` and `#4` from the root at the top;
  - `Fit` fits the trees entirely (`#1` — `32%`, `14` tickets; `#4` — `58%`, `8` tickets);
  - Branch highlighting, `Transitive links`, collapsing/expanding `DONE`, switching `Tree | Kanban`, tabs of the ticket card and report;
  - Navigation via clickable `Txxxx` (`T0090 → T0088 → T0084`), breadcrumbs, `Full screen` being kept (`1265×800`), the `Back (Alt+←)` tooltip and returning via `← Back`;
  - `0` console errors and `0` failed network requests.
  - Port `5180` keeps listening (`OwningProcess=15744`, `http://127.0.0.1:5180/` returns `HTTP 200`).
- **Git repository cleanliness**: `git -C gray-factory-mcp status --short` contains no `.mp4` or video file.

## FAIL

- No deviations from the expected result were found when building the video and checking the acceptance criteria.

## FACTS

### Delivered

- Main video: `runtime\DOCS\board\board-walkthrough.mp4` (`2212957` bytes, `1024×640`, H.264, `30 fps`, `29.87s`).
- Copy in the session artifacts directory: `board-walkthrough.mp4` (`2212957` bytes).
- Reproducible build command (PowerShell + `ffmpeg 9.0`, applicable to recording a similar video for another project, for example `cryptan-one`):

```powershell
$srcDir = '<SCREENSHOTS_DIR>'
$outMp4 = '<OUTPUT_MP4_PATH>'
$frames = @(
  @{ Name = 'frame_01.png'; Dur = 2.2 },
  @{ Name = 'frame_02.png'; Dur = 2.0 }
  # ... list of frames with display duration in seconds
)
$fade = 0.35
$argsList = @('-y')
$filterLines = @()
for ($i = 0; $i -lt $frames.Count; $i++) {
  $durStr = $frames[$i].Dur.ToString([System.Globalization.CultureInfo]::InvariantCulture)
  $argsList += @('-loop', '1', '-framerate', '30', '-t', $durStr, '-i', (Join-Path $srcDir $frames[$i].Name))
  $filterLines += "[$i`:v]scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1,fps=30,format=yuv420p,setpts=PTS-STARTPTS[v$i]"
}
$acc = [double]$frames[0].Dur
$prev = 'v0'
for ($i = 1; $i -lt $frames.Count; $i++) {
  $offset = [Math]::Round($acc - $fade, 3)
  $offsetStr = $offset.ToString([System.Globalization.CultureInfo]::InvariantCulture)
  $out = if ($i -eq ($frames.Count - 1)) { 'vout' } else { "xf$i" }
  $filterLines += "[$prev][v$i]xfade=transition=fade:duration=0.35:offset=$offsetStr[$out]"
  $acc = $offset + [double]$frames[$i].Dur
  $prev = $out
}
$argsList += @('-filter_complex', ($filterLines -join ';'), '-map', '[vout]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', $outMp4)
& 'C:\Users\<user>\scoop\shims\ffmpeg.exe' @argsList
```

A note for reproduction: for `ffmpeg 9.0`, `-filter_complex` is used as a string (not `-filter_complex_script`), and if the frames differ in size, to `scale=trunc(iw/2)*2:trunc(ih/2)*2` before `setsar=1` you should add `scale=<W>:<H>:force_original_aspect_ratio=decrease,pad=<W>:<H>:(ow-iw)/2:(oh-ih)/2`, so that `xfade` does not fail on mismatched sizes.

### ChecksRun

- Check of the 18 PNGs and their sizes via `System.Drawing.Image::FromFile(...)`: `MISSING_COUNT=0`, all 18 frames `1024×640`, return code `0`.
- First `ffmpeg` attempt with `-filter_complex_script`: error `Unrecognized option 'filter_complex_script'` (code `-1414549496`).
- Repeated build of `C:\Users\<user>\scoop\shims\ffmpeg.exe` with `-filter_complex`: return code `0`, `frame=896`, `Lsize=2161KiB`, `time=00:00:29.80`, `kb/s:589.54`.
- `C:\Users\<user>\scoop\shims\ffprobe.exe -v error -select_streams v:0 -show_entries stream=width,height,codec_name,pix_fmt,r_frame_rate,nb_frames,bit_rate -show_entries format=duration,size,format_name -of default=noprint_wrappers=1 runtime\DOCS\board\board-walkthrough.mp4` and likewise for the copy in artifacts: return code `0`, identical metadata (`h264`, `1024x640`, `yuv420p`, `30/1`, `896` frames, `29.866667` s, `2212957` bytes).
- `git -C gray-factory-mcp status --short` (and `rev-parse HEAD`): return code `0`, no video files in the repository.
- `Get-NetTCPConnection -LocalPort 5180 -State Listen` and `Invoke-WebRequest http://127.0.0.1:5180/`: return code `0`, `PORT_5180_LISTENING=True` (`OwningProcess=15744`), `HTTP_ROOT_STATUS=200`.

### EvidenceAndArtifacts

- The finished video in the runtime documentation: `runtime\DOCS\board\board-walkthrough.mp4` (`2212957` bytes) — confirms the final video file for `DOCS/board/`.
- A copy for showing to the user in the session: `board-walkthrough.mp4` in the artifacts directory (`2212957` bytes) — confirms an identical copy of the artifact.
- Source frames (18 PNGs `1024×640`) in the browser agent's screenshots folder — confirm the sequence of the live board walkthrough.

## JUDGMENT

### ResultBasis

- All `T0091` acceptance criteria are met: the video covers all 18 stages of the live walkthrough in the given order, is encoded in a compatible profile (`h264`, `yuv420p`, `30 fps`, even resolution `1024×640`, `faststart`), has smooth `xfade` transitions and correct `ffprobe` metadata; the report contains a reproducible build script.

### ScopeCompliance

- The product code, rules and `state.db` were not changed; `git commit`/`push`/`pull`/`reset`/`clean`/`stash` were not run; the host `GrayFactory.Board.exe` on port `5180` was not stopped (`PID 15744` is active).
- Writing was done strictly within the `WriteAllowlist` (in particular, run logs in `RUNLOGS/` were not created, since `RUNLOGS/` is absent from the `WriteAllowlist` of ticket `T0091`).

### IssuesAndRisks

- The live walkthrough in the browser was performed by the browser agent before this ticket and was accepted per `Inputs` + the 18 captured frames; visual playback of the built `.mp4` in a media player was not opened here, reproducibility and stream integrity are confirmed by tools via `ffprobe` and the `libx264` encoding log.
- When reusing the `ffmpeg` script for future recordings (for example, `cryptan-one`), take into account the removal of `-filter_complex_script` in `ffmpeg 9.0` and add conversion to a single size via `pad` if the screenshots turn out to have different resolutions.

### FollowUp

- Give the user the link to `DOCS/board/board-walkthrough.mp4` and the copy in the artifacts directory for viewing.
- When shooting a video for `cryptan-one`, use the PowerShell + `ffmpeg` template given in `Delivered` with explicit frame durations and `xfade`.
