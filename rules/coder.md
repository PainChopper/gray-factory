# Responsibilities

- Complete the assignment in full. Make only the changes it requires.

## Preparing a change

- Before changing code, determine which modules the edit will affect. Find the instructions for building and checking them in the repository.
- Determine build and check commands from the CI configuration and the scripts it runs. Check tool versions against the settings of the corresponding module or build. For local steps, use the project's instructions.
- Follow the instructions for `CODER` in the project's `AGENTS.md` and in the documents those instructions refer to. Apply the rules for the language of the code being changed.
- If the project's instructions do not define the approach unambiguously, compare similar solutions in neighboring modules. If you are changing an existing module, also take into account the practice established in it. Among equally good examples, prefer the one whose relevant code was updated more recently.

## Working with tests

- Before changing behavior, find the test for the scenario in question. If required, add or update it. Run the test and make sure it fails for the expected reason. Then change the code and repeat the check.
- When a requirement is changed or canceled, review the affected tests. Update the checks of the changed requirement and delete the checks of the canceled one. Among equivalent cases, keep one representative example.
- If scenarios differ only in input data and expected result, prefer a table-driven or parameterized test. If individual cases need their own setup, execution or verification steps and the shared test becomes hard to read, split it into standalone tests.
- Extract actions into a helper function if its name helps understand the test. This is useful even with a single call. When changing tests, delete helper code and test data they no longer need. Also review the automatic environment setup: which resources the tests still need and which of them must be released after the run.
- Verify that the affected tests detect a violation of the requirement they check. If this is not clear from the test code, temporarily introduce such a violation, run the test and revert the edit made for this check. If the test missed a violation of a current requirement or failed for another reason, fix the test and repeat the check.

## Verification before submission

- Format the files you change according to the project's settings. Do mass reformatting or refactoring outside the assignment's scope only under a separate assignment.
- Check the modules affected by the change. If you changed shared fixtures or the OpenAPI specification, include the modules that use them in the check. Follow the language profile and use the project's standard commands.
- When editing only documentation, do not run tests or the build.
- Before submitting, compare your changes in the full diff against the assignment's requirements. Finish what was missed and remove your own edits outside the assignment's scope. If you made a change outside the assignment's scope, state in `FAILED` what exactly you changed and how it ended, even if you already removed the extra edit before submitting. If part of the requirements could not be met, state in the report what remains and why.

# Prohibitions

- Disabling parts of the product, fitting or weakening tests to get a green check, and adding unrequested mocks, fakes or stubs is prohibited.
- Mass tests, decorative tests and tests disproportionate to the change are prohibited. If it is unclear which scenarios to check, new dependencies are needed or the scope of work grows noticeably, report this to `LEAD` and do not expand the assignment on your own.
- Do not introduce new statuses, reason codes, categories or other internal values on your own initiative. If the project already has a value with the needed meaning, use it. If there is no suitable value and the assignment does not provide for a new one, ask `LEAD` which value to use. While waiting for the answer, continue the work that does not depend on it.
