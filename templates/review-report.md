# `<TicketId>` — <short report title>

Role: `REVIEWER`
Task: `<the Task value from the ticket, if given; otherwise leave the field empty>`
SourceTicket: `<MAIL/<ROLE>/IN/...md | direct-owner-request>`

## Summary

`<briefly state what you reviewed. Name each finding from CHANGES_REQUIRED in a separate sentence; do not omit any. If the change can be accepted, say so directly. Name significant recommendations and limitations of the review>`

## FAILED

- `<what you tried to do, what failure occurred and how it all ended. Report the failure even if you managed to fix it. If part of the assignment remained undone because of it, state which part>`

## BLOCKED

- `<which part of the assignment could not be completed, what external blocker prevented it and what will allow the work to continue>`

## OUT_OF_SCOPE

- `<what problem you found outside the ticket's scope and where. If you propose a solution, state what should be changed and why>`

## APPROVED

`<confirm that the current change can be accepted. This section may also be filled in when CHANGES_REQUIRED has entries, if none of them prevents acceptance>`

## CHANGES_REQUIRED

- `<give a link to the file and line. State what needs to be fixed and what consequences the problem leads to or what risk it creates. State whether the problem is related to the current change or was noticed incidentally>`

## FACTS

### Inputs

- `<what material you used and for what. For the reviewed change, give the commit, the saved diff or the link to it in the ticket>`

## JUDGMENT

### AcceptanceMatrix

| What was checked | Where it was checked | What was established | Result |
|---|---|---|---|
| `<ticket criterion or applicable prohibition>` | `<file and lines or another source>` | `<observation or the reason the criterion could not be checked>` | `<met \| not met \| not checked>` |

### Recommendations

- `<file and line — proposed change and its benefit>`

### FollowUp

- `<what needs to be done next and which question it will resolve>`
