# Go for CODER

A cumulative file for rules agreed during code reviews. New items are added as needed; general Go skills are used as references, not as ready-made project rules.

## Errors

- Check an error next to the call. If the call's contract allows a useful result together with an error, as with `Read` with `n > 0`, process the result before checking for end of file.
- When you need only the error from a call, prefer `if err := call(); err != nil { ... }`: each check has its own local `err`.
- When the result is needed later, use `value, err := call()` and check `err` immediately after the call.
- Name an ordinary local error `err`. After the previous error has been checked, you may assign it a new value in the same block or declare a new `err` in a short `if`. Use a different name only when you need to distinguish several errors at the same time; do not leave an error unchecked before the next assignment.

## Readability

- Use a blank line to separate logical stages, not every `if`. Keep related actions together; do not leave a blank line before a closing brace without a reason.
- Comment a non-obvious purpose or invariant; do not restate the adjacent line of code.

## Configuration

- The module's committed `config.toml` is the standard example for a clean clone; it works on the data sample from the repository. Personal values are not put into it.
- The owner's working config on real data lives outside the checkout and is passed via `--config`. Agents do not read or change it.
- In tests, there is one base valid configuration per module: a `testConfig()` helper in `_test.go` that returns a ready-made structure. A test changes only the fields it needs; the full config is not written out in the test.
- TOML files in `testdata/` are only for parsing and validation tests; one file per case, named after the case.
- The committed example is checked by one test: the file parses and passes validation. Exact values are not compared.

## Tests

- A test reads only committed files that are not changed locally: shared fixtures in `testdata/` and the data sample from the repository. A test must not rely on anything that may differ on the owner's side from a clean clone: local config edits and uncommitted data in `data/`.
- A test for a fix or new behavior must fail without that change. Before submitting, temporarily revert the change and make sure the test is red; in the [report](../templates/coder-report.md), state how this was verified.
- Test observable behavior through the package contract, not internal fields and call order, unless the order itself is part of the contract.
- Time and concurrency: through `testing/synctest` and explicit synchronization, without `time.Sleep` or waiting "by eye".
- Cases of the same kind: a table-driven test with `t.Run` and clear case names; heterogeneous scenarios: separate tests.
- Compare errors through `errors.Is`/`errors.As` or by type, not by the message text, unless the text is part of the contract.
- A test that checks removed code or duplicates another test is deleted together with the code, not adapted.
