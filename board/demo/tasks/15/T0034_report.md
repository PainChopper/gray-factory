# `T0034` — Context cost when working with Markdown

Role: `ANALYST`
Task:
SourceTicket: `MAIL/ANALYST/IN/T0034_20261213-2312_ANALYST_mcp-context.md`

## Summary

I compared searching for WAL, reading a section and an example append on two local reports. Each variant took three calls.
The economical file scenario took 1,134 units of text, the MCP mockup 1,126 without descriptions and tool discovery. Token savings are not proven.
I propose two read tools for searching with filters and getting fragments. Writing stays file-based, on acceptance LEAD reads the whole report.

## FAILED

- The first combined output of samples was truncated. I read the missed parts separately. The multi-line output of `rg -Uo` lost an empty line of the section. The checked `Get-Content` range went into the comparison.
- When parsing a web response I expected an array and got a string. I read the saved response as text. In the first length count PowerShell glued pairs of values together; I rechecked requests and responses separately.

## BLOCKED

none

## OUT_OF_SCOPE

none

## CONCLUSIVE

- On these files the main saving comes from the shape of the result. For WAL the output of matched lines takes 3,555 units, addresses with a path at each 974, with one path per file 267. For such a selection `rg` is enough. MCP is useful when the state from the DB, the role, the task, the document kind and the jump from a number to a checked fragment are needed.
- I compared mockups of compact JSON descriptions `name, description, inputSchema`. One `query_docs(op,…)` took 511 units, separate `search_docs` and `read_doc` 340 + 282. With full loading the merge saved 111 at the price of checking argument combinations on the server. When loading only search, the separate schema is 171 shorter. Splitting reading into lines, sections and windows repeats identifiers and limits. I propose to split search and reading and keep the modes inside each.
- [Claude Code](https://code.claude.com/docs/en/mcp) by default on supported models first sees the names and instructions of the server, then loads definitions on request. `ENABLE_TOOL_SEARCH=false` loads everything at once, the 10% threshold relates to `auto`. In [Codex](https://developers.openai.com/codex/config-reference/) there is direct access, deferred discovery and Code Mode. In the [search implementation](https://github.com/openai/codex/blob/main/codex-rs/core/src/tools/handlers/tool_search_spec.rs) the found definitions are available on the next call to the model. The whole `tools/list` output cannot be considered a constant part of every request.

## INCONCLUSIVE

- `UNCHECKED` — the specific versions and modes of clients, the number of discovery calls, truncation, cache, tokens and cost. The text was measured without a tokenizer. Recalculating with one constant for Cyrillic, JSON and paths is unreliable.

## FACTS

### Delivered

- [Claude Code](https://code.claude.com/docs/en/tools-reference) — `Glob` by names, `Grep` by content when these tools are present, `Read(offset,limit)`, `Write` for a whole file and `Edit(old_string,new_string)` for a point replacement. In [Codex](https://developers.openai.com/cookbook/examples/gpt-5/codex_prompting_guide) in the configuration available here the same task is solved by a shell with `rg --files`, `rg`, `Get-Content` and `apply_patch` for creating or changing. When editing, reread the fragment, require unambiguous context and check the result.
- The proposal for `search_docs` is `q, mode=fts|literal, ids?, kind?, task?, role?, state?, limit?, cursor?`. An `ignoreCase` parameter for literal search. By default only addresses, up to 20 occurrences and 4 KiB per page. Ordering by number, kind, line and column. For example, the beginning of the output for WAL with limit 1, with shortened revision and cursor, without a preview.

```json
{"hits":[{"id":24,"kind":"report","rev":"8D4500FC…","at":[[12,181]]}],"next":"…","partial":false}
```

- Line and column are one-based, the column is in UTF-8 bytes of the source line. For the first WAL it is 181, in characters 105. `next` continues the page of the same selection, `partial` shows unverified completeness of the sources. When the revision or the composition of the selection changes, reject the old cursor. On request give a window of up to 160 characters without breaking Unicode.
- `read_doc(id,kind,rev?,…)` reads Markdown. One mode per call — an inclusive range, a section up to the next heading of the same or a higher level, a window around an address or a full sequential reading. Take code blocks into account; with identical headings return the lines to choose from. The response contains the actual boundaries, the SHA-256 revision of the source bytes and a continuation, including an offset inside a long line. The page limit is 8 KiB. On a revision mismatch — a conflict and the new revision. LEAD reads one version from start to end without gaps, and starts over on a change.
- According to [P2](../../../PLANS/P2.md) the task statement and report files have different `rowid`, linked to the number and the kind. Filter metadata through Tickets before the limit. Add or replace only a document that appeared or changed, delete one that disappeared. A status change does not change FTS. [SQLite FTS5](https://www.sqlite.org/fts5.html#contentless_delete_tables) with `content='', contentless_delete=1` supports DELETE and INSERT OR REPLACE starting from 3.43.0. The text of the indexed column is unavailable, FTS positions at the full detail level are measured in tokens. Take source lines and windows from Markdown. A full build only on import, on a change of structure or tokenization and on recovery, from files; the FTS `rebuild` command is unavailable here.
- The minimal FTS is an escaped word or phrase in the MATCH parameter. A single replacement U+0451→U+0435, U+0401→U+0415 (yo to ye) before Dapper for indexing and MATCH. Check candidates on the current text with the same tokenizer, linking tokens to the bytes of the source. If exact linking is impossible, return the document with an explicit mark without coordinates. Search for a literal substring directly in the filtered files, without MATCH syntax and without letter substitution. This keeps search of exact spelling and punctuation.

### ChecksRun

I measured UTF-16 string lengths in PowerShell 7.7, LF between response lines without a trailing newline. The cell format is request + response, one call each. The request includes the tool name, a space and the command, patch or compact JSON arguments. The files were read, both edits and the whole MCP were modelled as strings.

| Operation | Files | MCP mockup |
|---|---:|---:|
| Find WAL case-insensitively, 14 addresses in 2 reports | 73 + 267 | 99 + 371 |
| T0024, FollowUp, lines 88–92 | 120 + 320 | 55 + 405 |
| Append one line after the last one read | 259 + 95 | 128 + 68 |
| Total | 1,134 | 1,126 |

- From `RUNTIME_ROOT` I ran `rg --heading -niFo --column WAL -g 'T002[46]*report.md' MAIL`. I cross-checked all 14 addresses against the bytes, seven per file. For the mockup I used `search_docs {"ids":[24,26],"kind":"report","mode":"literal","q":"WAL","ignoreCase":true,"limit":20}`. Without both revisions the response is 146 units shorter. File search gives no such check.
- `(Get-Content -Encoding utf8 -LiteralPath '…')[87..91]` with the full relative path assumes known boundaries. Finding the heading through `rg -n` adds 79 + 15 and one call, if it is known to be the last section. `read_doc` got the number, kind and section name and returned `88-92 rev=… next=null` and the same five lines.
- For the example I took `- Check the WAL mode.`. The patch contains the path and the last line as context, the response a confirmation with the path. A hypothetical `append_report` got the number, revision and line and returned the new revision. The version checks the whole document, the patch context only the place of the change.
- A separate count with the [MCP JSON-RPC envelope](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), a single-digit id and one TextContent gave 178 + 474, 134 + 483, 207 + 141. This is transport. With `structuredContent` the specification also recommends a text copy for compatibility. Check that it really gets to the model once.

### EvidenceAndArtifacts

- [T0024](../../CODER/OUT/T0024_20261213-2052_CODER_core_report.md) and [T0026](../../REVIEWER/OUT/T0026_20261213-2201_REVIEWER_core_report.md) — 11,155 and 18,756 units in full. The beginnings of SHA-256 are `8D4500FC`, `3F35E974`.
- The [model](../../../PLANS/P2-model.md) rules out storing the report path and file hashes in the DB. The [LEAD rules](../../../../gray-factory/rules/lead.md) require full reading.
- Context7 — the official collections `/websites/sqlite_docs` for contentless-delete, `/websites/modelcontextprotocol_io_specification_2025-11-25` for descriptions and results, `/websites/code_claude` for tool loading. The conclusions were cross-checked against the primary sources above and the [Codex MCP guide](https://developers.openai.com/codex/mcp/).

## JUDGMENT

### LimitsOfAnalysis

- The schema mockups cover only the compared fields, without filters by task, role, state, cursors and full validation. The comparison of three calls excludes initialization, tool search and the final check of the edit. Two reports do not characterize speed on a large archive.

### IssuesAndRisks

- Cross-checking only the found documents will miss a new match outside the index. To guarantee completeness, cross-check all files of matching tickets, including expected OUT ones, with revisions in memory, and consider them unverified after a restart. When freshness is unknown, recheck Markdown and update only the differences through the queue or explicitly return `partial=true`. This may cost a full read on the server.
- The task statement is unchanged after issue. During rework the assignee appends to their own report as a file. Writing through MCP would require a separate decision of the owner. For it, check access and the expected revision under the same lock as the write, on a conflict change nothing, reread and agree the edit again. The daemon queue by itself does not exclude outside editors.

### FollowUp

- For the prototype, check creating and replacing a document in the actually loaded SQLite, nine pairs of the Russian word for "report" spelled with yo and with ye, lowercase and uppercase, the absence of U+0451/U+0401 (yo) in the vocabulary and the invariability of sources and ordinary fields. Check the appearance, change and deletion of a report, a missed event, a status change, all 14 addresses, a long line, a conflict and full reading page by page.
- In a separate run on both clients compare identical results with the economical file variant in a new and a warmed-up session. Count the catalog, discovery, arguments, responses, repeats, input, output and cache tokens. Claim savings only with a lower total cost at the same completeness.
