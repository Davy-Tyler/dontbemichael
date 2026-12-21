# Get Featured side panel

Status: CEO review, HOLD SCOPE (owner, 2026-12-21). Review only; nothing built yet.
Branch: mit/review-pr-856-86d920 (lands on the running branch mit/remove-dead-bits).
Related: docs/designs/case-study.md (D1, D9, D10), docs/designs/case-study-tab.md (D2, D3).

## The ask (owner, 2026-12-21)

"make this side bar useful. 1. no need to ask to have this checkbox as user is sending explictily so no
need to ask another consent. also add some reasons to feature and make it attractive to business owner
why they should get featured. the header should also say "Get Featured". give good reasons such as get
featured on don be michal, get visibility amount thousands of users, SEO backlinking, get featured in US
GAACC and come up with more"

Screenshot: the right panel of the Case study tab shows "Your case study", a Send from box with one
mailbox and the tick "Don't Be Michael may publish this on its website, and will take it down if I ask",
then a long empty space above Send and Save.

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| A1 (owner) | Remove the publish tick. Ask, item 1. Tick today: CaseStudyScreen.tsx:246-249; main refuses without it: src/main/caseStudy.ts:302 | Pressing Send is the consent. Main stops checking a tick; the email keeps its D10 sentence; one short line under the buttons says sending lets us publish and we take it down on request | none | approved | Owner's ask, item 1 ("no need to ask another consent"). Replaces the on screen tick of case-study.md D10; the D10 removal promise stays in the email and on screen as words |
| A2 (owner) | Panel header says "Get Featured". Ask | `caseStudy.title` = "Get Featured" (header and the region's label) | none | approved | Owner's ask, written as the owner wrote it |
| A3 (owner) | Reasons to get featured, visible in the panel. Ask | A "Why get featured" list of seven short lines (R1 to R7 below) filling the empty space above Send | none | approved | Owner's ask: their four reasons plus "come up with more". Visible lines, not behind an info icon: the owner asked for an attractive pitch, which overrides the less verbose UI default for this panel |
| D1 (owner) | Review mode | HOLD SCOPE | Selective, Expansion, Reduction | approved | Owner chose "Hold scope (recommended)", D1, 2026-12-21 |
| D2 (owner) | What the GAACC line promises. Website says only "part of GAACC AI Labs" (dontbemichael.com footer) | GAACC features them: "Featured by GAACC, the Greater Austin Asian Chamber of Commerce" | Built with GAACC AI Labs; leave out | approved | Owner chose "GAACC features them", D2, 2026-12-21. The owner vouches that GAACC shares featured stories |
| D3 (owner) | The audience line. Measured: 3,331 app downloads [measured: GitHub release assets, 2026-12-21]; 30 businesses in the weekly count [measured: dbm_users-2026-12-21 export] | "Seen by thousands of Don't Be Michael users" | "over 3,000 downloads"; no number | approved | Owner chose "Thousands of users", D3, 2026-12-21, after seeing that downloads are not users |
| S1 (reviewer) | Small mechanics decided under the owner's standing rule (plan reviews decide small choices, 2026-10-27) | Reason order R1 to R7; the take down line sits under Save; `no-permission` outcome kind removed; mailto fallback no longer waits for a tick | none | approved | Standing rule; no behavior beyond A1 to A3 |

D2 changed by the owner, 2026-12-21, after the build: GAACC is a possibility, not a commitment;
reason4 now reads "A chance to be featured by GAACC, the Greater Austin Asian Chamber of Commerce".

Approval readiness: PASS. Checked A1, A2, A3 against the owner's ask of 2026-12-21; D1, D2, D3 against
the owner's answers of 2026-12-21; S1 against the standing rule of 2026-10-27. No pending rows.

## Step 0

### 0A. Premise
The real problem: an owner who pressed Get featured lands on a panel that says nothing about why they
should send, then asks for consent a second time. Sending is already a deliberate act (a button named
"Send to Don't Be Michael", a fixed address, from their own mailbox), so the tick adds friction without
adding knowledge. The panel's empty space is the best place to sell the feature. Do nothing cost: fewer
case studies, and each one is a customer story page and a backlink for the website. Only one has
arrived so far (Common Thread, 2026-12-17). The plan solves the pain directly.

Premise table:

| Premise | Claim | Receipt | Verdict |
|---|---|---|---|
| P1 | The tick is the only consent step on screen | CaseStudyScreen.tsx:246-249, :261, :265 | verified |
| P2 | Main also refuses without the tick | src/main/caseStudy.ts:302 | verified |
| P3 | The email itself carries the publish and take down sentence in the owner's voice | src/shared/caseStudy.ts:827 | verified |
| P4 | Story pages give a followed link to the business site | live common-thread-ventures-studio page: `<a href="https://commonthreadventures.studio/" target="_blank" rel="noopener">`, no nofollow | verified |
| P5 | Stories show on the home page | dontbemichael.com home page has a Customers section linking common-thread-ventures-studio | verified |
| P6 | GAACC features them | owner answer D2 | owner vouched, no public receipt |
| P7 | Thousands of users | owner answer D3; measured 3,331 downloads, 30 businesses counted | owner vouched; downloads measured, users not |
| P8 | The page is free and written for the owner | case-study-tab.md D2 and D3 (owner can't edit; app writes it) | verified |
| P9 | The owner can share the page and PDF | CaseStudyScreen.tsx:268 Save the page writes HTML and PDF | verified |

unverified=2 (P6, P7: owner vouched).

### 0B. What already exists
- The panel, its header, InfoTip and status lines: CaseStudyScreen.tsx:218-270. Reused; only text and
  one list are added and the tick removed.
- `Panel` and `hint` styles: src/renderer/src/components/fieldText.tsx:30, :45. Reused for the list.
- The D10 sentence in the email body: src/shared/caseStudy.ts:827. Kept unchanged.
- Send path, mailbox check, maybe sent handling: src/main/caseStudy.ts:301-333. Kept; only the tick check goes.

REALITY: premise-table finding 2 of 9 claims are owner vouched, not receipted (P6, P7) docs/designs/get-featured-panel.md:41
REALITY: already-done pass no commit on origin/main since 2026-12-21 touches the tick or the panel title src/renderer/src/components/pulse/CaseStudyScreen.tsx:246
REALITY: surface-check pass the IPC caseStudy:send and preload caseStudySend exist and are the only callers src/main/index.ts:7739
REALITY: binding-decisions finding A1 supersedes the on screen tick of case-study.md D10; the D10 removal promise is kept docs/designs/case-study.md:95
REALITY: numbers pass 3,331 downloads and 30 businesses re-measured today; the panel uses the owner's words, not these numbers docs/designs/get-featured-panel.md:22
REALITY: deferred-asks pass no linked issue; every part of the ask is in scope docs/designs/get-featured-panel.md:9
REALITY: pr-count pass one change on the running branch, shipped with 0.6.9 docs/designs/get-featured-panel.md:4

### 0C. Dream state
```
  CURRENT STATE                    THIS PLAN                          12-MONTH IDEAL
  "Your case study", a mailbox,    "Get Featured", seven reasons,     Featured owners see their page live,
  a second consent tick, empty --> a mailbox, Send; one take down --> its visits and the link it gives them;
  space; 1 story received          line; send is the consent          a gallery of stories by business kind
```

### 0E. Mode
HOLD SCOPE (D1). Planned changed files: 10 (estimate). Complexity check: over 8 files, but every one is
forced by A1 to A3 (type, IPC, preload, main, screen, strings, tests, three docs); no new service or class.

### 0G. Hold scope checks
1. Complexity: no new moving parts; the tick's state, type kind and check are deleted.
2. Smallest change: strings plus one list in the existing panel; main loses one guard.
3. Invariants kept: Send only from a mailbox that can send (src/main/caseStudy.ts:303); fixed address;
   nothing leaves before Send; the email states the publish permission and the removal promise; the
   owner's line in the office log; maybe sent handling.

### 0I. Temporal interrogation
- Hour 1: the tick lives in four layers (screen state, preload signature, IPC handler, main guard) and
  one type kind; remove all of them in one change so no layer still demands `true`.
- Hour 2 to 3: the mailto fallback button was also gated by the tick (:265); ungate it.
- Hour 4 to 5: an older renderer never meets a newer main (one app bundle), so the signature change is safe.
- Hour 6+: tests that pass `true` as the third argument keep passing (extra argument ignored); rewrite
  them to the new two argument call so the old contract doesn't linger.
Effort: human ~2h, CC ~20min.

## The panel (A2, A3, A1)

```
+------------------------------------+
| Get Featured                   (i) |
| [Writing a first draft]            |
| Why get featured                   |
|  * R1 ... R7                       |
| +- Send from --------------------+ |
| | (o) owner@business.com         | |
| +--------------------------------+ |
| [Sent. We read every one.]         |
|            ...                     |
| [ Send to Don't Be Michael ]       |
| [ Save the page ]                  |
| Sending lets us publish it ...     |
+------------------------------------+
```

Strings (en.json, the only locale; no dashes):

| Key | Text |
|---|---|
| caseStudy.title | Get Featured |
| caseStudy.info | unchanged: "We read every case study and may feature yours on our website. Nothing is sent until you press Send." |
| caseStudy.whyTitle | Why get featured |
| caseStudy.reason1 | Your own story page on dontbemichael.com, next to our other customers |
| caseStudy.reason2 | Seen by thousands of {{app}} users |
| caseStudy.reason3 | A link from our site to yours, which helps your search ranking |
| caseStudy.reason4 | A chance to be featured by GAACC, the Greater Austin Asian Chamber of Commerce |
| caseStudy.reason5 | Proof your business runs on AI, with your office's real hours, emails and tasks |
| caseStudy.reason6 | A page and PDF to share with your customers and on social media |
| caseStudy.reason7 | Free, and already written for you |
| caseStudy.takeDown | Sending lets us publish it on our website. Ask any time and we take it down. |
| caseStudy.permission | removed |

The take down line shows under the buttons, in the `hint` style, whatever the mailbox state.

## Review sections

### Section 1: Architecture
```
 CaseStudyScreen ──caseStudySend(input, mailbox)──► preload ──'caseStudy:send'──► index.ts
        │                                                                   │
        │ reasons, header, take down line (en.json)                          ▼
        │                                              CaseStudyService.send(input, mailbox)
        │                                                ├─ mailbox canSend?  no ─► no-mailbox
        │                                                ├─ pdf()            fail ─► failed / no-work
        │                                                └─ mailSend(to hello@, D10 sentence in body)
        ▼                                                     ├─ ok ─► case-study-sent log, invite done
   status line ◄──────────── outcome ◄─────────────────────────┴─ timeout ─► maybe-sent
```
Before: screen ──(input, mailbox, permission)──► main guard `permission !== true`. After: the guard and the
argument are gone; no new coupling. Rollback: revert the one commit (minutes); no data or settings change.
No issues found beyond A1 to A3.

### Section 2: Error & Rescue Map
```
 CODEPATH                      | WHAT CAN GO WRONG                | KIND
 ------------------------------|----------------------------------|---------------
 CaseStudyService.send         | mailbox missing or can't send    | no-mailbox
                               | page has no work                 | no-work
                               | PDF fails                        | failed
                               | SMTP timeout or interrupted      | maybe-sent
                               | SMTP refuses                     | failed (reason)
 caseStudySend IPC             | main throws                      | null -> failed
```
```
 KIND        | RESCUED? | ACTION                        | USER SEES
 ------------|----------|-------------------------------|---------------------------------
 no-mailbox  | Y        | Send stays disabled           | grey mailbox with its reason
 no-work     | Y        | page shows the empty state    | "No measured work in the last 30 days yet."
 failed      | Y        | status line                   | "Not sent. {{reason}}"
 maybe-sent  | Y        | status line                   | "It may have gone out. Check your Sent folder..."
```
The removed `no-permission` kind had no screen text (the button was disabled instead); nothing is lost.
No gaps.

### Section 3: Security & Threat Model
| Threat | Likelihood | Impact | Mitigated? |
|---|---|---|---|
| Business data published without the owner meaning to | Low | Medium | Yes: header "Get Featured", the reasons describe publishing, the take down line sits under Send, the email states it in the owner's voice, removal on request |
| A renderer or page script sends without a click | Low | Medium | Yes, unchanged: the page preview is a sandboxed iframe with no pointer events; the recipient is fixed in main; the mailbox must be one that can send. The tick was never a security control (the renderer set it) |
| Overstated claims in the pitch (D2, D3) | Medium | Low | Owner accepted: both lines are the owner's own vouching (D2, D3) |
No new attack surface; one fewer argument crosses IPC.

### Section 4: Data flow and interaction edge cases
```
 click Send ─► (mailbox chosen?) ─► IPC ─► main checks mailbox ─► builds page ─► mails ─► log ─► "Sent"
   shadow: no mailbox ─► button disabled | draft still writing ─► button disabled (!ready)
           double click ─► busy disables the button; sent ─► button stays disabled
```
| Interaction | Edge case | Handled? | How |
|---|---|---|---|
| Send | double click | yes | `busy` and `send.state === 'sent'` disable it |
| Send | no mailbox can send | yes | Save the page and open mail, no longer waiting for a tick |
| Send | draft failed | yes | built in words, Try again; Send stays available as today |
| Reasons | narrow window | yes | the panel is a fixed 320px column that scrolls |
| Take down line | after Sent | yes | stays visible; harmless |
No unhandled edge cases.

### Section 5: Code quality
Seven reason keys rendered by mapping `['reason1'...'reason7']` keeps the strings translatable one per key.
Delete the `permission` state, its checkbox, the `no-permission` union member and the main guard; leave no
unused parameter. Update the file header comment (it lists "the permission tick"). No issues found.

### Section 6: Tests
| New or changed | Type | Happy | Failure | Edge |
|---|---|---|---|---|
| send without a tick | unit, test/case-study-service.test.cjs | `send(input, 'ceo')` mails with the D10 sentence in the body | `send(input, 'old')` is no-mailbox, nothing sent | the existing timeout and refusal cases move to two arguments |
| panel in Electron | test/case-study-screen.electron.test.cjs with test/fixtures/case-study-screen.tsx:39 (counts the controls outside the page: today the mailbox and the tick; after, the mailbox only) | screen renders the header, seven reasons and the take down line; Send enables once a mailbox is picked with no tick | Send stays disabled with no mailbox | |
| panel source | unit | screen has no checkbox and no `permission`; renders `caseStudy.whyTitle` and reason1 to reason7 and `caseStudy.takeDown`; Send's disabled rule has no permission term | | |
| strings | unit | en.json has title "Get Featured", seven reasons, takeDown, no `permission` key, no dash characters in any of them | | |
no_claim: the look of the panel (unit tests read source and strings; the screenshot check is the
implementer's run of the app). No LLM prompt changes.

### Section 7: Performance
No issues found: seven static strings.

### Section 8: Observability
The office log line `case-study-sent` and the `case-study-send` failure kinds stay. No new metric; case
studies arriving at hello@ is the measure. No issues found.

### Section 9: Deployment
Ships in 0.6.9 with the running branch; no flag, no migration, no settings change. Old and new code never
mix (one bundle). Post ship check: open Get featured on the demo office, see the header, the list, no tick,
and Send enabled once a mailbox is picked.

### Section 10: Long term
Reversibility 5/5. Debt: none added; one consent layer removed. D2 and D3 are claims to revisit when the
facts change (GAACC arrangement, user count).

### Section 11: Design & UX
Information order: header, what it gets you (reasons), where it goes from (mailbox), the action, the
take down line. States: loading (drafting line), empty (no work: page shows the empty state, reasons still
show), error (status line), success ("Sent. We read every one."), partial (draft failed, Try again).
```
 Get featured ─► tab opens ─► drafting ─► ready ─► pick mailbox ─► Send ─► sent | maybe | failed
                                     └─► failed ─► Try again
```
The list uses the panel's own type (12px, 17px line) with a small accent mark per line, not generic
icons. Keyboard: the list is plain text; the radios and buttons keep their order.

## Error & Rescue Registry
As Section 2: 4 kinds, all rescued, 0 critical gaps.

## Failure Modes Registry
```
 CODEPATH               | FAILURE MODE          | RESCUED? | TEST? | USER SEES?            | LOGGED?
 -----------------------|-----------------------|----------|-------|-----------------------|--------
 send                   | mailbox can't send    | Y        | Y     | disabled Send, reason | n/a
 send                   | PDF fails             | Y        | Y     | Not sent              | Y
 send                   | SMTP timeout          | Y        | Y     | may have gone out     | Y
 send                   | SMTP refused          | Y        | Y     | Not sent, reason      | Y
 panel                  | old tick still gating | n/a      | Y     | Send stuck disabled   | n/a
```
0 critical gaps.

## NOT in scope
- The invite card and the Get featured button tip keep their words (HOLD SCOPE, D1).
- A measured audience number or a public GAACC page (owner chose D2, D3 as written).

## Dream state delta
This plan sells the feature where the owner decides and removes the second consent. Still to come for
the ideal: showing a featured owner their live page and its visits, and a gallery by business kind.

## Stale diagram audit
CaseStudyScreen.tsx header comment (lines 1-11) says the right side holds "the permission tick": update
it. docs/designs/case-study.md line 416 diagram shows "Send (tick permission)": add a dated note that A1
replaced it.

## Implementation Tasks
- [ ] **T1 (P1, human: ~45min / CC: ~8min)** — Case study send — drop the publish tick end to end
  - Surfaced by: A1; src/main/caseStudy.ts:302, src/shared/caseStudy.ts:136, src/preload/index.ts:1378, src/main/index.ts:7739, CaseStudyScreen.tsx:39, :246-249, :261, :265
  - Files: src/main/caseStudy.ts (guard and the comment at :296), src/shared/caseStudy.ts, src/preload/index.ts (signature and the comment at :1377), src/main/index.ts, src/renderer/src/components/pulse/CaseStudyScreen.tsx, test/case-study-service.test.cjs, test/case-study-screen.electron.test.cjs, test/fixtures/case-study-screen.tsx
  - Verify: npm run typecheck; node --test test/case-study-service.test.cjs; the Electron screen test
- [ ] **T2 (P1, human: ~45min / CC: ~8min)** — Case study panel — "Get Featured" header, seven reasons, take down line
  - Surfaced by: A2, A3, D2, D3
  - Files: src/renderer/src/i18n/locales/en.json, src/renderer/src/components/pulse/CaseStudyScreen.tsx, test/case-study-service.test.cjs
  - Verify: the strings and panel tests; run the app, take a screenshot of the panel and show it to the owner
- [ ] **T3 (P2, human: ~20min / CC: ~4min)** — Docs — say Send is the consent
  - Surfaced by: A1; TELEMETRY.md:131 ("only after you tick"), docs/designs/case-study.md D10, docs/designs/case-study-tab.md lines 20, 54, 121, 165, docs/FEATURES.md new entry
  - Files: TELEMETRY.md, docs/designs/case-study.md, docs/designs/case-study-tab.md, docs/FEATURES.md
  - Verify: grep for "tick" in TELEMETRY.md's case study paragraph returns nothing

## Completion Summary
```
  +====================================================================+
  |            MEGA PLAN REVIEW — COMPLETION SUMMARY                   |
  +====================================================================+
  | Mode selected        | HOLD SCOPE                                  |
  | System Audit         | tick in 4 layers + 1 type kind; D10 email   |
  |                      | sentence stays; backlink and home page real |
  | Step 0               | HOLD; D2 GAACC features them; D3 thousands  |
  | Section 1  (Arch)    | 0 issues found                              |
  | Section 2  (Errors)  | 6 error paths mapped, 0 GAPS                |
  | Section 3  (Security)| 1 issue found (claims), 0 High severity     |
  | Section 4  (Data/UX) | 5 edge cases mapped, 0 unhandled            |
  | Section 5  (Quality) | 0 issues found                              |
  | Section 6  (Tests)   | Diagram produced, 0 gaps                    |
  | Section 7  (Perf)    | 0 issues found                              |
  | Section 8  (Observ)  | 0 gaps found                                |
  | Section 9  (Deploy)  | 0 risks flagged                             |
  | Section 10 (Future)  | Reversibility: 5/5, debt items: 0           |
  | Section 11 (Design)  | 0 issues                                    |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (2 items)                           |
  | What already exists  | written                                     |
  | Dream state delta    | written                                     |
  | Error/rescue registry| 4 rows, 0 CRITICAL GAPS                     |
  | Failure modes        | 5 total, 0 CRITICAL GAPS                    |
  | TODOS.md updates     | 0 items proposed                            |
  | Scope proposals      | 0 proposed, 0 accepted (HOLD)               |
  | CEO plan             | skipped by mode                             |
  | Outside voice        | DeepSeek V4 Pro (codex -p deepseek-review), completed, 6 findings |
  | Lake Score           | N/A                                         |
  | Diagrams produced    | 4 (architecture, error, data flow, user flow)|
  | Stale diagrams found | 2, plus 4 stale doc lines and 2 code comments |
  | Unresolved decisions | 0                                           |
  | Reality rows         | 7/7 rows, 2 unverified                      |
  +====================================================================+
```

## Outside voice (DeepSeek V4 Pro, read-only, one pass)
| # | Finding | Severity | Disposition |
|---|---|---|---|
| O1 | "Featured by GAACC" has no public receipt | High | Kept: owner decided D2 knowing the only public receipt is GAACC AI Labs; agreement is not new evidence |
| O2 | "thousands of users" unsupported (3,331 downloads, 30 businesses) | High | Kept: owner decided D3 after seeing these numbers |
| O3 | the plan changed caseStudy.info "may feature" to "feature" without approval | Medium | Corrected: info text unchanged |
| O4 | the Electron screen test and its fixture (tick counted at test/fixtures/case-study-screen.tsx:39) were left out | Medium | Corrected: added to T1 and Section 6 |
| O5 | case-study-tab.md and two code comments still describe the tick | Medium | Corrected: added to T1 and T3 |
| O6 | no visual acceptance step | Low | Corrected: T2 ends with a screenshot shown to the owner |

## Unresolved Decisions
None.

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | mode: HOLD_SCOPE, 0 critical gaps |
| Outside Review | `codex exec -p deepseek-review` (DeepSeek V4 Pro) | Independent 2nd opinion | 1 | completed | 6 findings; 6 resolved (4 corrected, 2 kept by owner decision); 0 unresolved |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 0 | — | not run for this plan |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | — | not run |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | — | not run |

- **OUTSIDE COVERAGE:** codex provider with profile deepseek-review (DeepSeek V4 Pro), plan-review phase, completed, 6 findings.
- **CROSS-MODEL:** both reviews found no architecture or error gaps; the outside review added the Electron screen test, stale tick docs and the info text wording, all corrected; it disagreed with the owner's D2 and D3, which stay as decided.
- **VERDICT:** CEO CLEARED, ready to implement; eng review required.

NO UNRESOLVED DECISIONS
