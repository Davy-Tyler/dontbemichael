# Testimonial asks: a job update the owner can grasp

Status: CEO review in progress (2026-12-17). Follows `docs/designs/testimonial-asks.md`
(built in 6c1a7f76, not shipped) and `docs/designs/work-style-update-card-clarity.md`.

## The owner's two issues (2026-12-17, with a screenshot of Kelly's update card)

1. "this cannot change so much by just adding about tracking testimonials. something is wrong here."
2. "from user experience perspective this is impossible to make sense with so much of text. totally not friendly to grasp what is actually changing"

## Audit (what is actually wrong)

| # | Finding | Evidence |
|---|---|---|
| F1 | The testimonial duty is one line of about 1,320 characters, a whole procedure (CSV columns, six statuses, history file, draft rule, cadence, pause, stop, hand off). Every other line in Support's job is short. | [measured: resources/packs/*.json, kelly] testimonial line 1,319 to 1,325 chars in the packs (home services adds a second line of 108); the registry update duties are 1,325 to 1,434 chars (pro services 1,429, home services 1,434, one string each); the longest other line is 186 to 525 chars; saas: other lines 47 to 315 |
| F2 | "What Kelly handles" gets three insertions for one duty: Claude's rewrite adds "and testimonial asks from happy customers or well closed issues" and `or "ask for a testimonial"`, then the app appends the routing sentence "Acts on customer feeling news: ..." | screenshot; `withUpdateRouting` appends to whatever Claude returned (src/shared/workStyleUpdates.ts); the update prompt lets Claude change handles ("Change handles only to add the requests the duty brings", workStyleText.ts toRevisePrompt) |
| F3 | The card shows the full changed lines and nothing shorter: the pack card renders the exact line changes in place of Claude's summary sentences. | JobChangeReview.tsx:71 and :483 (`changes ?? summary`); owner D2 2026-11-07 chose "The exact lines" over a summary sentence (work-style-update-card-clarity.md:29) |
| F4 | Nothing is shipped: 0.6.6 is not released, so the five testimonial update entries can change in place, with no new keys and no migration. Only the dev office has seen the card, and Use it was not pressed. | git log: 6c1a7f76, fdafacdf, 189fa750 on the running branch, unpushed |

So issue 1 is real: the change is big because the duty text I wrote is a procedure, and the role line is edited twice over. Issue 2 is the card: it has no short version of what changes.

## 0A. Premise

> Superseded in part by D1 (2026-12-17): the owner kept the duty text, so the pack texts, registry duties and the Friday job's focus are NOT edited. Where 0A to 0C below say "short lines" or "edit the packs", read them as the options offered, not the plan.


- Real problem: the owner cannot tell, from the card, what Kelly will now do. The decision on Use it needs one or two sentences, not 1,500 characters.
- Target outcome: the card says in a glance "Kelly will now ask happy customers for a testimonial, once and then monthly", and the job gains short lines in the same style as the rest.
- Do nothing cost: every owner with Support gets this card in 0.6.6 and either presses Use it without understanding it, or Keep mine and loses the feature. Every later pack update has the same card problem.
- The plan must fix both the cause (F1, F2) and the presentation (F3); fixing only the card would still save a 1,320 character line into every job.

## 0B. Existing code leverage

| Sub problem | Reuse |
|---|---|
| Shorter duty | Edit the five pack texts and the five registry duties in place (F4); `test/testimonial-asks.test.cjs` already pins pack text equals registry duty |
| Where detail can live | The Friday "Testimonial asks" starter job has a focus (cap 600, now 471 to 480) that the member reads on each run |
| Role line once | `withUpdateRouting` already adds the routing sentence; the update prompt (`toRevisePrompt` update mode) already carries a `routing` input |
| A short version on the card | Claude's answer already has `summary` (one to six sentences, "Kelly will now ..."), shown on Edit agent's card but not on the pack card (F3); JobChangeReview already has a fold ("See the whole new job") |

## 0C. Dream state

```
  CURRENT                        THIS PLAN                         12-MONTH IDEAL
  1,320 char duty line,   --->   2 short duty lines plus the  --->  every pack update reads as one
  role line edited 3x,           Friday job's focus; role line      sentence of what changes, exact
  card = wall of text            once; card leads with what         lines one tap away, and duties
                                 changes, exact lines folded        written to the house line length
```

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| R1 duty size (owner) | F1; testimonial-asks.md D3 rules (owner 2026-12-17: ask once then monthly, pause when unhappy or open issue, stop on no or a testimonial) must survive | One 1,320 char line per pack | (A, B, C offered; none chosen) | approved: keep the current duty text | D1 answer 2026-12-17: "well its ok if this is the intended change to this job. however, from user experience perspective this needs to be improved such as showing information in smaller fragments or in a better visual design so that it is easier to understand". Scope: the duty text and registry entries stay as built; the fix is the card (R3) |
| R2 role line once (decided under the owner's standing rule) | F2; memory plan-reviews-decide-small-choices (owner 2026-10-27: take the recommendation on small mechanics) | Claude edits the role line and the app appends the routing sentence, so testimonials appear three times | When an update carries a routing sentence, the update prompt tells Claude to leave the role line as it is; the app's routing sentence is the only role line change | approved (small mechanic; listed as an agent behavior change in the report) | Owner issue 1 2026-12-17: "this cannot change so much"; D1 answer keeps the duty text, not the duplication |
| R3 card shows what changes (owner) | F3; reopens C1 (owner D2 2026-11-07, "The exact lines") because the owner now says the card cannot be grasped | Exact lines only | A: Claude's summary first; "See exactly what changes" opens each changed duty as one row per sentence and the role line as only its added phrases; applies to every pack update card | approved | D2 answer 2026-12-17: "Summary first, pieces folded (recommended)". Scope: every pack update card; Use it saves the same text as today |

## Answered: R1 (D1)
Commitment comparison:
Commitment | Source/approval or pending | Current | A | B | C
Owner's D3 rules (once, monthly, pause, stop, done) | approved testimonial-asks.md D3 | in the line | in 2 short lines | in 5 short lines | in 1 short line
Never leads, 3 unanswered then stop, teammate pause, one draft at a time, 10 a week | approved D5, D7, review fixes | in the line | in the Friday job's focus and line 2 | in the lines | dropped from the job (left to the model)
CSV columns and statuses spelled out | review fix | in the line | file named only; columns left to the member | file named only | file named only
Text added to How to work | pending | about 1,320 chars | about 450 chars | about 1,100 chars | about 220 chars
Lines the card shows as added | pending | 1 to 2 very long | 2 short | 5 short | 1 short

Question: D1 — R1: How should the testimonial duty be written into Support's job? Project: dontbemichael, Customer Support in all five packs. ELI10: the duty I wrote is one line of about 1,320 characters, a whole procedure (file columns, six statuses, cadence, pauses), while every other line in Support's job is under about 300. That is why the card looks like a huge change. Option A keeps your rules (ask once then monthly, pause while unhappy or an open issue, stop on a no or a testimonial) in two short lines like the rest of the job, and moves the step by step detail (10 a week, one draft at a time, never leads, how to keep the file) into the Friday "Testimonial asks" job, which Kelly reads every time it runs. Recommendation: A because the job keeps every rule you set in the house line length, and the detail lives where the weekly work happens, so nothing you decided is lost. Note: options differ in kind, not coverage, so there is no completeness score.
Header: Duty size
A) Two lines plus the job (recommended)
Two short How to work lines (about 450 characters) hold your rules; the Friday job's focus (under 600) holds the weekly detail. Effort S, risk low; edits 5 packs and 5 registry entries in place, tests already pin both. ✅ The card shows two short added lines. ✅ Every rule you decided stays. ❌ A good moment ask outside the Friday job sees only the two lines, not the weekly detail.
B) Five short lines
The same rules as today, split into five short lines (about 1,100 characters). Effort S, risk low. ✅ Nothing moves out of the job. ✅ Each line is readable alone. ❌ Still five added lines and about as much text on the card.
C) One line only
One sentence (about 220 characters) with your core rule; the detail is dropped and left to Kelly's judgment. Effort S, risk medium. ✅ Smallest change to the job. ✅ Easiest card. ❌ Loses the 3 unanswered asks stop, the teammate pause and the 10 a week limit, so Kelly may over ask.

Mockup (HTML with the app's colors, real Claude summary from a test run): ~/.gstack/projects/agentvivekkumar-dontbemichael/designs/update-card-clarity-20261217/update-card-options.html

## Answered: R3 (D2)
Commitment comparison:
Commitment | Source/approval or pending | Current | A | B | C
Exact words of every change reachable before Use it | approved C1 (D2 2026-11-07) | shown in full | one tap ("See exactly what changes") | shown | shown in full
What the card leads with | reopened by the owner's 2026-12-17 complaint | full changed lines | Claude's summary, up to 4 short sentences | each duty's opening words as a title | full changed lines
Long added line | pending | one block | its own sentences, one row each, behind the fold | its own sentences, one row each | one block
Role line change | pending | whole line with inline marks | only the added phrases, as chips, behind the fold | only the added phrases, as chips | whole line
What Use it saves | approved C2 | the exact new job | the same | the same | the same
Applies to | pending | every pack update card | every pack update card | every pack update card | n/a

Question: D2 — R3: How should a job update card show what changes? Project: dontbemichael, every pack update card on Needs you (Kelly's testimonial update first). ELI10: today the card prints every changed line in full, which is what you chose in November so you could see the exact words. For Kelly that is about 1,500 characters in two blocks, plus the role line marked up three times. The mockup open in your browser shows three ways. A leads with Claude's own short summary ("Kelly will now ask happy customers for testimonials after a thank you...") and keeps the exact words one tap away, broken into one row per sentence. B drops the summary and shows every change in those small rows. C is today. Recommendation: A because the summary answers "what is changing" in a glance, and the exact words you asked for in November are still there before Use it, in pieces instead of a wall. Note: options differ in kind, not coverage, so there is no completeness score.
Header: Card view
A) Summary first, pieces folded (recommended)
The card opens with Claude's summary (up to 4 short sentences); "See exactly what changes" opens each changed duty as one row per sentence and the role line as only its added phrases. Effort S, risk low; reuses the summary Claude already writes and the card's fold. ✅ Readable in a glance. ✅ Exact words still one tap away before Use it. ❌ The summary is Claude's wording and could leave out a detail, which only the folded view shows.
B) Every change in small pieces
No summary: each changed duty gets a short title and its own sentences as separate rows; the role line shows only the added phrases. Effort S, risk low. ✅ Nothing is paraphrased. ✅ Easier to scan than a block. ❌ For Kelly it is still about ten rows of text to read.
C) Keep today's exact lines
Leave the card as it is. Effort S (zero implementation work). ✅ No change. ✅ The exact words, as chosen in November. ❌ The card you said is impossible to make sense of.

Mode: HOLD SCOPE (owner, 2026-12-17; gstack-ceo-mode-handoff run with decisions D1, D2).

## The accepted change (exact, after the outside voice)

1. Card layout, pack update cards only (`WorkStyleUpdateCards.tsx`). `JobChangeAskCard` (asks Michael brings from the owner's own requests) also uses `jobLinesView` and is NOT changed: the new layout sits behind a `foldChanges` prop on `JobChangeReview`/`Preview`, set only by the pack update card.
   - First: "What changes" and Claude's `summary` sentences, in the dot list and "Show all" that `Preview` already has.
   - Then, when the update changes or removes any of the member's current lines, an unfolded line "Also changes {n} of {name}'s current lines" and the fold opens by default. Only pure additions stay folded.
   - The fold, a button with aria-expanded: "See exactly what changes" with a count of lines, plural aware ("2 added lines, 1 role line change").
   - Inside the fold: each added, removed or changed line split into its own sentences, one row each, with the existing marks and colours; the role line as its changed phrases only, one row each (as approved in D2): added phrases marked +, and any removed phrases struck red, so a removal is never hidden.
   - Empty summary with any line change: the fold opens by default. No change at all: the existing "Nothing changes for {name}".
   - Use it, Keep mine, the overlap note and the info icon are unchanged. Use it saves the job text exactly as today; the role line it saves changes by R2 (item 2).
2. Role line once (R2), wired end to end:
   - New field `updateRoleLine?: string[]` (the offer's routing sentences) in `ReviseRequest`, the preload type (`src/preload/index.ts`), `readReviseRequest` (main), `ReviseInput` and `toRevisePrompt`; set by the pack card only when `offer.routing?.length` (it is `[]`, never undefined, for updates without one). The existing `routing` input (the hire's binding lines) is untouched.
   - When it is set, the update mode prompt REPLACES its two role line rules (workStyleText.ts:224 and :234) with: "The app adds this to the role line itself: <sentence>. Return \"handles\": null. If it changes what {name} handles, say so in one summary sentence." So the summary can mention the role line change Michael routes by.
   - `withUpdateRouting` then appends the sentence to the member's own role line, so it is the only role line change. If Claude still returns a handles value, its removed words show struck in the fold, so nothing is hidden.
   - This is a deliberate change to what Use it saves for the role line: the member's own line plus the routing sentence, instead of Claude's rewrite plus the sentence. Listed as an agent behavior change.
3. Sentence rows: `sentences(text)` for plain lines and `sentenceParts(parts)` for a word diff (`WordPart[]`), splitting at ". " or "; " before a capital letter or digit, never inside double quotes (apostrophes do not count). Display only; joining the rows gives back the text exactly.

## 0I. Temporal interrogation

- Hour 1: where does the split live? A pure function in `src/shared/` so tests load it without the renderer.
- Hour 2: the word diff today runs per line; split first, then diff each sentence pair by position, or diff the whole line and split the result? Decided: diff the whole line, then split the marked runs at sentence ends, so a moved word never misaligns two sentences.
- Hour 3: the summary for an update is written with "is different now" wording (workStyleText.ts:227), which already reads as a change list. No prompt change needed beyond R2.
- Hour 4: SUMMARY_MAX is 8, SUMMARY_SHOWN 6; Kelly's runs gave 4. Kept.
- Hour 6+: older pack update entries (not testimonial) get the same card; their summaries come from the same prompt, so no per entry text is needed.

## Review sections

### 1. Architecture
```
  offer (registry) ──> analyze ──> workStyleRevise (main, hidden Claude)
        │                                  │  prompt: + "handles": null when offer.routing (R2)
        │                                  v
        │                       ReviseOk {summary, instructions, handles=null}
        v                                  │
  withUpdateRouting(own role line + routing sentence)
                                           v
  WorkStyleUpdateCards ── jobLinesView ──> [What changes: summary dots]
                                           [▸ See exactly what changes (n duties, 1 role line)]
                                               └─ rows: sentences(line) with marks; role: added phrases only
                                           [Keep mine] [Use it → saves instructions + handles, unchanged]
```
No new process, store or IPC. Coupling: the card now depends on `summary`, which update mode already returns.

### 2. Errors and rescue
| Path | Failure | Rescue | User sees |
|---|---|---|---|
| analyze | Claude returns handles anyway despite R2 | `withUpdateRouting` appends to it as today | role line rows show both; no data loss |
| analyze | empty summary, lines changed | fold opens by default | exact rows |
| sentences() | line with abbreviations ("e.g. Mr. Smith") | split only before a capital after ". " in mid sentence is rare; worst case one extra row | readable rows, saved text unchanged |
| render | summary over 6 | "Show all" as Edit agent's card | all sentences |
No new failure is silent: every path still shows either the summary or the exact rows.

### 3. Security
No new input surface. Summary text is Claude output rendered as text (React escapes it), as on Edit agent's card today.

### 4. Data flow and edge cases
- Nil summary: covered above. Empty role change: no role rows, the count omits "role line".
- Owner edited job, update removes a line: removed rows show under the fold with the minus mark; the update mode summary rule gains: "Name every current line you changed or removed." (line 227 today says only "Say only what changed or was described"); the "Also changes" line shows it regardless.
- Very long single sentence (no break): one row, wraps; no truncation, so nothing is hidden.
- Double click on the fold: a toggle, idempotent.
- Stale card after the member's job changes: unchanged behavior (the analysis is dropped when the job changes).

### 5. Code quality
Reuse `Preview`'s summary list and Show all (via the `foldChanges` prop), `wordDiff`, `Group` and `Changed`. Two pure functions (`sentences`, `sentenceParts`), one request field through five places, and two prompt rules replaced. No duplication.

### 6. Tests
| Behavior | Assertion | Rejects | no_claim |
|---|---|---|---|
| Summary leads the pack card | rendering `jobLinesView` output for Kelly's fixture puts the summary list before the fold, and the fold is closed | a card that opens on the exact lines | pixel layout (unit render only) |
| Fold count | saas fixture: "1 added line, 1 role line change"; home services: "2 added lines, 1 role line change" | a wrong or missing count | none beyond protects |
| Owner lines changed | a fixture whose answer drops one of the owner's lines shows "Also changes 1 of Kelly's current lines" and the fold open | a removal hidden in a closed fold | none beyond protects |
| Role line removals visible | a fixture where Claude ignores R2 and narrows the role line shows the struck words in the fold | removed role words hidden | none beyond protects |
| R2 survives the trip | `readReviseRequest` keeps `updateRoleLine`; a request without it gets no R2 rule | the field dropped in main | none beyond protects |
| JobChangeAskCard unchanged | its `changesOf` output renders as today (no fold) | the ask card folded by accident | none beyond protects |
| Rows per sentence | the saas testimonial line (1,325 chars) becomes 10 rows; joining the rows gives back the line exactly | lost or duplicated text | none beyond protects |
| Role line added phrases only | role rows equal the routing sentence only when handles is null | the whole role line shown | none beyond protects |
| R2 prompt rule | `toRevisePrompt` with an update that has routing contains the "handles": null rule; without routing it does not | the rule leaking into owner changes | model compliance (prompt text only) |
| Empty summary with changes | the fold is open | a blank card | none beyond protects |
| Use it, job text unchanged | saved instructions are byte equal to today's for the fixture; saved handles equal the own role line plus the routing sentence | a display change altering saved text | none beyond protects |
Files: `test/work-style-update-card.test.cjs` (extend), new `test/sentence-rows.test.cjs`, `test/work-style-revise.test.cjs` (prompt rule). Prompt check: the repo has no CLAUDE.md eval list. A new opt in eval, `test/testimonial-update-eval.test.cjs`, modelled on `test/overlap-split-eval.test.cjs` (runs only when its environment variable is set), calls `reviseWorkStyle` for Kelly's testimonial update N=5 times and asserts handles is null, a summary exists, and `lineChanges` shows nothing removed or changed besides the added duty.

### 7. Performance
Sentence split on at most a few kB per card, once per render. Nothing measurable.

### 8. Observability
No new logs needed: the card's failures already log `work-style-revise-failed` with the reply shape. A handles value returned despite R2 is visible only on the card; acceptable for a display rule.

### 9. Deployment
Ships in 0.6.6 with the testimonial update; no migration, no flag. Rollback: revert the commit. Jobs already saved through the new card keep the routing sentence on their own role line, which is valid and what Michael routes by.

### 10. Long term
Reversibility 5/5. Every future pack update gets a readable card for free. Debt: none new; the duty text length (F1) stays by the owner's choice (D1).

### 11. Design and UX
- Hierarchy: 1) title, 2) "What changes" summary, 3) the fold with a count, 4) Keep mine and Use it.
- States: loading (existing "Working out the change" progress), error (existing Try again), empty (existing "Nothing changes"), success (summary + fold), partial (empty summary: fold open).
- Accessibility: the fold is a button with aria-expanded, as "See the whole new job" is; rows keep the text marks (+, minus, ~) for colour blind owners.
- Matches the mockup option A; `/plan-design-review` can run on it before building.

## Outside voice (Claude subagent, Plan type; Codex kept to the adversarial pass by the owner's rule)

| # | Sev | Finding | Disposition |
|---|---|---|---|
| O1 | High | R2's "existing routing input" is the hire's binding lines; the renderer sends only `update: true` | Fixed: new `updateRoleLine` field through five places, with a survives the trip test (verified: workStyleConvert.ts:268, WorkStyleUpdateCards.tsx:73) |
| O2 | Medium | `offer.routing` is `[]` for updates without one | Fixed: gate on `offer.routing?.length` (verified: workStyleUpdates.ts:144) |
| O3 | Medium | Two existing role line rules would contradict R2 | Fixed: R2 replaces them in that mode |
| O4 | High | Added phrases only can hide role line removals | Fixed: removed phrases show struck in the fold; added only rows kept as D2 approved |
| O5 | High | A closed fold can hide changes to the owner's own lines | Fixed: an unfolded "Also changes n of {name}'s current lines" and the fold open whenever lines are changed or removed; pure additions stay folded. Within D2's "exact words reachable before Use it" |
| O6 | High | `jobLinesView` is shared with JobChangeAskCard | Fixed: `foldChanges` prop, pack update card only; test that the ask card is unchanged (verified: JobChangeAskCard.tsx:98) |
| O7 | Medium | "Use it saves the same" is false for the role line | Fixed: restated; role line change listed as deliberate |
| O8 | Medium | 0A to 0C still describe the option D1 did not pick | Fixed: superseded note |
| O9 | Medium | No CLAUDE.md, no reproduction script in the repo | Fixed: opt in eval modelled on test/overlap-split-eval.test.cjs (verified: file exists, CLAUDE.md does not) |
| O10 | Low | 10 rows, not 9; counts differ by pack | Fixed in the test table |
| O11 | Low | "duties" counts lines; plural keys needed | Fixed: "added lines", plural aware |
| O12 | Low | A word diff needs its own splitter; double quotes only | Fixed: `sentenceParts` |
| O13 | Low | chips vs rows inconsistent | Fixed: rows |
| O14 | Low | The summary never mentions the routing sentence after R2 | Fixed: the sentence is passed to the prompt, which asks for one summary sentence about it |

No finding needed a new owner decision: each corrected a fact or kept an approved promise (D2: exact words reachable before Use it).

Approval readiness: PASS. R1 (D1 answer, keep the duty text), R2 (owner's small mechanics rule, plus issue 1), R3 (D2 answer, summary first, pieces folded). Mode HOLD SCOPE (owner). Outside voice fixes O1 to O14 stay inside those answers.

## NOT in scope
- Shortening the testimonial duty text or moving it to the Friday job (D1: kept as built).
- Edit agent's card and JobChangeAskCard layouts (HOLD SCOPE).

## What already exists
`Preview`'s summary list and Show all, `wordDiff`, `lineChanges`, `roleLineChange`, `withUpdateRouting`, the update mode prompt's summary rule, `test/overlap-split-eval.test.cjs` as the eval pattern.

## Dream state delta
Every pack update card reads as a few sentences with exact words one tap away. Left for later: the same layout on Edit agent's and the ask card, and a house line length for pack duties.

## Behavior changes (agent and owner facing)
| Who | Rule today | After | What the owner sees |
|---|---|---|---|
| Claude, update rewrite | May rewrite "What X handles" when an update has its own routing sentence | Leaves it alone and returns null; mentions the routing change in the summary | The role line changes once, by the app's sentence |
| Owner, pack update card | Exact changed lines in full | Summary first; exact rows folded, open when own lines change | A short card; "See exactly what changes" |

## Completion summary
- Mode: HOLD SCOPE. Decisions: 2 owner (D1, D2), 1 under the standing small mechanics rule (R2).
- Findings: audit F1 to F4; outside voice 14, all fixed in the plan, 0 unresolved.
- Reality: premise table 4 claims with receipts (F1 to F4), unverified=0; already-done: nothing on origin/main touches these files since the ask; surface-check: no CLI or routes; numbers measured from resources/packs and Claude runs.
- Critical gaps: 0.

## Eng review (2026-12-17)

### Scope challenge
- What exists: `Preview` already renders the summary list, Show all and the "See the whole new job" fold (JobChangeReview.tsx:474, :533); `changesOf` is the seam both cards use (JobChangeReview.tsx:71; WorkStyleUpdateCards.tsx:81; JobChangeAskCard.tsx:98); `withUpdateRouting` already falls back to the own role line when handles is null (workStyleUpdates.ts:158).
- Complexity [estimated]: 7 source files (WorkStyleUpdateCards.tsx, JobChangeReview.tsx, workStyleText.ts, workStyleConvert.ts, preload/index.ts, en.json, CHANGELOG.md) plus 3 test files; 0 new classes. 8+ files trips the structure selector; decided without a question under the owner's standing rule (memory no-code-arrangement-questions, 2026-10): the smaller arrangement, `sentences` and `sentenceParts` live in workStyleText.ts beside `wordDiff` (no new module), their tests extend work-style-update-card.test.cjs (no new test file besides the opt in eval). Scope accepted as is.
- Search: no new pattern (a disclosure and a prompt rule); search skipped as not applicable.
- TODOS.md: nothing blocks this plan.

REALITY: premise-table pass 4 claims (F1 to F4) with receipts, unverified=0 docs/designs/testimonial-card-clarity.md:12
REALITY: already-done pass origin/main has no commit on the four touched source files since 2026-12-17, checked at commit 64871991a542 src/shared/workStyleText.ts:221
REALITY: surface-check pass no CLI flag or route; IPC field checked in readReviseRequest src/main/workStyleConvert.ts:194
REALITY: binding-decisions pass D1, D2 (owner, 2026-12-17) and R2; the 2026-11-07 exact lines decision is superseded by D2, not reintroduced docs/designs/work-style-update-card-clarity.md:29
REALITY: numbers pass 1,319 to 1,325 char lines [measured: resources/packs/saas-consulting.json:1]; 10 sentence rows [measured: outside voice O10]; file counts [estimated] docs/designs/testimonial-card-clarity.md:12
REALITY: deferred-asks pass no linked issue; the owner's two issues are both answered (F1 to F3) docs/designs/testimonial-card-clarity.md:5
REALITY: pr-count pass one PR, rides 0.6.6 with the testimonial work, after 6c1a7f76

### 1. Architecture
- [Medium] (9/10, code) E1: `readReviseRequest` rebuilds the request field by field (workStyleConvert.ts:194 to :232), so `updateRoleLine` must be read there with caps: at most 4 strings of at most 400 chars, kept only when `update` is true. Then workStyleConvert.ts:268 passes it to `toRevisePrompt` beside the existing `routing: bound.lines`. Disposition: accepted (completes the approved R2; no new choice).
- [Low] (8/10, code) E2: where the fold decision lives. Two shapes: (a) a `foldChanges` prop on `JobChangeReview` plus a count computed in the card; (b) `changesOf` returns `{ node, none, touched }` and the pack card's `changesOf` caller sets `fold: true`. Pick (b): the line facts (`lineChanges`) are already computed inside `jobLinesView`, so returning `touched` (changed plus removed lines of the member's own job) keeps one owner of that fact; `Preview` only reads `fold` and `touched` and renders the summary, the "Also changes" line and a disclosure around `node`. JobChangeAskCard's `changesOf` returns no `fold`, so it renders exactly as today. Red flags screened: no pass through, no hand synced list (counts derived from `lineChanges`). Disposition: accepted (arrangement only).
- Production failure: Claude returns handles despite R2. Handled: `withUpdateRouting` appends to it and the fold shows struck removals (plan item 2).

### 2. Code quality
- [Medium] (9/10, code) E3: workStyleText.ts:234 is one string that holds three rules ("Put each duty in the job once", the Job sentences rule, and "Change handles only..."). R2 must drop only the handles sentence, so that string is split into its sentences with the handles one made conditional; line 224's non fresh handles rule is likewise swapped. A test pins that with `updateRoleLine` the prompt contains the null rule and not "Change handles only", and without it the prompt is byte equal to today's. Disposition: accepted.
- [Low] (8/10, code) E4: the plain sentence splitter and the word diff splitter must agree on boundaries; `sentenceParts` splits the merged `WordPart[]` text at the same boundary rule, so a boundary inside a removed run still splits. Test: joining each row's parts gives back the line's parts. Disposition: accepted.

### 3. Tests
```
  CODE PATH                                   TEST (file)                                   STATUS
  sentences(text)                             rows rejoin exactly; quotes, apostrophes      new (work-style-update-card)
  sentenceParts(parts)                        rows rejoin parts; split inside removed run    new (work-style-update-card)
  jobLinesView -> {node, none, touched, fold} touched counts changed+removed only            new (work-style-update-card)
  Preview fold                                summary before fold; closed when touched=0;   new (source pin, as today's card tests)
                                              open + "Also changes" line when touched>0
  JobChangeAskCard changesOf                  no fold key, so unchanged                      new (source pin)
  readReviseRequest updateRoleLine            survives, capped, dropped when not update      new (work-style-update-card, next to :89)
  toRevisePrompt R2                           null rule in, handles rules out; else byte eq  new (work-style-revise)
  withUpdateRouting(null)                     own line + routing sentence saved              existing, extend
  model compliance                            handles null in 5 runs, summary present        opt in eval (testimonial-update-eval)
```
- [Low] (8/10, code) E5: existing test work-style-update-card.test.cjs:58 ("the role line is a marked change on the card") still holds; its regex pins may need the new row markup. Disposition: accepted (update the pin, keep the assertion).
Regression rule: the role line saved through the pack card changes by R2, so `withUpdateRouting(null)` gets a regression test.

### 4. Performance
No issues found: one split per render on a few kB.

### Failure modes
| Codepath | Failure | Rescued | Test | User sees | Logged |
|---|---|---|---|---|---|
| readReviseRequest | field missing or too long | dropped or capped | yes | card as today | n/a |
| prompt R2 | Claude ignores it | withUpdateRouting + struck rows | eval | both phrases, removals struck | no (display) |
| Preview fold | empty summary, lines changed | fold opens | yes | exact rows | n/a |
No critical gaps.

### Worktree parallelization
Sequential: the prompt (workStyleText.ts) and the card (WorkStyleUpdateCards.tsx, JobChangeReview.tsx) are separate lanes, but one small PR; no parallel worth it.

### Outside voice (eng pass, Claude subagent; Codex kept to the adversarial pass by the owner's rule)

| # | Sev | Finding | Disposition |
|---|---|---|---|
| V1 | High | `jobLinesView` builds the rows, so the ask card would get sentence rows and phrase only role rows too; a "no fold key" pin would not catch it | Fixed: `jobLinesView(agent, ok, name, t, opts?)` with `{ pieces: true }` passed only by the pack card (WorkStyleUpdateCards.tsx:81); without it, today's whole line `Group`/`Changed` output. Test pins that JobChangeAskCard.tsx:98 passes no options, and the existing pin test/work-style-update-card.test.cjs:62 stays on the default path |
| V2 | High | `touched` leaves out the role line, so a narrowed role line can hide in a closed fold; only 4 of 11 updates have a routing sentence | Fixed: `touched` counts the role line when `wordDiff(before, after)` has any removed part; test: a narrowed role line opens the fold and is counted in "Also changes n" (verified: 4 `routing:` entries in workStyleUpdates.ts) |
| V3 | Medium | Plan misquoted prompt line 227 | Fixed: the update summary rule gains "Name every current line you changed or removed." |
| V4 | Medium | node tests cannot load WorkStyleUpdateCards.tsx (`@/` imports; test/load-ts.cjs:60 resolves only `.` and `@shared/`) | Fixed: a pure `updateCardFacts(before, after, roleBefore, roleAfter)` in workStyleText.ts returns touched, the fold count and role phrase rows; tests run on it; the TSX keeps source pins. The "byte equal" prompt test is replaced: without `updateRoleLine` the prompt has no R2 text and keeps today's two handles rules |
| V5 | Medium | The eval's "nothing changed besides the duty" contradicts the prompt's "or by changing the one line it belongs to" | Fixed: assert no removed lines and at most one changed line, which contains the duty's opening words |
| V6 | Low | R2's summary sentence vs "already covers it: summary []" | Accepted as is: withUpdateRouting appends only when the sentence is new (appendOnce); then the role line counts in `touched`, so the fold opens and nothing is hidden |
| V7 | Low | One merged offer turns R2 on for every duty in it | Fixed: R2 rule reads "Return handles null unless another duty under CHANGES brings requests these sentences do not cover; then add only those words, never repeating the sentences." Cap raised to 8 strings, the same list `withUpdateRouting` appends |
| V8 | Low | Quote tracking over a merged diff breaks; curly quotes | Fixed: `sentenceParts` finds boundaries on the new text (same and added runs) only, then maps them onto the parts; quotes counted for `"` and `“`/`”`; registry duty rows measured: saas 10, pro 11, home 11 |

## Implementation Tasks
- [ ] T1 `sentences`, `sentenceParts` in workStyleText.ts with tests (S, 20 min)
- [ ] T2 `updateRoleLine` (max 8 strings, 400 chars) through preload type, readReviseRequest, ReviseRequest, ReviseInput, toRevisePrompt; replace the two handles rules with the V7 rule; add the V3 summary rule; tests (S, 30 min)
- [ ] T3 `updateCardFacts` in workStyleText.ts (touched incl. role line removals, counts, role phrase rows) with tests; `jobLinesView(..., { pieces: true })` from the pack card only; pack card sets `fold` and `updateRoleLine` when `offer.routing?.length` (S, 40 min)
- [ ] T4 `Preview` fold: summary, "Also changes" line, disclosure with count; en.json plural keys; tests (S, 30 min)
- [ ] T5 opt in eval, CHANGELOG, typecheck, full tests, dev office check of Kelly's card (S, 30 min)

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|---|---|---|---|---|---|
| CEO Review | `/plan-ceo-review` | Scope and strategy | 1 | ISSUES OPEN (all resolved in plan) | 4 audit, 3 decisions |
| Outside voice | automatic | Independent challenge | 2 | issues_found (in-host Claude subagent) | CEO 14, eng 8; all resolved |
| Eng Review | `/plan-eng-review` | Architecture and tests (required) | 1 | ISSUES OPEN (all resolved in plan) | 5 (E1 to E5) + outside voice 8 (V1 to V8), 0 critical |
| Design Review | `/plan-design-review` | UI and UX gaps | 0 | not run | |

OUTSIDE COVERAGE: in-host Claude subagent only; Codex not run (owner rule: adversarial pass only).
VERDICT: CEO and eng reviewed; every finding resolved in the plan; ready to build.

NO UNRESOLVED DECISIONS
