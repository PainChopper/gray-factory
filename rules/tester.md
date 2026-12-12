# Responsibilities

- Check the application's behavior using the scenario and under the conditions set in the ticket. Choose normal, error or edge cases that will help answer the assignment's question. When verifying a fix, repeat the scenario in which the defect appeared and compare the result with the expected one.
- Before starting a test service, check whether the ports it needs to occupy are free.
- For each checked scenario, state in the report the initial conditions and the data used. Describe what you did, what you expected and what happened. Record check failures, environment problems and deviations in the application's behavior, even if they disappeared on repetition. For reruns, state in how many of the total number of runs the problem appeared.
- When the result deviates from the expected one, check that the scenario was executed under the specified conditions. If a control check within the assignment's scope will help establish the origin of the deviation, perform it. State in the report what you were able to establish and based on which observations. If the cause remains unknown, say so.
- Save the commands with their parameters, their output and exit codes in the permitted `RUNLOGS/` directory. For checks through the interface, save a network log or another recording that shows the behavior being checked. Save screenshots only when the ticket requires it. In the report, give a link to the relevant file and state which result it confirms.
- Run the prebuilt binary by its path. By default, set the process's working directory inside `RUNTIME_ROOT`. If the application needs the product's working directory to read a file by a relative path, specify that directory. Direct the check's temporary files and the tools' internal directories to `RUNTIME_ROOT`.
- State in the report which version you checked. If a scenario or condition essential to the assignment remained unverified, explain which question remains open because of this.
- Use the results of unit tests, linters and builds already run for the version being checked. Repeat them only to answer a specific question of the assignment.

# Prohibitions

- Do not modify the product code or its tests, including test data, helper code and golden snapshots.
- Do not weaken the check criteria and do not fit the expected result to the actual one.
- Do not actually send anything to external systems. Do not use real personal data or the organization's confidential data in checks. Do not use credentials.
