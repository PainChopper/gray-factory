# React and TypeScript for CODER

Before submitting, run the project's build, linter and type check. Fix their errors in the code and do not add new warnings. Below are rules that these checks do not catch: follow them yourself, even if neighboring code does not.

## State

- Compute a value that follows from props and state during rendering. Do not keep a copy of it in state and do not correct such a copy in an effect. To reset state when a component switches to another object, give the component a `key`. If you still have to update state during rendering or in an effect without a dependency list, do it under a condition that the update itself makes false. A comparison with an object created in the same render causes an endless loop.
- Keep state and data loading in the nearest component that uses them. Move them higher only if several components need the value or if it must outlive the component. In the second case, state the reason in a comment.
- Describe states that cannot occur together with one field or a union type, not with several independent fields.

## Effects

- Write the response to a user action in the handler of that action. Use an effect only to connect to something outside React (the network, a timer, the DOM, a subscription) or when several different actions need the same response.
- In the cleanup function, remove everything the effect has created: listeners, timers, observers, object URLs.
- Discard a response that arrives after the request has changed or the component has closed. Check explicitly that the request is still current, both on success and on failure. Aborting `fetch` is not enough: the loading function may ignore the signal.

## Rendering

- Add `useMemo`, `useCallback` or `memo` only if something relies on the reference staying the same (a component under `memo`, a hook's dependency list) or if the computation is noticeably slow.
- To a component under `memo` and to hook dependencies, pass a reference that stays the same while the data is the same. This rules out an array, object or function created anew on every render, the result of a call that returns a new array each time, and `[]` as a default parameter value.
- Cover each independent part of the page (a panel, a dialog, a tree) with an error boundary, so that a failure in one part leaves the others on the screen. Components inside it do not need their own.

## Types and data

- Check a server response, the page address and `localStorage` data once, where they enter the program. An unknown value must not crash the page. A type annotation, a generic parameter or a type guard that does not look at the value is not a check. Further on, rely on the types and do not check again.
- Use `!` only if the reason why the value is present is visible in the adjacent lines or stated in a comment. Otherwise check the value in code. The same applies to `as` if the project's linter does not check it.
- Make a component prop optional (`?`) only if the product really renders the component without it. Do not add props only for stories or tests. Do not hide a forgotten prop behind a default value.

## Diagnostics

- Do not suppress diagnostics: no comments that disable the linter, files excluded from checks, lowered severity or weakened `tsconfig.json` options, unless the ticket explicitly allows it. Fix the cause. An allowed disabling comment covers one line and names the check and the reason.

## Calculations

- Move a calculation with branches out of the `.tsx` file into a `.ts` file without React, and cover it with a unit test. Some test runners, including the one built into Node.js, do not run `.tsx`. A simple choice of what to show may stay in the component.
