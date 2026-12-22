# Ask me: every full path is a file, and code reads as text

Status: decided in CEO review, 2026-12-19. Built 2026-12-19 (src/shared/askFiles.ts, test/ask-files.test.cjs).

Built note: an ending counts only as letters and digits (up to 10), so a link title after a path is not read as one; relative spans keep the known document endings, so `Node.js` or `main.go` stay code.

## The problem

An IT card in the Moblize.it office asked the owner to review
`/Users/moblizeit/Dropbox/Personal/myofficedata/IT/2026-12-17-shreya-ghoshal-ios-update.patch`.
The card showed the raw path as code, with no way to open it. The file exists, inside
that office's business folder.

Cause: a code span or plain path becomes a file chip only when it ends in one of the
endings in `DETECT_EXTENSIONS` (src/shared/askFiles.ts:17): md, markdown, txt, csv,
tsv, xlsx, xls, docx, pptx, pdf, png, jpg, jpeg, gif, webp, json, zip. `patch` is not
one, so `isFileSpan` and `plainFilePaths` skip it and the text stays as written. The
list was kept short on purpose (ask-me-open-file.md, R1) because a "dot and a short
ending" rule matched amounts, emails and domains in a real ledger.

## Decision (owner, 2026-12-19)

D1. **Any full path is a file chip.** A code span, plain text path or Markdown link
target that is a full path (`/`, `~/` or a drive letter) with any ending becomes a chip.
R1's false positives were relative spans (`example-client.com`, `$1,234.50`), which
never start like a full path, so relative spans keep the known ending list.

D2. **Code and text kinds read in an office tab.** Patches, diffs, logs and common code
and config files read as plain text in a tab: patch, diff, log, swift, kt, java, js, ts,
tsx, jsx, py, rb, go, rs, c, h, m, cpp, cs, php, sh, sql, yml, yaml, toml, ini, xml,
plist, html, css, scss. They never go on `OPEN_EXTENSIONS`: nothing on this
list is launched in its default app (a `.sh`, `.html` or `.command` can run or open a
browser).

What main decides, per chip, as today: inside the office folder or a team member's
folder, a tab kind reads in a tab; any other file is Show in Finder; outside those
folders, Show in Finder; missing, "Not found". Main never trusts the renderer's verdict.

```
  span or path in the ask
        │
        ├─ full path? ── no ──► known ending? ── no ──► stays code (as today)
        │                              │ yes
        │ yes                          ▼
        ▼                        chip (as today)
      chip
        │  main: safeResolve in office or member folder
        ├─ missing ─────────────────────────► "Not found"
        ├─ outside the folders ─────────────► Show in Finder
        ├─ tab kind (docs, images, text, code) ► office tab (code as plain text)
        └─ anything else ───────────────────► Show in Finder
```

## Behavior changes

- Card (owner sees): full paths with unfamiliar endings show as file chips instead of
  raw code. Today: raw path. Who: every office.
- No agent behavior changes. Michael's ask rule ("put paths in backticks") stays.

## Failure modes

| Case | Result | Accepted |
|---|---|---|
| An API route in backticks (`/api/v1/users.json`) | chip, "Not found" (quiet, no button) | yes: rare, harmless |
| A very large log | the tab's existing "too large" state | yes |
| A binary file with a text ending | tab shows unreadable text; Open in app is not offered | yes |
| A full path with no ending | folder rule as today (`isFolderSpan`) | unchanged |

## Tests

- `isFileSpan` and `plainFilePaths`: a full path with `.patch`, `.swift`, `.log` and an
  unknown ending is a file; a relative `example-client.com` and `$1,234.50` still are not.
- Main's verdict: a `.patch` inside the office folder is a tab of kind text; a `.sh` is
  never opened by `openPath`; an unknown ending is reveal; a missing path is missing.
- The tab reads a `.patch` as text.

## NOT in scope

- Syntax highlighting in the tab.
- Agents writing file links differently.
