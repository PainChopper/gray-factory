# `T0095` — List of LoadGen tasks by the content of the tickets

Role: `ANALYST`
Task: `5`
SourceTicket: `MAIL/ANALYST/IN/T0095_20261215-0316_ANALYST_loadgen-task-list.md`

## Summary

826 tickets were sorted into 68 tasks with Russian titles (there were 188 by the old index). Each ticket is in exactly one task.
The share of `Txxxx` links inside one task grew from 1107 of 1473 (75%) to 1264 of 1473 (86%).
The tasks were assembled by reading summaries and outcomes, taking into account the links, the former task and neighboring numbers. Per the owner's clarification, the composition of each task was not re-read after assembly, accuracy down to the ticket is not guaranteed.
There are nine disputed cases, they are at the end of `tasks.md`.

## FAILED

- The first version of the selection skipped 825 of 826 index lines due to an error in parsing backticks and the output encoding. Fixed by replacing the quotes and running again, total 826.

## BLOCKED

none

## OUT_OF_SCOPE

- The index lacks numbers that tickets refer to (for example T0099-T0101, T0238); they did not get into the link count.
- Task sizes: from 1 to 40 tickets; the guideline of 40-90 tasks is kept (68).

## CONCLUSIVE

- The grouping was done by meaning and confirmed by a script check of completeness and constraints (see ChecksRun).

## INCONCLUSIVE

none

## FACTS

### Delivered

- 68 tasks, the tables `tasks.tsv` and `tickets.tsv`, a list for the owner `tasks.md` (by start time, with period, number of tickets and the first and last number).

### ChecksRun

- Cross-check of `tickets.tsv` with the index: 826 numbers, each exactly once, no extra ones.
- Cross-check of keys: all keys of `tickets.tsv` are in `tasks.tsv`, there are no empty tasks, 68 unique titles no longer than 70 characters, without forbidden characters; the files are UTF-8 without BOM, header, tab.
- Links: by all mentions of `Txxxx` in the ticket text (not only in the task statement, self-references and numbers outside the index discarded), pairs without regard to direction. Before: 1107 of 1473 inside the former tasks (T8420 counted as separate). After: 1264 of 1473. The counting method may differ from the board's.

### EvidenceAndArtifacts

- `DOCS/loadgen-tasks/tasks.md`, `DOCS/loadgen-tasks/tasks.tsv`, `DOCS/loadgen-tasks/tickets.tsv`.
- Scripts and selection: `BUILD/T0095/` (`extract.py`, `ex2.py`, `groups.py`, `build.py`, `md.py`, `s2.txt`).

## JUDGMENT

### LimitsOfAnalysis

- Summaries (up to 170-300 characters), titles and outcomes were read, not the full tickets. The composition of the groups was not re-checked ticket by ticket.

### IssuesAndRisks

- Large tasks (showcase 26, aggregate snapshot 32, frontend cleanup 34, FE layout and Go core 40) may seem mixed.

### FollowUp

- LEAD: spot-check the composition and, if necessary, correct `groups.py`/the table; decide on the nine disputed cases.
