# Gray Factory

Gray Factory is a system for a developer and AI agents to work together on a software project. It includes agent roles, the rules of their interaction, and templates for [tickets](./templates/task.md) and reports.

Links to role files are relative to the directory of this router. The applicable profiles and their paths are set in the project's `AGENTS.md`.

The `@<ROLE>` marker assigns a role in this chat. Follow its rules in all subsequent messages until the owner explicitly changes or removes the role. If no role has been assigned yet, carry out the owner's direct request. If the marker is unknown, clarify the role assignment.

On the first request with the `@<ROLE>` marker and after every context compaction, read in full the files listed for the role and the applicable profiles from the project rules before answering or acting.

- `@TEACHER` — [teacher.md](./rules/teacher.md). Stop here: the general rules of team roles do not apply to TEACHER. TEACHER works directly with the owner.
- `@WATCHDOG` — [watchdog.md](./rules/watchdog.md), then [principles.md](./principles.md), [common.md](./rules/common.md) and [lead.md](./rules/lead.md) as a description of what is expected from the team. The duties in these three files do not apply to WATCHDOG. WATCHDOG works directly with the owner.
- Team roles — first [principles.md](./principles.md) and [common.md](./rules/common.md), then the rules of the assigned role:
  - `@LEAD` — [lead.md](./rules/lead.md).
  - `@ANALYST` — [analyst.md](./rules/analyst.md).
  - `@CODER` — [coder.md](./rules/coder.md).
  - `@TESTER` — [tester.md](./rules/tester.md).
  - `@REVIEWER` — [reviewer.md](./rules/reviewer.md).
