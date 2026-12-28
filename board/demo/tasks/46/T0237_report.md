# `T0237` — Parallel work and worktree: one second folder for trials, one module — one assignee

Role: `ANALYST`
Task: 
SourceTicket: `MAIL/ANALYST/IN/T0237_20261228-0236_ANALYST_parallel-work-worktree.md`

The report takes into account two additions of LEAD: about Cryptan One and LoadGen and about the owner's objections to merges.

## Summary

- **Recommendation:** keep the current order and add to it one permanent second folder for trials and variants. A worktree for every ticket is not needed.
- **Criterion for the lead:** tickets go together when they have different files and neither changes what the other uses. Two assignees in one module work in turn.
- **Merging:** the lead merges, one branch at a time. A conflict is resolved by the assignee of the second ticket, the result is checked by the build, all tests and `TESTER`. The owner gets only a question of taste, when two tickets want different things.
- **The owner's objection about silent merges is confirmed.** Three of them were found in Cryptan One. One I reproduced: both branches build, Git merged them without a conflict, the result does not build.
- **The most expensive is the third:** when two products were combined, one side was taken as a whole, and a part of the other disappeared together with its tests. The build did not notice it.
- **Conflicts turned out to be the lesser trouble:** they are visible, and agents resolved them by tickets and reports.
- **Worktrees have already been used.** On December 10 in Cryptan One nine tickets went through in separate worktrees in 33 minutes. Then the project moved away from this.
- **By project:** in Cryptan One one second folder is enough, in LoadGen no worktree is needed, in `gray-factory-mcp` one folder for trials is useful.
- **The case `T0232`/`T0235`/`T0236`:** on the clone the prototype lay on top of `T0236` without a conflict. There would have been no need to carry it over by hand if `T0232` had been saved by a commit.
- **`isolation: worktree` of a subagent does not work now:** the session's main folder is not a repository. Checked by launching.
- **Not checked:** how Claude Code itself applies `baseRef` and `symlinkDirectories`. Launching a nested Claude Code was forbidden by auto mode, the conclusion is made from the documentation.
- **The owner's decisions are needed:** four, list in `FollowUp`.

## FAILED

- I wanted to launch `claude -p` in a trial repository to see `isolation: worktree`, `baseRef: head` and `symlinkDirectories` at work. Auto mode rejected the command. I did not try to get around the ban, the command was not executed in any part.
- The first run of the merge experiments gave false `tsc` errors: my script added a superfluous import to a test. The script was fixed, the experiments repeated on new branches with the prefix `v2-`. [The first run](../../../RUNLOGS/T0237_merge-experiments-first-try_log.txt) is kept, there are no conclusions from it.
- The first launch of `dotnet test` in experiment E1 did not accept the `--source` parameter. A repeat with a separate `restore` passed.
- `npm ci --offline` wrote one service file into `BUILD/npm-cache/_logs/`. This is outside `WriteAllowlist`.
- The "before" snapshot for the rules was made by the folder `gray-factory-core`, while the repository lies deeper, in `gray-factory-core/gray-factory`. I looked at its branch and worktree at the beginning and at the end: one branch `main`, one worktree, `888e46d`.

## BLOCKED

- Checking `baseRef` and `symlinkDirectories` by Claude Code itself. The owner's permission is needed to launch `claude -p` (model Haiku, two short runs) in `BUILD/T0237/lab/`. It does not affect the recommendation: it does without these settings.

## OUT_OF_SCOPE

- `gray-factory-mcp`: the `/api/board` response is described twice, in C# and in `board/src/model.ts`. The page accepts it by type casting, and no compiler will notice a discrepancy. I suggest a test that checks the real host response against the page's expectations.

## CONCLUSIVE

### 1. What can be run in parallel

The lead answers three questions before issuing a second ticket:

1. Are there shared files for writing? If yes — in turn.
2. Does one ticket change what the other uses: a constructor, a signature, the `/api/board` response, the database schema, an event number? If yes — in turn, even when the files are different.
3. Do both need to build and test the same code in one folder? If yes — in turn or in the second folder.

The second question is the main one. On December 10 the lead of Cryptan One forbade `T0400` to touch the storage class, because `T0398` was changing it. The files were split correctly, but the `T0400` test called the old constructor, and together the branches did not build.

The "frontend and backend" division suits us: only 8 commits of 74 changed the board and the server together. But it is of little use, because 39 commits of 74 are board only.

| Can go together | In turn |
|---|---|
| Board and server, if the `/api/board` response does not change | Two tickets in `layout/` or `TicketTreeView.tsx` |
| Code and documents | An API response change and the page that reads it |
| Code and analyst research | Two database schema changes |
| Code and checking of an already built version | A rules change and a ticket that works by them |

### 2. How much it gives: `T0200`–`T0236`

- 37 tickets: 25 `CODER`, 7 `ANALYST`, 5 `TESTER`.
- Of 19 neighboring pairs of tickets with commits, 14 changed a shared file. In four it was only `styles.css`, in ten — the tree code itself.
- At the same time up to three `CODER` and one `ANALYST` had already worked (December 27, 20:33–20:39), in one folder and without worktrees. There are no records in the reports of breaking each other.
- The shared `styles.css` cost manual work: assignees wrote out the numbers of their lines, the lead split the file by commits.

Conclusion: the main line of the board goes in turn under any way. Next to it one or two more streams can really be run: documents, research, a small edit. A worktree will not increase this number.

### 3. Comparison of the ways

| | As now: one folder | Worktree per ticket | One second folder | Copy in `BUILD/` |
|---|---|---|---|---|
| Uncommitted | everyone sees | does not get in | does not get in, a commit is needed | what was copied gets in |
| Board dependencies | already installed | 7 s and 115–124 MB every time | once | a copy or a link |
| C# build | one, assignees get in each other's way | own, 115 MB after board tests | own | own |
| Test instance and port | one | own for every ticket | one permanent | as agreed |
| Return to the product | not needed | a merge every time | a merge of the chosen one only | by hand |
| Cleanup | not needed | every time | not needed | accumulates |

Reports and `state.db` lie outside the product, so under any way they stay shared.

### 4. The Cryptan One experience

**December 10: a worktree per ticket.** Nine tickets (`T0394`–`T0402`), up to four assignees at once.

- The work was split by topic, with a list of files in every ticket. Still, 18 files were changed by two or three branches.
- The branches were carried over one at a time into a common branch. The next ticket was often started already from the updated base.
- Of ten carried-over commits nine lay without changes, in one there was a conflict: an import line. The assignee of `T0402` resolved it.
- The full build found one silent merge. The fix took one test file.
- From the base commit to the last fix 35 minutes passed (14:09–14:44), acceptance ended at 14:49. The assignees' work added up to 93 minutes.

**December 10–12: several assignees in one folder.** Without worktrees they got in each other's way: checks ran into someone else's unfinished code, and a build could run into a file held by a foreign test.

**December 12:** the project moved to sequential work in one worktree, because changes overlapped by files and build.

**December 24: two long branches.** Two large features were merged by a separate ticket: four files with conflicts, a review checked their resolution. In the next release there were two files with conflicts.

**December 25: 44 `CODER` tickets, up to five at once**, almost all in one folder. Files were split in the tickets, each added only its own to the commit.

**What remained:** the worktrees and branches of those days. Their content is already in `main`, but nobody removed them.

### 5. The objection "on what basis do you resolve a conflict"

There is no need to go through lines by hand. The chain is this: line → commit → ticket number → ticket and report. On the clone `git log --merge` immediately showed both commits with ticket numbers.

A real example — `T0565` and `T0573`. Both branches took the same number for their event. From the tickets it is visible that both events are needed, and the second was given the next number. The lead noticed this even before the merge.

Where this is not enough:

- **No number in the commit.** In Cryptan One it is there only since December 16. In LoadGen — in one of 340. In `gray-factory-mcp` — in 38 of 74.
- **Two tickets want different things.** On the clone one asked to show "90m", the other "1h 30m". The tickets explain both sides but do not choose. This is a question for the owner, and it has to be asked with pictures.
- **Neither ticket knew about the other.** In the case of `T0398` and `T0400` only the build found the connection.

A branch name with the ticket number also helps: Git writes it right at the conflict spot.

### 6. The objection "silent merges are the worst"

The owner is right. Real cases:

| When | What happened | Who caught it |
|---|---|---|
| December 10, `T0398` + `T0400` | Merged without a conflict, the result did not build: three errors | Full build, within minutes |
| December 24, `T0565` on top of `T0566` | Carried over without conflicts, the result did not build | The assignee's build |
| December 8, combining two products | One side was taken as a whole. A part of the other and its tests disappeared | Not the build: noticed later |

The first case was repeated on the clone: the branches `T0398` and `T0400` build with 0 errors, their merge — with three. The third case is not an automatic merge of lines but the choice of one side as a whole. For the owner the outcome is the same: everything is green, and a part of the product is gone.

What catches:

- **The build** — changed names and parameters.
- **The tests of both tickets on the merged code** — lost behavior. On the clone the second ticket's test failed at once.
- **The "one at a time" order** — it is visible after which branch it broke.
- **`TESTER` by the criteria of both tickets** — what is not covered by tests.
- **A ban on two in one module** — removes most cases in advance.

What nothing automatic will catch:

- Behavior without a test. On the clone the same experiment without a test gave 149 green tests of 149, and the promised "1h 30m" disappeared.
- Behavior whose tests disappeared with it, as on December 8. Only a cross-check helps: what was in each branch and what remained.

A worktree neither creates this trouble nor cures it. It appears from simultaneous work on connected code.

### 7. Who merges

1. The lead merges one branch at a time, first the one that is ready and accepted.
2. Without a conflict: build and all tests on the merged code.
3. With a conflict: a ticket to the assignee of the second branch. The lead himself cannot change code, `lead.md` forbids it.
4. `TESTER` checks the criteria of both tickets on the merged build. If there was a conflict in code, `REVIEWER` looks at its resolution.
5. If the tickets contradict each other, the lead asks the owner one question with two pictures.

### 8. Branches as variants

For the owner it looks like this: "There is variant 1 and variant 2, here are two links. Which to keep?" Answer: "the first", "the second" or "neither".

- Compare no more than two variants at once. Each has its own link, the data is the same.
- The chosen variant the assignee brings to the product: tests, review, check.
- The rejected one is not merged anywhere. The lead writes in the ticket why it was refused and removes the test instance. He deletes the branch only with permission.
- "Mix the first with the second" is a new ticket, not a merge.

The rule "make worktrees, but don't merge in without the owner's word" suits exactly the variants. For ordinary accepted tickets it only piles up unmerged work.

### 9. The case `T0232`, `T0235`, `T0236`

On the clone I saved `T0232` by a commit and made two branches from it: `T0236` and prototype B from `T0235`.

- Git merged them without a conflict. No traces of the removed direct arrows (`pressed`) remained.
- After the merge the same tests fail as on prototype B alone: eight in `walk.test.ts` and `openWay.test.ts`. The merge added no new breakages.
- The `T0235` conclusion "carry over by hand" is true for a folder copy. With a common commit carrying over the text would have taken seconds.
- The tests will still have to be rewritten and the layout measured again.

Was it worth it: yes, but the gain is modest. The manual copying of `board/src` would have disappeared, and the trial edit would not have occupied the main folder. There would not have been more assignees in parallel.

### 10. By project

- **Cryptan One.** One second folder is useful, and it already exists. It is needed when a release is being checked or fixed while the next large work goes on alongside. Texts, research and code can be run together. Nine branches at once are worth repeating only for a one-off large cleanup with a full acceptance at the end.
- **LoadGen.** No worktree is needed. One branch, 340 commits, not a single merge, one commit after December 1. If the work returns, `loadgen`, `receiver` and `frontend` can be run together in one folder: 179 commits changed only one top folder.
- **`gray-factory-mcp`.** One permanent folder for board trials is useful. Right now a trial edit of three files lies in the main folder and gets in the way of the next ticket.

The owner has to keep in mind: one working board and, when there is something to compare, one trial one.

### 11. Claims of the side chat

| Claim | Result |
|---|---|
| A worktree is taken from `main` on GitHub, without the unpushed | True by the [documentation](https://code.claude.com/docs/en/worktrees.md#choose-the-base-branch). For us this is a loss of 18 commits |
| `baseRef: "head"` takes the local state | True by the documentation. In the Windows app this setting [does not act](https://code.claude.com/docs/en/desktop.md) on a worktree that the Code tab creates itself |
| The uncommitted goes nowhere | True, checked on the clone through `git worktree add` |
| `symlinkDirectories` connects large folders by a link | True by the [documentation](https://code.claude.com/docs/en/settings-reference.md). The link itself to `node_modules` works on the clone: 0.2 s, type check, tests and build pass |
| There is no command for merging into the local `main` | There is none in the pages read. There is only auto-merge of PRs on GitHub |
| `/batch` gives pieces and PRs | True: 5–30 pieces, each with its own PR. Does not suit us: nothing goes to GitHub without the owner's word |

**`isolation: worktree` from our session.** Claude Code's answer: "Cannot create agent worktree: not in a git repository and no WorktreeCreate hooks are configured". There are three ways:

1. The lead creates the folder with an ordinary `git worktree add` command from the local state. No settings are needed. I recommend this one.
2. A `WorktreeCreate` hook in settings. I did not check how it works with our folder layout.
3. Open the session right in `gray-factory-mcp`. Then the lead's main folder changes.

## INCONCLUSIVE

- Whether a product worktree will fall under Claude Code's protection if a `WorktreeCreate` hook creates it. By the documentation the hook returns a path, and Claude Code checks it. It was not run on our folder layout.
- Whether `git worktree remove` is safe when there is a link to `node_modules` inside. The documentation promises this only for removal by Claude Code itself. I did not check: deleting on disk is forbidden.

## FACTS

### Delivered

**Map of the parts of `gray-factory-mcp`**

| Part | Where | What it is connected with |
|---|---|---|
| Server | `src/GrayFactory.Mcp.Server`, `Tracking`, `Tracking.Sqlite` | The database schema and `Tracking` are shared with the board host |
| Board host | `src/GrayFactory.Board` | The `/api/board` response is shared with the page |
| Page | `board/src` | `styles.css`, `TicketTreeView.tsx`, `TaskDetail.tsx` are changed most often: 38, 25 and 25 commits |
| Hooks | `hooks/`, `plugins/` | Pass to the server who calls it |
| Documents | `README.md`, `docs/` | `README.md` changed in 24 commits together with different parts |
| Tests | `tests/`, `board/src/*.test.ts` | Go together with their part |

I did not find the build version as a shared agreement in the code.

**Experiments on the clone**

| Experiment | Git | Checks |
|---|---|---|
| E1. Server and page | merged, 0.4 s | types and 149 page tests — 5 s; 149 board host tests — 15 s; all passed |
| E2. One file, different functions | merged | all passed |
| E3a. One line | conflict, both tickets visible | a person decides |
| E3b. One function, both have tests | code merged silently, a conflict only at the end of the test file | 1 test of 150 failed |
| E3c. The same, the second has no test | merged silently | 149 of 149, behavior lost |
| Real, `T0398` + `T0400` | merged silently | 3 build errors |
| Real, `T0235` on top of `T0236` | merged silently | no new breakages |

**Which rules would have to change**

- `rules/common.md`: the ban on creating and switching working copies — an exception for one trial folder.
- `rules/lead.md`, the line on parallel tickets: add a question about shared agreements, not only about files.
- `rules/lead.md`: the merge order, who resolves a conflict, checking the criteria of both tickets.
- `rules/lead.md` and `common.md`, commits: allow trial commits in the trial folder without a separate word of the owner. Without this a second branch cannot be made from a trial edit.

**Not worth it at all:** a worktree for every ticket, `/batch`, worktree settings in Claude Code, three or more variants at once.

### ChecksRun

- `git worktree list`, branches and `git status` of the product, Cryptan One and LoadGen before and after — coincide.
- `Agent` with `isolation: "worktree"` from the lab session — refusal, the text is given above.
- `git patch-id` for ten carried-over commits — nine matched; `git range-diff` showed the conflict resolution in the tenth.
- A repeat of the `T0400` merge on the clone gave the same tree as in history.
- A repeat of the December 24 merge gave the same four files with conflicts as in history.
- Simultaneity was counted by the times of ticket and report files. A report may have been extended later, so the overlaps may be overstated.

### EvidenceAndArtifacts

- [Experiments E1–E3](../../../RUNLOGS/T0237_merge-experiments_log.txt) · [board host tests](../../../RUNLOGS/T0237_e1-dotnet_log.txt)
- The silent merge of December 10: build logs of the branch `T0400`, the branch `T0398` and both together, in `RUNLOGS/`.
- [Overlaps of `T0200`–`T0236`](../../../RUNLOGS/T0237_ticket-overlap_log.txt)
- State of the repositories: [before](../../../RUNLOGS/T0237_repos-before.txt), [after](../../../RUNLOGS/T0237_repos-after.txt)
- Clones and worktrees: `BUILD/T0237/`, 797 MB. The experiment script is `BUILD/T0237/exp2.sh`.
- Cryptan One tickets and reports: `D:/.DEV/cryptan-one-runtime/MAIL/`.

## JUDGMENT

### LimitsOfAnalysis

- The search for silent merges went by reports and Git history. Cases that nobody noticed cannot be found this way: three is the lower bound.
- Experiments E1–E3 are artificial and small. They show Git's behavior, not the frequency of breakages.
- I did not look at the layout after merging `T0235` and `T0236` in a browser.
- The second case of a silent merge is taken from the `T0565` report, it was not repeated on the clone.
- After my builds two .NET service processes remained (PID 54616 and 26328). They started during my builds, but I did not prove the owner, so I did not stop them.

### IssuesAndRisks

- The second folder lags behind the main one. Before each new trial it has to be updated, otherwise the prototype will again be on old code.
- A shared link to `node_modules` will let you down if a variant changes dependencies. For one folder an ordinary install is better: 7 seconds and 115 MB.
- Without trial commits the second folder is almost useless: the uncommitted does not get into a new branch.

### FollowUp

The owner's decisions:

1. Set up one second folder for trials for the board? I advise yes. The main one will stop being occupied by trial edits.
2. Allow the lead to save trials in this folder without a separate question? I advise yes. They will not get into the product or to GitHub by themselves.
3. Show no more than two variants at once, with the answer "the first", "the second" or "neither"? I advise yes.
4. Remove the old worktrees that nobody needs any more? I advise yes, by a separate ticket and after checking for unsaved work.

Next:

- `LEAD`: after consent, formalize the rule changes and check them on one real ticket.
- `CODER`: if the owner chooses layout B, take the `case-merge` branch in `BUILD/T0237/clone` as a base and rewrite the tests.
