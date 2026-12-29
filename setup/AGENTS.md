# Instructions for agents in this project

- `DOCUMENT_LANGUAGE` — <language of tickets, reports, plans and notes>.
- `COMMIT_LANGUAGE` — <language of commit messages; if not set, commit messages are written in English>.
- `RUNTIME_ROOT` — <path to the runtime directory outside the product repository>. Specify an absolute path or a path relative to the directory of this `AGENTS.md`.
- `BOARD_URL` — <optional: address of the board of this project, for example http://127.0.0.1:5180; remove the line if not needed>.
- Profiles (paths relative to the directory containing `router.md`; remove or adjust for your stack):
  - `CODER` — `<for example, rules/csharp-coding.md, rules/go-coding.md or rules/react-coding.md>`.
  - `REVIEWER`, `WATCHDOG` — `<for example, rules/review-csharp.md, rules/review-go.md or rules/review-react.md>`.

Before starting work, read the file `<path to the Gray Factory directory>/router.md`.

<!-- For the project owner: here you can add your own instructions for the agents of this project. -->
