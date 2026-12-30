# Board

`GrayFactory.Board` listens on `127.0.0.1`, serves the page of `board/`, reads the database and records one kind of
change: the review of a task by the owner. It answers only requests whose `Host` is `127.0.0.1` or `localhost` (any
port), so a page on a foreign name that resolves to this machine can neither read nor write. CORS is not enabled.

`POST /api/tasks/{taskId}/review` takes an `application/json` body:

```
{ "decision": "accept" }
{ "decision": "return", "note": "text", "files": [{ "name": "screenshot-1.png", "content": "<base64>" }] }
```

- `accept` moves a task from `IN_REVIEW` to `DONE`; open tickets do not prevent it.
- `return` moves a task from `IN_REVIEW` to `IN_PROGRESS`. `note` is required and has at
  most 2000 characters. `files` is optional: at most 4 files of
  at most 5 MiB each. They are saved as `MAIL/LEAD/IN/task<number>_<YYYYMMDD-HHMM>_<name>` without overwriting; a taken
  name gets `-2`, `-3` and so on. If the return is refused or fails, the files of the request are deleted; files left by
  a process that died in between stay.
- A return does not change the description. The note goes into the journal with the paths of the files below it, one per
  line, and comes back as the first element of `returns` of the task, in `GET /api/board` and in the answer of
  [`show_task`](mcp-server.md#tracking-tools):

  ```
  { "at": "2026-12-23T10:52:00+00:00", "note": "<note>\nMAIL/LEAD/IN/task24_20261223-1052_screenshot-1.png" }
  ```

- Success: 200 with `{ "taskId": 24, "state": "DONE" }` or `"IN_PROGRESS"`. Refusal: `{ "code", "error" }` with
  `INVALID_ARGUMENT` (400), `NOT_FOUND` (404) or `INVALID_TRANSITION` (409). A body that is not JSON gets 415, one
  above the request limit of Kestrel (30,000,000 bytes) 413; these may have no `code`.
  After a newer version has upgraded the database, every review gets 503 with only `error`: restart the board on that version.
- The journal records the change, `STATE_CHANGED` or `RETURNED`, with the client `owner` and no session hash.

## Links

The part of the page address after `#` names what to open:

- `#40` - the task;
- `#T0242` - the ticket in the tree of its task: in the middle of the window, its card framed;
- `#T0242/ticket` - the same, with the window of the ticket on top;
- `#T0242/report` - the same, with the window at the report.

The card a link has named stays framed until another task is selected; a link to the task
itself or a bare `#` also drops the frame.
The address follows what is open, so it can be copied from the address bar; it adds no entries to the browser history.
A number the board does not have is reported, and opens by itself if it appears while nothing else has been opened.
A link to a live board works only where that board opens: on the machine that runs it. A link to the public demo works
for anyone.

## Public demo

`npm --prefix board run build:demo` builds the page with the tasks of `board/demo/tasks/` into `board/dist-demo/`.
`.github/workflows/deploy-demo.yml` publishes it to GitHub Pages on a push to `main`.
