# React and TypeScript for REVIEWER

Below are the checks that the build, the linter and the type check do not perform. They apply to code that the diff adds or changes. Put each finding in the `CHANGES_REQUIRED` section of the [report](../templates/review-report.md): state the location and what the check tells you to name. If the violation existed before the diff, record it in `Recommendations`; if it is a defect, follow the [`REVIEWER` rules](./reviewer.md).

## State

- State holds a value that follows from props or other state, or an effect only corrects state after them. Name what the value is computed from.
- State is updated during rendering or in an effect without a dependency list, and the condition does not become false after the update. Name the condition and why it stays true: for example, it compares with an object created in the same render.
- State or data loading is in a parent, only one child uses it, and no comment says why. Name the child and what the move removes: a manual reset, an extra render or a check for a late response.
- Independent fields allow a combination that must not occur. Name the combination and the sequence of events that leads to it. Without such a sequence, do not raise the finding.

## Effects

- An effect waits for a state change in order to respond to a user action. Name the handler where the code belongs. Do not raise the finding if several different actions need the same response or if the effect works with something outside React, such as page scrolling.
- An effect creates a listener, timer, observer or object URL that its cleanup function does not remove. Name what remains and after which event.
- After a response arrives, on success or on failure, state changes without checking that the request is still current. Name the order of events in which the old response overwrites the new one. Aborting `fetch` does not count as a check.

## Rendering

- `useMemo`, `useCallback` or `memo` is added, but nothing relies on the reference and the computation is not slow. Name where the value goes and why a new reference changes nothing there.
- A component under `memo` or a hook's dependency list receives an array, object or function that is new on every render, including the result of a call that returns a new array each time and `[]` as a default parameter value. Name the component or hook that repeats its work for nothing. Without such a recipient, do not raise the finding.
- A new independent part of the page (a panel, a dialog, a tree) is not covered by an error boundary. Name what disappears from the screen when it fails. A component inside a covered part is not a violation.

## Types and data

- A server response, the page address or `localStorage` data gets its type without a check of the value: through `as`, an annotation, a generic parameter or a type guard that does not look at the value. Name a value that breaks the code and the place where it fails.
- Data already checked at the entry is checked again further on. Name the place of the first check.
- `!` is added, or `as` if the project's linter does not check it, and the reason is neither visible in the adjacent lines nor stated in a comment. Name the data for which the assertion is false. `as const` is not a violation.
- An optional prop (`?`) is added that all calls in the product pass or that none of them passes; stories and tests do not count. Name the calls. If a default value hides a forgotten prop, name what the user will see wrong.

## Diagnostics

- The diff disables a linter check in a comment, excludes files from checks, lowers a severity or weakens a `tsconfig.json` option, and the ticket does not explicitly allow it. Name the check or option. An allowed comment must cover one line and name the check and the reason; name what is missing.

## Calculations

- A component contains a new calculation with branches whose result can be checked without a browser. Name the case that a unit test should cover. A simple choice of what to show is not a violation.
