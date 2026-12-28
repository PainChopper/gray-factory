# `T0016` — Repeat check of `--continue` in Claude Code CLI

Role: `TESTER`
Task: ``
SourceTicket: `MAIL/TESTER/IN/T0016_20261212-1909_TESTER_continue.md`
TestedVersion: `No Git. Claude Code CLI 2.1.346 (claude.exe), model claude-haiku-5-5; probe — the EXE from T0012 (BUILD/probe, 2026-12-12 18:38); project sandbox/A (.mcp.json per T0014)`

## Summary

- Three repeats were carried out (a new session `Cn` with one probe call, immediately `--continue` with one call) and a control pair (`--continue` without probe, then `--resume <id>` with probe). All 8 runs strictly sequential, there were no other runs in `sandbox/A`. All finished with code 0.
- In 3 of 3 repeats the `claudeCodeSessionId` hash after `--continue` diverged from the continued session: the hash is not equal to the SHA-256 of the `session_id` of session `Cn` and did not match the SHA-256 of any uuid-like identifier occurring in the stream-json stream of that run (all such values were checked, not only the `session_id` fields). That is, the divergence reproduces consistently (3/3, plus 1/1 in T0015).
- In all `--continue` runs the `session_id` in all events is one and the same (the continued session), it is the same in `init` and in `result`. There are no other `session_id`s in the stream, so the hypothesis "hash = some other `session_id` from the stream" is rejected; the hash matched nothing from the stream.
- The hash after `--continue` is different every time (`056a8693801a`, `279b957fe544`, `6777eb6706e7`), the probe process is new every time (different PID and `instanceId`). This agrees with the T0008 hypothesis (probe receives the startup ID of the CLI process before the switch to the continued session; a new ID for every run), but the startup ID itself is not visible in the stream, so the cause remains `HYPOTHESIS`/`UNCHECKED`.
- Control: after `--continue` without probe (session `C3`), an explicit `--resume <id C3>` with probe returned the hash `b05a04cdc8ec` — the same as for the original new session `C3`, and equal to the SHA-256 of its `session_id`. The match is restored.
- Conclusion: the hash from probe with `--continue` does not identify the continued session and does not reproduce; with a new session and with `--resume <id>` it corresponds to `session_id`. For auto-binding, `--continue` cannot be considered a reliable path.
- The T0015 conditions were observed: full path to `claude.exe`, environment without `CLAUDE*`/`ANTHROPIC*`, `--model haiku`, only `mcp__probe__probe`, 240 s timeout per run. Raw session IDs are not in the report or the log.

## FAILED

none

## BLOCKED

none

## OUT_OF_SCOPE

- The labels in the log (`S8`, `S28`, `S45`…) number all uuid-like values in the streams, so the numbers are large and not consecutive. For sessions `C1`, `C2`, `C3` these are labels `S8`, `S28`, `S45` respectively. This is a peculiarity of my script.
- The decision for P1 (what to do with `--continue`: explicit binding, documenting it, or reading another ID source) is for LEAD and the owner.

## PASS

Conditions: `claude -p --output-format stream-json --verbose --model haiku --allowedTools mcp__probe__probe [--continue | --resume <id>]`, directory `sandbox/A`, prompt via stdin ("call `mcp__probe__probe` once, answer `done`"; for the control — "answer `ok`"). Log: `RUNLOGS/T0016_20261212-1935_TESTER_cli_log.txt` (hereafter "the log", sections `=== RUN <name>`).

- New sessions `C1`, `C2`, `C3`: the hash of each equals the SHA-256 of its own `session_id` (`26c8fbc3bed2`, `e021def76bde`, `b05a04cdc8ec`); the `session_id` in `init` and `result` is the same. PASS (the T0015 expectation is confirmed).
- Control `--continue` without probe: `C3` was continued, `session_id` in `init` and `result` = `C3`, answer `ok`, no probe call. PASS.
- Control `--resume <id C3>` with probe: `session_id` = `C3`, hash `b05a04cdc8ec` equals the hash of the original `C3` and the SHA-256 of `session_id`; the process is new (PID 36824, `instanceId` `eab9e64b`). PASS (the match after an explicit `--resume <id>` is restored).

## FAIL

- `--continue`, repeat 1 (`C1`): expected the hash to equal the SHA-256 of the `session_id` of the continued session `C1` (`26c8fbc3bed2`). Actual: hash `056a8693801a`; no matches with any uuid-like value of the stream; `session_id` in all events = `C1`, the same in `init` and `result`; a new process (PID 48736, `instanceId` `27b9f3c4`). FAIL.
- `--continue`, repeat 2 (`C2`): hash `279b957fe544` instead of `e021def76bde`; no matches; PID 5212, `instanceId` `8a9c64d7`. FAIL.
- `--continue`, repeat 3 (`C3`): hash `6777eb6706e7` instead of `b05a04cdc8ec`; no matches; PID 4656, `instanceId` `61237bf8`. FAIL.
- Divergences: 3 of 3; counting T0015, 4 of 4 `--continue` runs with a probe call. Not once did the hash match either the continued session or another identifier from the stream.

## FACTS

### Delivered

- `BUILD/tester/t0016_run.py` (uses `t0015_lib.py`); `BUILD/tester/t0016_state.json` — a file with raw session IDs and results (only in `BUILD/tester/`, it did not get into the log or the report).

### ChecksRun

`C:\Python314\python.exe -I runtime/BUILD/tester/t0016_run.py`, code 0; 8 `claude.exe` runs, strictly one by one. Anonymized table (hash — 12 characters; "matched" means with the SHA-256 of which stream value):

| Run | Session in `init`/`result` | PID | instanceId | Hash | Matched |
|---|---|---|---|---|---|
| C1 new | C1 / C1 | 48476 | d2d75d77 | 26c8fbc3bed2 | C1 |
| C1 `--continue` | C1 / C1 | 48736 | 27b9f3c4 | 056a8693801a | nothing |
| C2 new | C2 / C2 | 50080 | a6279801 | e021def76bde | C2 |
| C2 `--continue` | C2 / C2 | 5212 | 8a9c64d7 | 279b957fe544 | nothing |
| C3 new | C3 / C3 | 40432 | b9a066ec | b05a04cdc8ec | C3 |
| C3 `--continue` | C3 / C3 | 4656 | 61237bf8 | 6777eb6706e7 | nothing |
| CTL `--continue` without probe | C3 / C3 | — | — | — | — |
| CTL `--resume <id C3>` | C3 / C3 | 36824 | eab9e64b | b05a04cdc8ec | C3 |

In all responses: client `claude-code`, `lab = A`, `_meta` as in T0015 (in this ticket `metaKeys` were not analyzed separately).

### EvidenceAndArtifacts

- `RUNLOGS/T0016_20261212-1935_TESTER_cli_log.txt` — commands, distribution of `session_id` by event type, `OBS` lines, the `=== SUMMARY` summary, masked stream-json.

## JUDGMENT

### ResultBasis

- Consistency: 3 of 3 repeats (and one T0015 run) gave a divergence; the hash is new every time, as for a new process. The hash does not match the SHA-256 of any uuid value of the stream, including all `session_id` fields (there is exactly one value of them in each run).
- The T0008 hypothesis (startup ID of the CLI process): the observations do not contradict it (a new value for every process, not equal to the ID of the continued session), but do not directly confirm it either: the startup ID does not arrive in the stream, there is nothing to check equality against. `HYPOTHESIS`, `UNCHECKED` for the cause.
- The control confirms that the correspondence of hash and `session_id` is restored with an explicit `--resume <id>`.

### ScopeCompliance

- Only non-interactive `claude -p` runs in `sandbox/A`; flags from `Steps` (`--continue`, `--resume <id>`). Settings, profile, product, `.mcp.json`, credentials were not touched; in `sandbox/A` there is still only `.mcp.json` (checked by listing). No `GrayFactory.Mcp.Probe` processes remain (`tasklist`).
- The values of `CLAUDE*`/`ANTHROPIC*` were not read or printed.

### IssuesAndRisks

- There is no direct proof of the source of the hash; other ways to reveal the startup ID were not checked (they are out of scope).
- The sample is 3 repeats on one CLI version 2.1.346.

### FollowUp

- LEAD/the owner: for P1, consider the hash reliable only for a new session and `--resume <id>`; `--continue` needs explicit binding or another source of identity.
- If necessary, the cause can be closed by studying the documentation or sources of the CLI (a separate ANALYST ticket).
