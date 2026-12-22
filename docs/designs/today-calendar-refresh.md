# Read the calendar now: a manual refresh for the Today card

Status: CEO review in progress (2026-12-17). Not built. The "Accepted scope: the spec" section wins over every other part of this file.
Related: `today-calendar.md` (the Today card, its A1 refresh rule and the after build notes, which
this builds on), `less-verbose-ui` (owner rule).

## The ask (owner, 2026-12-17)

"give ability to manually refresh cal"

## System audit (before Step 0)

- Review run in worktree `linux-release-signing-status-b0de0b`; code read from the running branch
  `mit/remove-dead-bits` (main checkout, `c79daf10`), where this lands. No refresh work exists on
  `origin/main` or the running branch since 2026-12-15 (`git log` on the three Today files).
- The design doc finder returned `gmail-signin.md` (another feature). The source of truth for this
  one is `today-calendar.md`: final spec, then the two "After build" owner notes.
- Prior learning applied: calendar-refresh-15-minutes (confidence 10/10, from 2026-12-16). The owner
  found 5 minutes too aggressive; 15 minutes is the automatic cadence. This plan does not change it.
- Landscape: Google Calendar allows 600 query units per user per minute, on a sliding window, and
  4xx and 5xx answers still count ([Calendar API quotas](https://developers.google.com/workspace/calendar/api/guides/quotas)).
  Sync tokens cut cost, not staleness; push notifications need a public webhook a desktop app does
  not have ([Synchronize resources efficiently](https://developers.google.com/calendar/api/guides/sync)).
  So a manual read is the only way to be fresh sooner than the cadence.

### How refresh works today

```
 renderer (useToday store)                     main (TodayCalendar)                 Google
 ─────────────────────────                     ────────────────────                 ──────
 every 60 s, on show, on focus ──today:get──▶  sync() with config
                                               any connected copy due?  ──yes──▶   calendarList (hourly)
                                                 due = no copy, or not covering     events per calendar
                                                 today..tomorrow, or read ≥15 min,
                                                 or failed and retry wait passed
                                               ◀── view() of copies at once
 card, chip, closing bar re-render ◀──────────  (the read lands; the next tick shows it)
```

- `src/main/todayCalendar.ts:17` `TODAY_STALE_MS = 15 min`; `:18` network retry 1 min; `:19`
  calendar list hourly; `:80` `due()`; `:92` `get({ wait, waitMs })`; `:120` `kick()` with one
  read at a time and an `again` flag (`:124` re-runs a plain `get()`).
- `src/main/index.ts:5634` `today:get` (app page only, `waitMs` capped at 15 s);
  `src/preload/index.ts:1501` `todayGet`.
- `src/renderer/src/shell/useToday.ts:31` `refreshToday({ wait, waitMs })`, 60 s tick (`:48`),
  visibility refresh (`:58`), a 3 s poll until the first read (`:39`).
- `src/renderer/src/components/TodayCard.tsx:84` header: clock icon, "Today", date, InfoTip.
  `:77-79` the card is not rendered at all with no events and no failed read (owner 2026-12-16).
- Worst staleness today: an event added in Google shows up to 15 minutes plus one tick later; a read
  that failed with an "other" error waits 15 minutes (`todayCalendar.ts:83`); a calendar newly
  shared with the account waits up to an hour for the list (`:139`).
- Existing refresh controls to match: Connectors "Refresh" ghost button that reads "Reading…" while
  running (`ClaudeConnectorsSettings.tsx:93`); the memory graph's 28 px icon button with a circular
  arrow (`MemoryGraphPanel.tsx:353`, `iconBtn` at `:490`).

## 0A. Premise

- **Real problem:** the owner changes or adds an event in Google (or a meeting moves) and the Today
  card, chip and closing bar keep showing the old day for up to about 16 minutes. The owner has no
  way to say "look again now", so they leave the app for Google Calendar, which is the thing the card
  was built to save.
- **Second pain:** after a failed read ("Couldn't read the calendar for a@x.com") that is not an auth
  failure, the card waits 15 minutes before trying again; the only exits today are Sign in again or
  waiting.
- **Target outcome:** one obvious control that reads every connected calendar now, shows that it is
  reading, and lands the result on the card, the chip and the closing bar together.
- **Do nothing cost:** stale card for up to 16 minutes after a change; the owner learns to distrust it.
- **Direct or proxy:** direct. A faster automatic cadence would be a proxy, and the owner already
  rejected 5 minutes as too aggressive.

Premise table:

| premise | claim | receipt | verdict |
|---|---|---|---|
| P1 | Automatic reads happen at most every 15 minutes per account | `src/main/todayCalendar.ts:17,88` | verified |
| P2 | Nothing lets the owner force a read | no caller passes a force option; `today:get` takes only `wait`/`waitMs` (`src/main/index.ts:5634-5638`) | verified |
| P3 | The card hides when it has no events and no failed read | `src/renderer/src/components/TodayCard.tsx:77-79` | verified |
| P4 | One read runs at a time and a request during it queues one more | `src/main/todayCalendar.ts:120-126` | verified |
| P5 | Members read Google live through `md-google`, not through this cache, so "cal" here is the owner's Today card | `src/main/google.ts` member tools; `today-calendar.md` "Not changed" | verified |
| P6 | Manual reads cannot exhaust Google quota at human click rates | 600 units per user per minute (quota page); one read is 1 list call per account per hour plus about 1 call per calendar | verified |

unverified=0

## 0B. What exists to reuse

| Sub-problem | Reuse | Plan |
|---|---|---|
| Read every account now | `TodayCalendar.kick()`/`readDue()` | add a force path, not a second reader |
| Coalesce clicks during a read | `running` + `again` (`todayCalendar.ts:120`) | carry the force through `again` |
| Wait for the result in the window | `get({ wait, waitMs })`, `refreshToday({ wait })` | reuse with `force` |
| Show it on card, chip and closing bar | `useToday` store publish | nothing new |
| Reading state wording | `connectors.refreshing` "Reading…" | reuse the pattern, own `today.*` key |
| Icon button look | `MemoryGraphPanel.tsx` circular arrow, `iconBtn` | reuse the glyph, size to the card header |

REALITY: premise-table pass 6 premises, unverified=0 src/main/todayCalendar.ts:17
REALITY: already-done pass no refresh work on origin/main or the running branch since 2026-12-15 src/main/todayCalendar.ts:92
REALITY: surface-check pass today:get and todayGet exist and take only wait and waitMs src/main/index.ts:5634
REALITY: binding-decisions pass 15 minute cadence (owner 2026-12-16) and the simple card (owner 2026-12-16) kept; decision log has no calendar rows docs/designs/today-calendar.md:1299
REALITY: numbers pass 15 min stale [measured: src/main/todayCalendar.ts:17]; 60 s network retry [measured: src/main/todayCalendar.ts:18]; hourly list [measured: src/main/todayCalendar.ts:19]; 60 s read deadline [measured: src/main/todayCalendar.ts:20]; 30 s per call [measured: src/main/google.ts:28]; 600 units per user per minute [measured: Google quota page] src/main/todayCalendar.ts:17-20
REALITY: deferred-asks pass no linked issue docs/designs/today-calendar-refresh.md:7
REALITY: pr-count finding two PRs: D1, D6, E1 to E3, O1, O2 first; E4 after the owner's probe (no ship-policy file, default one PR per wave) docs/designs/today-calendar-refresh.md:1

## 0C. Dream state

```
  CURRENT STATE                     THIS PLAN                          12-MONTH IDEAL
  Card fresh within ~16 min;   ---> One control reads every       ---> The card is simply right: changes in
  no way to look again; an          connected calendar now and         Google show within a minute without
  "other" failure waits 15 min.     shows it is reading; failures      polling cost (incremental sync per
                                    can be retried at once.            calendar), and a manual read is rarely
                                                                       needed but always there.
```

This plan moves toward the ideal: the force path is the same path an incremental sync would use later.

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| D1 (owner) | Where the owner can ask for a read, given the card hides when empty (P3) | A: icon in the card header, plus a fresh read when Needs you opens and the copy is over 1 minute old | B: header only; C: header plus Settings row (both declined) | approved | Owner answered D1 "Button and read on open (recommended)" (2026-12-17); scope: the header button and the read on open, nothing else |
| E1 (owner) | A failed read line ("Couldn't read the calendar for a@x.com") that is not an auth failure offers "Try again", the same forced read | add a "Try again" link on non auth failure lines | defer, skip (declined) | approved | Owner answered D2 "Add to this plan (recommended)" (2026-12-17); scope: Try again on failure lines that do not offer Sign in again |
| E2 (owner) | The refresh button's tooltip says when the calendar was last read ("Read 4 min ago") | tooltip and spoken label name the oldest read; view carries readAt per account | defer, skip (declined) | approved | Owner answered D3 "Add to this plan (recommended)" (2026-12-17); scope: tooltip and spoken label only |
| E3 (owner) | Closing time always reads fresh for the Tomorrow line, not only when the copy is 15 minutes old | forced read within the same 5 s limit, never delays closing | defer, skip (declined) | approved | Owner answered D4 "Add to this plan (recommended)" (2026-12-17); scope: the closing bar Tomorrow read only |
| E4 (owner) | Incremental sync (Google sync tokens) so reads cost less | build now, behind a probe with automatic fall back to the full read | defer (recommended, declined), skip (declined) | approved | Owner answered D5 "Add" (2026-12-17); reopened by spec review round 1 (same call count, fewer bytes only, probe edits a real calendar); owner answered D7 "Keep it in this change" (2026-12-17) with those facts. Scope: sync tokens in the Today reader, behind `TODAY_SYNC_TOKENS`, built only after the owner runs the probe in a dev build on a test calendar |
| D6 (owner) | A read the owner asked for (button, Try again) fails with a network error | quiet rule: line only after 2 failures in a row (`todayCalendar.ts:113`) | A: asked reads (button, Try again) show their line at once; tick and open reads keep the quiet rule | B: quiet rule for all (declined) | approved | Owner answered D6 "Show at once after a press (recommended)" (2026-12-17); scope: asked reads only |
| O1 (owner) | How a press gets its answer (outside voice 1, 2: High) | no shorter deadline; `reading` in the view; 3 s poll; Reading until done; a press during a read queues the follow up | keep the 15 s deadline and promotion (declined) | approved | Owner answered D8 "Wait for the real answer (recommended)" (2026-12-17); replaces the round 2 and 3 deadline mechanics |
| O2 (owner) | A read when the window comes back to the front (outside voice 4) | `maxAgeMs: 60_000` on window focus and visibility, 5 s wait | defer, cut (declined) | approved | Owner answered D9 "Include (recommended)" (2026-12-17); scope: focus and visibility reads only |

## 0E. Mode

Mode: SELECTIVE EXPANSION; approved decisions at handoff: D1 (later: E1 to E4, D6, D7; see the ledger). Owner chose it from the four mode menu
(2026-12-17, question logged, not auto decided).

## 0G. HOLD checks inside SELECTIVE

1. Complexity: about 9 files for D1 and E1 to E3, about 4 more with E4 (reader, cache, tests, a dev probe script); no new class or service.
2. Minimum change for D1: a force option on the main read, the IPC and preload argument, the store
   call, the header button, the read on Needs you open, one or two strings, tests, docs. Nothing in it
   can be deferred without breaking D1, so no deferral question.
3. Invariants kept: the 15 minute automatic cadence (owner 2026-12-16); the card still hides with no
   events and no failure (owner 2026-12-16); never counted in Needs you; no motion (6A); fields only,
   explanations behind an InfoTip (less verbose UI).

## 0F. Cherry-pick candidates (history; all answered, see ledger rows E1 to E4, D7)

Delight scan (five or more, each opt in):
1. E1 "Try again" on a failed read line. S, low risk. The failure line today offers only Sign in
   again; a network or Google error otherwise waits 1 to 15 minutes.
2. E2 Last read time in the button tooltip. S, low risk. Tells the owner whether pressing is worth it.
3. E3 Closing time reads fresh. S, low risk. The Tomorrow line is the last look before leaving.
4. E4 Incremental sync (sync tokens). M, medium risk. Offered as a TODO; the owner added it (D5, kept in D7).
5. Not offered (weak): a keyboard shortcut (Cmd+R reloads the window in development builds and is
   easy to hit by mistake); refresh from the next event chip (the chip opens the card, which has the
   button).

## Answered: D1 (owner chose A, 2026-12-17)
Commitment comparison:

```text
Commitment                               | Source/approval or pending | Current | A    | B    | C
Refresh icon in Today card header        | pending                    | none    | yes  | yes  | yes
Reachable when card is hidden (no events)| pending                    | no      | yes  | no   | yes (Settings)
Extra reads without a click              | pending                    | none    | on Needs you open, copy over 1 min | none | none
New surface outside Needs you            | pending                    | none    | none | none | Settings row button
Forced read semantics (all connected accounts, calendar list too, one at a time) | pending | n/a | same | same | same
Tests: force path in today-calendar.test.cjs, button in today-card.test.cjs | pending | n/a | + open path | same | + settings button
```

Coverage score (same work, different coverage of "the owner can refresh when the card is stale"):
A 10 (covers the hidden card case where the first new event is missing), B 6 (unreachable exactly
when a newly added first event is missing), C 9 (covered, but from a screen the owner rarely opens).

Question: D1 — D1: Where can the owner ask for a fresh calendar read? Project: dontbemichael, Today card on Needs you. ELI10: The card reads Google every 15 minutes. A refresh button on the card fixes "I just changed a meeting". But the card disappears when there is nothing today or tomorrow, so if you just added your first meeting, there is no card and no button. Stakes: a refresh that is missing in exactly the case it is needed. Recommendation: A because opening Needs you is already "show me my day", so a read then (at most once a minute) covers the hidden card with no new screen. Completeness: A 10/10, B 6/10, C 9/10.
Header: Refresh
A) Button and read on open (recommended)
A circular arrow in the Today card header reads every connected calendar now; opening Needs you also reads when the copy is over 1 minute old. Effort S, risk low, reuses the read path; tests cover both. ✅ Works even when the card is hidden. ✅ No new screen. ❌ Adds reads when the column opens often, at most one a minute.
B) Button on the card only
The same header button and nothing else. Effort S, risk low, smallest diff. ✅ Smallest change. ✅ No reads without a click. ❌ Cannot refresh when the card is hidden, which is when a newly added first meeting is missing.
C) Button plus Settings row
The header button, plus a "Read calendar now" button on the Google row in Settings, Connections. Effort S, risk low. ✅ Reachable when the card is hidden. ✅ No reads without a click. ❌ The owner has to know to go to Settings; two places to maintain.

## Answered: D2 / E1 (owner chose Add, 2026-12-17)
Question asked: "Should a failed calendar read line offer Try again?" A) Add to this plan (recommended)
B) Defer to TODOS.md C) Skip. Options differ in kind; no completeness score. Answer: A.

## Answered: D3 / E2 (owner chose Add, 2026-12-17)
Commitment comparison:

```text
Commitment                              | Source/approval or pending | Current | A (add) | B (defer) | C (skip)
Refresh button tooltip names last read  | pending                    | none    | yes     | TODO      | no
Visible text added to the card          | less verbose UI rule       | none    | none    | none      | none
Needs a read time in the view           | pending                    | no      | readAt per account in TodayView | no | no
```

Note: options differ in kind, not coverage, so there is no completeness score.

Question: D3 — E2: Should the refresh button's tooltip say when the calendar was last read? ELI10: hovering the new button could say "Read 4 min ago" (the oldest account's read time). It tells you whether pressing is worth it. Nothing new shows on the card itself, only in the tooltip. Recommendation: A because it is one tooltip string and it makes the button's effect visible after you press it (the time jumps to "just now"). Note: options differ in kind, not coverage.
Header: Read time
A) Add to this plan (recommended)
The button's tooltip and spoken label say "Refresh, read 4 min ago" ("just now" under a minute). Effort S, risk low; the view carries each account's read time. ✅ Shows the press worked. ✅ No visible text added. ❌ One more field in the view sent to the window.
B) Defer to TODOS.md
Write it up for later; the tooltip just says "Refresh". Effort S (zero implementation work now). ✅ Smaller change today. ✅ Kept for later. ❌ Pressing gives no sign it worked when nothing changed.
C) Skip
The tooltip says "Refresh" only. Effort S (zero implementation work). ✅ Simplest. ✅ Nothing to keep current. ❌ Same as B, with no TODO.
Answer: A.

## Answered: D4 / E3 (owner chose Add, 2026-12-17)
Commitment comparison:

```text
Commitment                               | Source/approval or pending | Current             | A (add)              | B (defer) | C (skip)
Closing bar Tomorrow line read            | E5 of today-calendar.md    | stale only, 5 s cap | forced, 5 s cap      | as today  | as today
Closing ever waits on the read            | E5: never delays closing   | no                  | no                   | no        | no
Extra Google reads                        | pending                    | none                | one per closing      | none      | none
```

Note: options differ in kind, not coverage, so there is no completeness score.

Question: D4 — E3: Should closing time always read the calendar fresh for its Tomorrow line? ELI10: when you close the office, the closing bar shows tomorrow's first 3 events. Today it reads Google again only if the last read is 15 minutes old, so a meeting moved 10 minutes ago can show at the old time as you leave. A fresh read there costs one read per closing and still never slows closing (5 second limit, it shows the old list if Google is slow). Recommendation: A because it is the last look before you leave, and it is one flag on a call that already exists. Note: options differ in kind, not coverage.
Header: Closing
A) Add to this plan (recommended)
Closing time asks for a forced read with the same 5 second limit; the line updates if it lands. Effort S, risk low; reuses the D1 force flag. ✅ Tomorrow is right as you leave. ✅ Closing still never waits. ❌ One extra read per closing.
B) Defer to TODOS.md
Keep the stale only rule and write it up for later. Effort S (zero implementation work now). ✅ Smaller change today. ✅ Kept for later. ❌ A recent change can still show wrong at closing.
C) Skip
Keep closing as it is. Effort S (zero implementation work). ✅ No extra reads. ✅ No change to a shipped flow. ❌ Same as B, with no TODO.
Answer: A.

## Answered: D5 / E4 (owner chose Add, 2026-12-17, against the Defer recommendation)
Commitment comparison:

```text
Commitment                               | Source/approval or pending | Current | A (add)            | B (defer)        | C (skip)
Incremental sync with sync tokens        | pending                    | none    | built now (M)      | TODO, P3         | none
Full read on every forced or due read    | today-calendar.md A1       | yes     | replaced by deltas | yes              | yes
Cadence (15 min automatic)               | owner 2026-12-16           | 15 min  | 15 min             | 15 min           | 15 min
```

Note: options differ in kind, not coverage, so there is no completeness score.

Question: D5 — E4: Incremental calendar sync, now, later or never? ELI10: every read today fetches two whole days of events. Google can instead hand back only what changed since last time (a "sync token"). That makes each read cheaper, but it is a rework of how the cache stores events and how it handles a token Google throws away. It does not make the card fresher by itself: the 15 minute cadence stays your call. Recommendation: B because the button solves the freshness problem now, and sync tokens are a medium sized rework with its own failure modes, worth doing only if read cost ever shows up. Note: options differ in kind, not coverage.
Header: Sync tokens
A) Add to this plan
Rework the reader to keep a sync token per calendar and fetch only changes, with a full reread when Google refuses the token. Effort M, risk medium. ✅ Cheaper reads. ✅ Path to fresher reads later. ❌ Grows a small change into a rework with new failure modes.
B) Defer to TODOS.md (recommended)
Write a P3 TODO with the context and build only the button now. Effort S (zero implementation work now). ✅ Keeps this change small. ✅ The idea is kept with its reasons. ❌ Reads stay full fetches.
C) Skip
Drop the idea. Effort S (zero implementation work). ✅ Nothing to track. ✅ No rework risk. ❌ Loses the path to the 12 month ideal.
Answer: A (Add). The 15 minute cadence is unchanged; E4 changes what a read fetches, not how often.

## Accepted scope: the spec

This section wins over every other part of this file; the sections around it are history. Every line
traces to D1, D6, E1, E2, E3 or E4 (ledger), or to a spec review fix inside them.

### Read freshness option (main, `src/main/todayCalendar.ts`) — D1, D6
- `get()` gains `maxAgeMs?: number` and `asked?: boolean`. A connected account's copy is due when
  `now - lastAttempt >= maxAgeMs`, where `lastAttempt` is `triedAt` (success or failure), as well as by
  the existing rules. Default `maxAgeMs` is `TODAY_STALE_MS` (15 minutes); the minute tick passes nothing.
  `maxAgeMs: 0` with `>=` means a press always re-reads every connected account, even straight after a
  read; that is intended.
- Callers: the button and Try again pass `{ maxAgeMs: 0, asked: true }`; the closing bar passes
  `{ maxAgeMs: 0 }`; Needs you opening passes `{ maxAgeMs: 60_000 }`.
- Only `maxAgeMs: 0` (press, Try again, closing) skips the failure retry wait (`todayCalendar.ts:83`);
  open and return reads keep it, so a lasting failure is not re-read every minute (eng re-run OV7). Only `maxAgeMs: 0` also
  reads the calendar list (a newly shared calendar shows at once); `60_000` keeps the hourly list.
- `needs-attention` accounts are still never read.
- `maxAgeMs` and `asked` are passed through `kick()` into `readDue()`, which uses them in its own due
  check (`todayCalendar.ts:131`). A request during a running read stores the smallest `maxAgeMs` and
  `asked` (any true wins) for the follow up read and clears them when the follow up is evaluated, read
  or not (eng outside voice 6), so a press's options never reach a later tick read. Many presses
  during one read make one follow up read.
- A `get({ wait })` waits until no read is running (through any queued follow up, as `settle()` does)
  or until `waitMs`, one deadline for the whole wait, not one per follow up: one real timer promise made once and raced on
  each turn, never `deps.now` (eng Q2, outside voice 7), so a press during a tick read returns the forced result, not the old one.
- D6: a failure from an `asked` read is recorded with `inARow` at least `TODAY_QUIET_FAILURES`, so its
  line shows at once. Tick and open reads keep the two in a row rule (parent F1).
- `view()` adds `readAt` per account (E2) and `reading` (O1). No `seq` (eng outside voice 2).
- O1 (owner): no shorter deadline for asked reads; every read keeps `TODAY_DEADLINE_MS` (60 s).
  `view()` adds `reading: true` while a read or its queued follow up runs. A press during a running read
  only stores the follow up (smallest `maxAgeMs`, any `asked`); no promotion, no second timer. D6 still
  applies to the asked follow up when it really fails.

### IPC and preload — D1
- `TODAY_STALE_MS` (15 minutes) and `TODAY_LOOK_AGE_MS` (60 s, the open and return age) move to
  `src/shared/todayEvents.ts`; main, the IPC check and the window import them, and `todayCalendar.ts`
  re-exports `TODAY_STALE_MS` so `test/today-calendar.test.cjs:11` keeps working (eng A2, outside voice 9).
- `today:get` accepts `maxAgeMs` only as a finite number from 0 to `TODAY_STALE_MS` and `asked` only as `true`;
  anything else is ignored. App page only, as now.
- One new channel, `today:windowFocus` (main to page), sent from main's window `focus` handler
  (`index.ts:3601`); preload `onTodayWindowFocus(cb)` returns an unsubscribe, which the store's `stop()`
  calls (eng re-run OV8).

### Window store (`src/renderer/src/shell/useToday.ts`) — D1
- `refreshToday({ maxAgeMs, asked, wait, waitMs })`. The latest caller guard (`useToday.ts:36`, which
  drops a waited answer when a tick starts during it) is removed: every answer is published in arrival
  order. Main builds each view when its call resolves and replies over one ordered channel, so arrival
  order is build order (eng outside voice 2). No `seq`, no `newerView`.
- Press (button and Try again): a loop of waited calls, first `{ maxAgeMs: 0, asked: true, wait: true,
  waitMs: 15_000 }`, then `{ wait: true, waitMs: 15_000 }` while the answer says `reading: true`.
  Reading ends when an answer says `reading: false` (O1) or a call fails (the card keeps its list). A
  press that starts no read (only a needs attention account) ends after one answer (eng A1). The 60 s
  deadline and one follow up bound it to about 8 turns. A press during Reading is ignored. Open, return
  and closing reads do not set Reading.
- The 3 s first read poll (`useToday.ts:39`) is unchanged, and is also rescheduled after a failed call.
- The store is built by a factory `createTodayStore(deps)` in its own file,
  `src/renderer/src/shell/todayStore.ts`, with only relative and `@shared/` imports and no DOM access at
  load (`test/load-ts.cjs:10,60` resolves nothing else). It takes `todayGet`, the document event target,
  `onTodayWindowFocus`, and a board shown subscription. `useToday.ts` builds the default instance lazily
  on first subscribe from the real ones and the app store (eng outside voice 5, re-run OV5).
- The snapshot gains `pressing` (true from a press until its loop ends; the icon and Try again dim on
  it, never on `view.reading`, which tick, open and closing reads also set) and `pressResult`
  (`'done' | 'failed' | null`), cleared to null when a press starts so a second press is announced
  again (eng re-run OV1, OV6). `pressResult` is `done` when at least one read ran and no connected
  account in the last answer has a failure; `failed` when a connected account has one or the call
  failed; null when the press started no read (eng re-run OV2).

### Refresh button (`TodayCard.tsx` header) — D1, E2
- A circular arrow icon button (the memory graph glyph, `MemoryGraphPanel.tsx:354`) before the
  InfoTip, 28 px target, `ink-3` icon, hover `card-2`, `indigo` focus ring. No spin (6A).
- While reading: `aria-disabled="true"`, `aria-busy`, presses ignored, tooltip "Reading…", and the icon
  turns `ink-4` with a default pointer until the read ends (design DR1, owner chose 2A). Never the
  `disabled` attribute, so keyboard focus stays on it. Nothing else in the header moves.
- The 28 px target sits in the 18 px header row with `margin-block: -5px`, so the card does not grow
  (design DR3, decided).
- When a press or Try again ends with `pressResult` `done`, a visually hidden `role="status"` line says
  "Calendar read" (`today.refreshDone`); with `failed` it says "Calendar not read"
  (`today.refreshFailed`), so a repeat failure on a line already shown is still announced (D6: a press
  gets an answer; eng re-run OV11). The line is empty when `pressResult` is null. It lives in the Needs you column root (`AskMeTab.tsx:466`),
  always mounted, not in the card, which renders nothing once a press leaves it empty
  (`TodayCard.tsx:77-79`); the store exposes the press result (eng re-run R1); never after open, return, closing or tick reads (design
  DR2, owner chose A).
- `today.info` is corrected to stay true: "Events from the Google calendars signed in under Settings,
  Connections, Google. Read on this computer when you open it and about every 15 minutes, never
  stored." (design DR4, decided).
- Tooltip and spoken label (E2) from the oldest `readAt` among accounts with a `readAt` and no
  `failure` in the view: "Refresh, read just now" (under a minute), "Refresh, read 4 min ago", "Refresh,
  read 2 h ago". "Refresh" when no account qualifies (outside voice 8: no yesterday or dated forms). A pure helper `refreshAge(view, now)` in
  `src/shared/todayEvents.ts`. Keys `today.refresh`, `today.refreshAge*` (i18n plurals),
  `today.refreshing` ("Reading…"), `today.tryAgain` ("Try again"); no dashes.
- Shows whenever the card shows, including the first read state. When a press or Try again leaves
  the card hidden, focus moves to the Needs you column: its root (`AskMeTab.tsx:466`) gets
  `role="region"`, a label and `tabIndex -1`, and the press handler focuses it by id after the loop,
  since the hidden card renders nothing (eng outside voice 8). When the card still shows and the
  pressed Try again's line is gone, focus moves to the Refresh button (eng re-run OV3).

### Read when Needs you opens — D1
- Trigger: the board goes from not shown to shown, where shown is the column open, not minimized,
  `floorView` the office or a file, and the column in board mode: `rightColumn === 'board'`, or
  `rightColumn === 'person'` with no person picked (`App.tsx:492-493`; eng re-run OV9), computed from the store (not from AskMeTab's
  `boardHidden`, which ignores `rightColumn`, and not inside AskMeTab, which unmounts in person mode).
  The check runs in an always mounted place: a store subscription set up with the `useToday` store. It
  covers opening the column, un-minimizing, coming back from another floor view, person to board, and
  the automatic opens (an ask arriving, Today events, `App.tsx:388-399`). The first evaluation at launch
  does not count: `start()` already reads then. The rule is a pure helper `boardOpened(prev, next)` in
  `src/shared/todayEvents.ts`. The window then calls `refreshToday({ maxAgeMs: TODAY_LOOK_AGE_MS, wait: true,
  waitMs: 5_000 })`.
- A newly found event makes a hidden card show; the shipped rule then keeps the column open
  (today-calendar.md, After build). The 60 second age keeps it to at most one read a minute.

### Read when the window comes back — O2
- When the app window comes back to the front: main's window `focus` event (`index.ts:3601`) sent to
  the page as `today:windowFocus` (preload `onTodayWindowFocus`, the one new channel), or
  `visibilitychange` to visible. The page's own `focus` event is not used: clicking into the email and
  case study frames (`EmailTabView.tsx:145`, `CaseStudyScreen.tsx:213`) blurs and refocuses the page
  without leaving the app (eng outside voice 4). The store asks with `{ maxAgeMs: 60_000, wait: true, waitMs: 5_000 }` instead of the plain
  refresh it does today on visibility (`useToday.ts:58`). At most one read a minute,
  shared with the read on open (both use the 60 s age).

### Try again on a failed read line — E1
- Shown only on the line of a **connected** account whose last read failed (`failure` present and
  `signIn` false and the account is connected). A `needs-attention` account is never read, so its line
  keeps Sign in again or nothing, as today. Same read as the button; `aria-disabled` while reading.
  While a press reads, Try again turns `ink-4` with a default pointer, as the icon does (DR1; eng
  re-run R2). The view gains `retry: true` on those failures so the window does not need the account status, and
  `todaySections` carries it into its `failures` entries, which the card renders (eng outside voice 9).

### Closing bar — E3
- `ClosingTomorrow` calls `refreshToday({ maxAgeMs: 0, wait: true, waitMs: 5_000 })` each time it
  mounts (an error then Try again on the closing bar mounts it again). It shows the
  cached list at once (as shipped, `TodayCard.tsx:223`), replaces it if the read lands, and keeps it if
  the read fails or is slow. Closing never waits on it. Behavior change against parent E5's wording
  ("a failed read shows nothing"): the shipped code already shows the cache; this keeps that.

### Incremental sync — E4 (owner D7: keep, behind a probe the owner runs)
- **Probe (gate, before building).** Never in the first PR: it lives on a throwaway branch and is
  committed only together with E4 when it passes, or deleted when it fails (eng re-run OV10). Runs
  inside the main process of a dev build, started with
  `DBM_TODAY_PROBE=<calendar id> npm run dev`; ignored when `app.isPackaged`, so packaged builds never
  run it. It uses the account's stored sign in through the existing token store, never copies tokens
  out, and prints pass or fail per check (event ids and fixed words only, no titles) to the dev
  terminal; the owner pastes the result into this doc. The owner picks a test calendar. Steps: (1) a full read
  with exactly the new full query: `timeMin`, `timeMax`, `singleEvents=true`, `eventTypes` repeated,
  `maxResults=250`, paging, **no `orderBy`**; check `nextSyncToken` arrives on the last page. (2) The
  owner edits one single event, cancels another, moves a whole recurring series to a new time, makes a
  "this and following" edit, and deletes a recurring series.
  (3) A delta with `syncToken`, `singleEvents=true` and the same `eventTypes`; check the changes come
  back, the old instance ids of the moved and split series come back cancelled, the series deletion comes
  back (as instances or as the series id), and nothing expands without bound. Flow: step (1) runs at
  start, prints "edit now" and a 3 minute countdown, then step (3) runs in the same process, so the
  token never leaves memory. A failed probe's result is written here and its code removed in that commit. Any failure, including `eventTypes` being refused with a token, fails the probe: E4 is not
  built and the owner is told why; D1, D6, E1 to E3 ship without it. The result is recorded in this doc.
- **Switch.** `TODAY_SYNC_TOKENS`, a constant in `src/main/todayCalendar.ts` (not a build define),
  true once E4 is built; false means every read is a full read, as today. Turning it off needs a patch
  release: there is no runtime switch. E4 ships in its own PR after the probe. If the probe has not been run by the time D1, D6, E1 to E3 are ready, they ship
  and E4 waits.
- **Full query change.** With the switch on, the full read drops `orderBy=startTime`; order comes
  from `dedupeRows` (`todayEvents.ts:147`). A calendar whose full read reaches `TODAY_EVENTS_CAP` is read
  again with `orderBy=startTime` (as today) so it keeps the earliest events, and gets no token.
- **Reader contract.** `deps.read` takes, per calendar, its token and its typed or untyped choice, and
  returns per calendar either `{ full: rows, token? }` or `{ delta: { upserts, removes }, token }`.
  `TodayReadResult` keeps its account level `ok`, `kind`, `signIn`, `cutShort`, `calendars`.
- **Merge.** A delta applies only after its last page. A failure part way: when the whole account
  fails (auth or network) the calendar keeps its old rows and token; when only that calendar fails
  (`other`), it loses its rows and token, as any calendar failing alone does today. Removed: a cancelled event, one the self attendee declined, one `todayRow()` turns
  into nothing, and every row whose `recurringEventId` equals a cancelled id. Others replace by
  `(calendarId, eventId)`. When a read lands, stored rows that do not overlap today and tomorrow are
  dropped, using the same overlap rule as `todaySections` (all day rows by `startDate` and `endDate`,
  never by `start`, which is 0 for them; a timed event that began yesterday and runs into today stays).
- **Calendars that leave the list:** on any calendar list read, rows and tokens of calendars no longer
  listed are dropped.
- **Full read instead of a delta:** no token (first read, app start); the copy no longer covers today
  and tomorrow (new day); Google answers 410; the calendar is new in the list or its typed choice
  changed; a delta reaching 1,000 changes (paging stops, the partial pages are dropped, then a full
  read); a calendar whose full read stops at `TODAY_EVENTS_CAP` never gets a token, so it stays on full
  reads.
- **Tokens cleared** wherever the calendar list is cleared today: a new sign in or any account change
  (`todayCalendar.ts:73`).
- **Errors keep today's rules exactly:** an auth or network failure fails the account and keeps its
  last rows and tokens; a calendar that fails alone loses its rows (as shipped, the skip in
  `readTodayEvents`, `google.ts` about 619-634) and its token.
- Tokens live in memory only, never on disk or in logs.

### Tests
- `test/today-calendar.test.cjs`: `maxAgeMs: 0` reads a fresh copy; `60_000` reads a 2 minute old copy
  and not a 30 second one; a press during a tick read runs one follow up and the waiting caller gets
  its result; many presses during a read make one follow up; `asked` network failure shows at once,
  tick failure stays quiet once (D6); `maxAgeMs: 0` re-reads the list, `60_000` does not; age is from
  `triedAt` for a failing account; `needs-attention` is never read; `retry` only on connected failures;
  `reading` is false once the read and its follow up end.
- IPC: `maxAgeMs` out of range, not a number, or `asked` not `true` is ignored (unit test on the
  argument check, pulled into a small pure helper).
- Eng review additions, main: `get({ maxAgeMs: 0, asked: true })` with only a needs attention account
  starts no read and answers `reading: false`; follow up options are cleared when the follow up starts
  no read, so the next tick read keeps the quiet rule and the hourly list.
- Eng review additions, store (`test/today-store.test.cjs`, the factory through `loadTs`, fake
  `todayGet` and event targets): an older call's answer arriving last is published (guard gone); a press
  ends on `reading: false`, on a failed call, and after one answer when no read starts; a press during
  Reading is ignored; the first read poll is rescheduled after a failed call; `today:windowFocus` and
  visible read with the 60 s age; the board trigger does not fire on its first evaluation; `stop()` then
  `start()` leaves one listener of each kind and one store subscription.
- `test/today-events.test.cjs` (pure helpers through `loadTs`): `refreshAge` (just now, min, h,
  none, every account failed); `todaySections` carries `retry`; `boardOpened` (including person mode with no person picked) (closed to board, un-minimize, office return from another floor view,
  automatic opens, person to board; not on other changes, not on the first evaluation).
- `test/today-calendar.test.cjs` also: `reading` is true through a read and its follow up and false
  after; a press during a running read queues one asked follow up (no deadline change); an asked read
  past the 60 s deadline shows its failure at once (D6), a tick read past it stays quiet once; a slow but
  working account (answers at 40 s) lands its list with no failure line.
- `test/today-card.test.cjs` (source checks): Reading state uses `aria-disabled`, not `disabled`, on the
  button and Try again; Try again only where the view says `retry`; the icon and Try again dim on
  `pressing` (DR1, R2), never on `view.reading`; the hidden status line sits in `AskMeTab.tsx`, always
  mounted (DR2, R1); focus goes to the Refresh button when Try again's line goes (OV3).
- `test/today-store.test.cjs` also (eng re-run OV4): `pressResult` is `done` after a clean press,
  `failed` after a press with a connected failure, null after a press that read nothing and after any
  automatic read; it is cleared when a press starts, so two clean presses both announce; a
  needs attention account does not block `done`.
- `test/today-calendar.test.cjs` also: an open read (`60_000`) does not re-read an `other` failure
  inside its 15 minute wait; `maxAgeMs: 0` does (OV7).
- E4 (only if built): delta upsert and remove; 410 then full read; the 1,000 cut; cancelled single
  event and cancelled series id; token cleared on a new sign in; capped calendar never gets a token;
  a delta failing part way (account level keeps rows and token; calendar level drops them); switch off
  means full reads; full query has no `orderBy`; a capped calendar is re-read with `orderBy` and keeps
  the earliest; all day and yesterday started rows survive the window drop; a calendar that left the
  list loses its rows and token; a moved series and a "this and following" edit leave no stale rows.

### Not changed
The round 2 known limit (Needs you already open, card hidden) is closed by O2: coming back to the
window reads anything over a minute old. Left: an owner who never leaves the window sees a Google change
made elsewhere (a phone, a teammate) at the next 15 minute read or a press.

The 15 minute automatic cadence (owner 2026-12-16). The card hides with no events and no failed read
(owner 2026-12-16). Never counted in Needs you. Members, grants, Michael, schedules, the broker and the
`md-google` tools.

## Spec review round 1 (2026-12-17, Claude subagent): score 5/10, FAIL

Findings and what was done (applied fixes are in the spec below; choices go to the ledger):
- Completeness 1 to 3 (a waiting `get` ends before the queued read; `useToday` drops a waited answer
  when a tick starts during it; `readDue()` recomputes due without `maxAgeMs`): applied, D1 contract.
- Completeness 4 (E4 cases: capped calendar has no token, deltas applied whole, 1,000 cut mid paging,
  tokens cleared on a new sign in, untyped fallback kept per calendar, series removal): applied to E4 if
  it stays (D7).
- Completeness 5 (tests named nowhere in the spec): applied, Tests section.
- Consistency 1 (Try again on accounts never read): applied as a correction of E1 (Try again only for
  connected accounts whose last read failed; elsewhere it could do nothing).
- Consistency 2 (E4 changed the calendar failing alone rule): applied, today's rule kept.
- Consistency 3 (eventTypes with a token): applied, the probe fails E4 if eventTypes is refused.
- Consistency 4 (CEO 10x overclaimed "within a minute of looking"): applied, claim lowered to what is
  built; no focus read added.
- Consistency 5 (stale history lines): applied, history marked superseded.
- Consistency 6 (E3 vs parent E5 "a failed read shows nothing"): applied, stated: the closing line
  shows the cached list at once, as the shipped code does (`TodayCard.tsx:223`); a failed forced read
  leaves it.
- Clarity 1 (D6 open): asked, ledger row D6.
- Clarity 2 to 8: decided as small mechanics (owner rule, plan reviews decide small choices):
  age from the last attempt; list read only on `maxAgeMs: 0`; open trigger named; `reading` counted and
  set only by the button and Try again; tooltip ages and keys; E4 read contract; `aria-disabled`.
- Scope note (E4 basis): reopened as D7.
- Feasibility 1 and 2 (probe query and who runs it): part of D7.
- Feasibility 5 (no off switch): decided, a constant `TODAY_SYNC_TOKENS` like `GMAIL_SIGNIN`, if E4 stays.

## Answered: D7 / E4 reopened (owner chose Keep, 2026-12-17, against the Defer recommendation)
Commitment comparison:

```text
Commitment                         | Source/approval or pending | Current (D5) | A (keep, owner probe) | B (defer) | C (cut)
Sync tokens in the Today reader     | D5 approved, reopened      | build        | build if probe passes | TODO P3   | none
Google calls per read               | measured: one events.list per calendar either way | same | same | same | same
Bytes per read                      | estimate                   | fewer        | fewer                 | as today  | as today
Probe edits a real calendar         | new fact                   | unstated     | owner runs it on a test calendar in a dev build | none | none
New failure modes (410, partial delta, series removal) | review | yes | yes, behind TODAY_SYNC_TOKENS | none | none
```

Note: options differ in kind, not coverage, so there is no completeness score.

Question: D7 — E4 (reopened): Sync tokens, still in this change? ELI10: you chose to add incremental sync. The review found I described it wrong: it does not cut the number of calls to Google (still one per calendar each read), it only sends less data back. It does not make the card fresher; the button does that. It adds new ways to go wrong, and proving it works needs a test where you change and delete events on a real (test) calendar. Recommendation: B because the button, Try again and closing read already deliver the freshness you asked for, and sync tokens cost a rework and a hands on test for a data saving nobody has felt. Note: options differ in kind, not coverage.
Header: Sync tokens
A) Keep it in this change
Build it behind a switch, after you run a probe in a dev build on a test calendar (I prepare the script; you sign in and edit). Effort M, risk medium. ✅ Less data per read. ✅ Ready if reads ever get heavy. ❌ Same call count, new failure modes, and a test you have to run.
B) Defer to TODOS.md (recommended)
Ship the button, Try again, read time and closing read now; write sync tokens up as a P3 TODO with these facts. Effort S (zero implementation work now). ✅ Small, safe change. ✅ Kept with the real tradeoff. ❌ Reads stay full fetches.
C) Cut it
Drop sync tokens. Effort S (zero implementation work). ✅ Nothing to track. ✅ No rework. ❌ Loses the option if reads ever get heavy.
Answer: A (Keep).

## Answered: D6 (owner chose A, 2026-12-17)
Commitment comparison:

```text
Commitment                                   | Source/approval or pending          | Current          | A (asked reads show at once) | B (quiet rule for all)
Network failure line after a button press     | parent F1, eng outside voice 5      | after 2 in a row | at once                      | after 2 in a row
Network failure line after a tick or open read| parent F1                           | after 2 in a row | after 2 in a row             | after 2 in a row
Wake and unlock flash protection              | parent F1                           | yes              | yes (presses are not wakes)  | yes
```

Note: options differ in kind, not coverage, so there is no completeness score.

Question: D6 — D6: When you press Refresh and Google can't be reached, should the card say so at once? ELI10: today a network failure shows "Couldn't read the calendar" only after two failures in a row, so waking the laptop never flashes a warning. But if you press Refresh and it fails, the button just stops saying "Reading…" and nothing tells you it failed. Recommendation: A because a press deserves an answer, and a press is never the wake reconnect the quiet rule protects against. Note: options differ in kind, not coverage.
Header: Failed press
A) Show at once after a press (recommended)
A read from the button or Try again that fails shows its line straight away; automatic and on open reads keep the quiet rule. Effort S, risk low; one test. ✅ A press always gets an answer. ✅ Wake reconnects still stay quiet. ❌ Two rules for the same failure.
B) Keep the quiet rule for all
A failed press shows nothing until a second failure. Effort S (zero implementation work). ✅ One rule. ✅ No change to shipped behavior. ❌ A failed press looks like it worked.
Answer: A.

## Spec review round 2 (2026-12-17, Claude subagent): score 7/10, FAIL

All applied in the spec, as corrections or small mechanics inside approved rows (owner rule, plan
reviews decide small choices); no new owner question:
- Completeness 1 (a stalled press outlives the 15 s wait): asked reads get a 15 s deadline.
- Completeness 2 (floor view return): trigger is the board's hidden to shown, pure helper.
- Completeness 3 (open column, hidden card): written as a known limit; no focus read added.
- Completeness 4 (calendar leaving the list under E4): rows and token dropped.
- Completeness 5 (tests): added.
- Consistency 1 (part way delta vs calendar failure): account level keeps, calendar level drops.
- Consistency 2 (CEO "disabled"): CEO summary says aria-disabled.
- Consistency 3 (citation): corrected to `readTodayEvents`.
- Consistency 4 (`seq` vs A1 "no generation"): one line added.
- Clarity 1 (switch value): not built until the probe passes, ships on once built, E4 waits if no probe.
- Clarity 2 (probe mechanism): env variable on a dev build, never packaged, prints to the dev terminal.
- Clarity 3 (ages): yesterday only for the previous day, a date otherwise, set defined from the view.
- Clarity 4 (keys): `today.refreshing`, `today.tryAgain`.
- Feasibility 1 (all day rows dropped by `start`): overlap rule, as `todaySections`.
- Feasibility 2 (capped calendar without `orderBy`): re-read with `orderBy`, no token.
- Feasibility 3 (renderer tests cannot run): pure helpers in `todayEvents.ts`, tested through `loadTs`.

## Spec review round 3 (2026-12-17, Claude subagent): score 8/10, FAIL (final round)

- Completeness 1 (a press during a running non asked read waits behind its 60 s deadline): applied,
  the running read is promoted to asked with a 15 s deadline from the press; test added.
- Clarity 1 (open trigger cited AskMeTab, which ignores `rightColumn` and unmounts in person mode):
  applied, computed from the store in an always mounted subscription; first evaluation excluded; test
  case person to board added.

## Spec review outcome

Three reviewer launches (the cap). Scores: 5, 7, 8. Round 3's two issues were fixed in the spec and
checked against the amended text, not re reviewed: issues verified: 2 of 2 (applied edits, not a
verdict). Spec not re-verified after round 3.

## 0H. Document approval
Owner answered "Approve and continue (recommended)" (2026-12-17): these versions of this plan and the
CEO summary (`~/.gstack/projects/agentvivekkumar-dontbemichael/ceo-plans/2026-12-17-today-calendar-refresh.md`).

## 0I. Temporal interrogation

```
  HOUR 1 (foundations):  maxAgeMs and asked through get → kick → readDue; the follow up keeps the
                         smallest maxAgeMs; a waiting get waits through the follow up; seq in view().
  HOUR 2-3 (core):       the 15 s asked deadline and promoting a running read (its deadline timer must
                         be replaceable, so readDue keeps one deadline per read, not a fixed race);
                         D6 inARow; retry flag; IPC argument helper.
  HOUR 4-5 (integration):useToday seq ordering and reading count; boardOpened subscription on the store
                         (useToday imports the store: new, one way); the header button, Try again,
                         ClosingTomorrow maxAgeMs 0.
  HOUR 6+ (polish/tests):pure helper tests; then E4 only after the owner's probe result is pasted here.
```

Feasibility blockers: none for D1, D6, E1 to E3. E4 is blocked on the owner's probe (by design).
Effort: human team about 2 days for D1, D6, E1 to E3 and 2 to 3 more for E4; CC about 1.5 h and 2 h.

## Review sections

Note (eng review, 2026-12-17): the `seq`, `newerView` and promotion mechanics drawn below are
superseded by the spec (eng outside voice 2 and 3); these CEO sections are history.

Current scope (Section 1 preface): mode SELECTIVE EXPANSION (owner choice). Accepted: D1, D6, E1, E2,
E3, E4 (kept by D7). Deferred: none. Rejected: D1 B and C, D6 B, D7 B and C. Pending: none.

### Section 1: Architecture

```
  renderer                                         main                                  Google
  ┌──────────────────────────────┐   today:get    ┌──────────────────────────────┐
  │ TodayCard header [⟳] ─────────┼─{maxAge 0,────▶│ today:get arg helper (new)   │
  │ Try again (E1) ───────────────┤  asked}        │  ▼                           │
  │ boardOpened sub (new) ────────┼─{maxAge 60s}──▶│ TodayCalendar.get            │
  │ ClosingTomorrow (E3) ─────────┼─{maxAge 0}────▶│  kick(maxAge, asked) ────────┼──▶ calendarList
  │ minute tick / focus ──────────┼─{}────────────▶│  readDue: due(c, maxAge)     │    events (full or
  │                              │                │  asked deadline 15 s / 60 s  │    delta, E4)
  │ useToday store               │◀── view{seq,──│  land: rows, readAt, tokens  │
  │  newerView(seq) (new)        │   readAt,retry}│  view()                      │
  │  reading count (new)         │                └──────────────────────────────┘
  └──────────────────────────────┘
```

- New coupling: `useToday.ts` subscribes to the app store for `boardOpened` (one way, store to
  calendar store). Justified: it is the one always mounted place that already owns Today reads.
- Scaling: a read is per account in parallel; 10x accounts is 10x calls per press, still far under 600
  units per user per minute (each account is its own user). Fine.
- Single points of failure: one `TodayCalendar`; a stuck read is bounded by the deadlines.
- Security: no new channel; `today:get` gains two validated arguments (Section 3).
- Rollback: revert the change (no data on disk to migrate); E4 alone: `TODAY_SYNC_TOKENS` off.
- Value test: no artifacts about the work; the probe script is a build gate the owner asked for (D7),
  retired once E4 is built (deleted with the E4 commit, its result kept in this doc).
- No issues needing a decision.

### Section 2: Error and rescue map

```
  CODEPATH                          | WHAT CAN GO WRONG                   | CLASS
  today:get arg helper              | bad maxAgeMs or asked from page      | invalid input
  TodayCalendar.readDue (asked)     | Google slow past 15 s                | deadline
                                    | network down                         | network
                                    | 401 refused, invalid_grant           | auth
                                    | 403/404/400/410 on one calendar      | other (calendar)
  readDue promote on press          | running read already past deadline   | none (follow up runs)
  useToday refreshToday             | IPC rejects (main busy, window gone) | IPC error
  boardOpened subscription          | fires during closing lock            | none (read only)
  E4 delta                          | 410 token gone                       | sync token
                                    | over 1,000 changes                   | delta overflow
                                    | fails part way                       | network / other
  E4 probe                          | eventTypes refused with token, etc.  | probe fail

  CLASS            | RESCUED | ACTION                                   | OWNER SEES
  invalid input    | Y       | ignored, plain get                        | normal card
  deadline (asked) | Y       | lands as network failure, D6 at once      | failure line + Try again
  network (asked)  | Y       | D6 at once, retry on next tick or press   | failure line + Try again
  network (tick)   | Y       | quiet once, then line (parent F1)         | nothing, then line
  auth             | Y       | marks needs attention, raiseGoogleCard    | line + Sign in again, counted card
  other (calendar) | Y       | that calendar's rows and token dropped    | other calendars stay
  IPC error        | Y       | refreshToday returns last view; reading   | button leaves Reading, old list
                   |         | count decremented in finally              | (rare; main is in process)
  sync token       | Y       | full read, new token, log fixed words     | nothing
  delta overflow   | Y       | partial pages dropped, full read, log     | nothing
  probe fail       | Y       | E4 not built; owner told which check      | (owner, in this doc)
```

- One gap: the IPC error row is silent (old list, Reading ends). Main runs in the same app, so the
  call fails only when the app is closing or main crashed, where a card line is moot. Accepted as is;
  no decision needed (not a behavior the owner chose against).

### Section 3: Security and threat model

| Threat | Likelihood | Impact | Mitigated |
|---|---|---|---|
| A page in the window floods `today:get` with `maxAgeMs: 0` to burn Google quota | Low (only the app page passes `fromAppPage`) | Low (one read at a time, follow ups coalesce; 429 already retried once) | yes |
| Sync tokens or event text written to disk or logs | Low | Medium (calendar data) | yes: memory only; logs fixed words; probe prints ids and fixed words |
| Probe runs in a shipped build | Low | Medium | yes: `app.isPackaged` guard and an env variable |
| Join or Open links from a delta skip the host checks | Low | High (opens a planted link) | yes: every changed event goes through the same row builder (`todayRow`) |

No new endpoint for outsiders; event text stays plain text.

### Section 4: Data flow and interaction edge cases

```
  press ─▶ arg helper ─▶ get(maxAge 0, asked) ─▶ running? ─yes─▶ promote running read (deadline ≤ press+15s)
                                                   │              + store follow up (asked, maxAge 0)
                                                   no─▶ kick ─▶ readDue ─▶ full/delta per calendar ─▶ land
                                                                        └─ shadow: nil list → card hidden
                                                                        └─ empty calendars → no rows
                                                                        └─ deadline → network failure (D6)
                                                                        └─ account removed → dropped
  view{seq} ─▶ newerView ─▶ publish ─▶ card / chip / closing
```

Superseded by O1 (owner D8): no promotion and no 15 s deadline; the button's Reading ends on a view with
`reading` false and a higher `seq`. The schedule below is history.

Async ordering (history, before O1: a press's waiter sees a view at least as new as the read the press caused,
within 15 s):
```
  op A tick read        op B press              shared: running, follow, seq
  start read (60 s)                              running=A
                        get(asked) → promote A   A.deadline = min(60 s, now+15 s); follow={0,asked}
                        wait (through follow)
  A lands (≤15 s)                                seq=n+1
                                                 follow starts: running=F, asked, 15 s
  ...                   (still waiting)
                                                 F lands, seq=n+2 → waiter returns n+2
  Other order: A lands before the press → press starts its own read; waiter gets its seq.
```
Mechanism: promotion plus waiting through the follow up. Regression proof: the round 3 test (a press
during a stalled open read) with controlled release points.

| Interaction | Edge case | Handled | How |
|---|---|---|---|
| Refresh | double click | yes | `aria-disabled` while reading; extra presses coalesce |
| Refresh | press, then column hides | yes | read lands in the store; no card needed |
| Refresh | every account needs attention | yes | nothing to read; returns at once; Sign in lines stay |
| Refresh | press at 23:59, lands after midnight | yes | land checks coverage; next tick reads the new day |
| Refresh | laptop sleeps during the 15 s wait | yes | wait ends; tick after wake reads |
| Try again | account signs in again during the read | yes | `land()` drops results for a changed account |
| Open read | opened 10 times a minute | yes | 60 s age, at most one read |
| Closing | switch business while reading | yes | closing never waits; result ignored when the window goes |

No unhandled cases.

### Section 5: Code quality

- `due()` gains one argument; keep one function `due(c, now, maxAgeMs)` (no second due path).
- `readDue()` deadline becomes a replaceable timer per read (promotion); keep it inside `TodayCalendar`.
- Pure helpers (`refreshAge`, `newerView`, `boardOpened`, the IPC arg check) keep the window code
  thin and tested.
- E4 merge is the largest new function; it must stay under 5 branches by splitting "pick full or
  delta" from "apply delta".
No issues needing a decision.

### Section 6: Tests

```
  NEW THING                       | TYPE | HAPPY                     | FAILURE                       | EDGE
  maxAgeMs due                    | unit | 0 reads fresh copy        | failing account age by triedAt| 60 s vs 30 s copy
  follow up and waiting           | unit | press during read waits   | stalled open read, 15 s line  | many presses, one follow up
  D6 asked failure                | unit | line at once              | tick failure quiet once       | deadline path
  arg helper                      | unit | valid passes              | NaN, negative, > 15 min       | asked not true
  newerView                       | unit | higher seq wins           | lower seq dropped             | equal seq
  refreshAge                      | unit | min, h                    | every account failed          | yesterday, older date, none
  boardOpened                     | unit | closed→board              | first evaluation ignored      | floor return, person→board
  button / Try again markup       | src  | aria-disabled             | Try again absent w/o retry    | —
  E4 merge (if built)             | unit | upsert, remove            | 410, part way failure         | 1,000 cut, capped, all day, left list
```
2am Friday test: a press during a stalled read answers in 15 s. Hostile QA: a delta that cancels a
series by id. Chaos: network drops mid delta. No flaky time: all tests take `now` and fake timers.
`no_claim` for the unit tests: Google's real behavior (stubbed reader); the probe covers that for E4.

### Section 7: Performance

- A press reads every connected account: about 1 list call plus 1 events call per calendar (plus
  pages). At human press rates this is far below quota.
- Open reads: at most one a minute. Closing: one per closing.
- Memory: rows only for today and tomorrow (E4 drops older rows on landing).
No issues.

### Section 8: Observability

- Fixed word log lines (no ids, no titles): `today: read asked failed (<kind>)` once per failed press,
  `today: sync token reset`, `today: delta too large`, `today: sync tokens off` at start when the switch
  is off. No per read lines (parent rule).
- Problem reports: unchanged fixed words (`today: read failed`, `today: cut short`).
- Debuggable from logs: a report "Refresh did nothing" shows whether a press failed and why.
Decided as small mechanics (fixed words, owner telemetry rule).

### Section 9: Deployment and rollout

- No migration; nothing on disk. Ships in the next release (0.6.6) on Mac, Windows and Linux.
- E4: not built until the probe passes; then ships on, with `TODAY_SYNC_TOKENS` as the off switch.
- Rollback: revert, or for E4 set the switch off in a patch release.
- Post ship check: press Refresh on a connected office, edit an event in Google, press again, see it.

### Section 10: Long term

- Debt: E4 adds a merge path and a token lifecycle (code and test debt, documented here).
- Reversibility: 4/5 (D1, E1 to E3 trivially reversible; E4 behind a switch).
- A year on: `maxAgeMs` is a clear single knob; the probe result is kept in this doc.
- Phase 2: a focus read could close the known limit, if the owner ever asks.

### Section 11: Design and UX

```
  [card hidden] ──Needs you opens, read finds event──▶ [card with events]
  [card] ──press ⟳──▶ [⟳ aria-busy, tooltip "Reading…"] ──lands──▶ [card, tooltip "read just now"]
                                                       └─fails──▶ [amber line + Try again]
  [amber line] ──Try again──▶ [Reading] ──lands──▶ [line gone]
```

| Feature | Loading | Empty | Error | Success | Partial |
|---|---|---|---|---|---|
| Refresh | Reading tooltip, aria-busy | card hidden (no button) | amber line, Try again | tooltip age resets | one account failed: its line only |
| Try again | aria-disabled | n/a | line stays | line gone | other lines stay |

- Information order: header (Today, date, ⟳, info), rows, failure lines.
- No spin (6A); keyboard focus stays on the button; label "Refresh, read 4 min ago".
- Fields only; the tooltip carries the explanation (less verbose UI).
- `/plan-design-review` is installed; worth a short pass on the button's place in the header.

## Outside voice (Claude Plan subagent, native fallback; Codex not run under owner rule)

Codex is installed and enabled, but the owner allows Codex only for the adversarial pass with the
DeepSeek profile (owner rule, 2026-10-25), so the plan review used the native fallback: a Plan
subagent, completed within the five minute timer. Native findings, not outside coverage.
VERDICT: FINDINGS (10). Dispositions:
1. High, the 15 s asked deadline cuts slow but working accounts (verified: calendars are read one after
   another, `google.ts` loop, 30 s per call): ledger O1, asked.
2. Medium, promotion is more machinery than needed; a `reading` flag plus the 3 s poll the store
   already has (`useToday.ts:39`) does it: same row O1.
3. Medium, P6 counted only the per user quota: factual correction applied to P6 (below); no behavior
   change.
4. Medium, D1's "works when the card is hidden" claim does not hold with Needs you already open: the
   claim is corrected below; the remedy (a read on window focus) is new scope, ledger O2, asked.
5. Medium, E4 probe misses series edits and "this and following": applied to the probe and the merge
   tests (inside E4).
6. Medium, E4 probe mechanics: applied (step 3 runs on its own 3 minutes after step 1, printing a
   countdown; the probe code is removed in the commit that records a failed probe).
7. Medium, `TODAY_SYNC_TOKENS` is not a runtime kill switch and E4 is a second PR: corrected (a source
   constant, true once built; turning it off needs a patch release; pr count two: D1, D6, E1 to E3 first,
   E4 after the probe).
8. Low, most tooltip ages are dead: applied, minutes and hours only (a wake reads within seconds).
9. Low, focus when the card hides after a press: applied, focus moves to the Needs you column.
10. Low, closing reads once per closing bar mount, not per closing: wording corrected.

### Corrections applied from the outside voice
- P6 (premise table): per user quota verified (600 units a minute); per project (10,000 units a minute,
  shared by every install and by members' `md-google` calls) not measured. Reads on open add at most one
  read per account per minute per open office; at today's install count this is far below the project
  limit, but it is an estimate [estimated], recheck if installs grow.
- D1 claim: A covers the hidden card only when Needs you opens; with the column already open the
  owner closes and reopens it, or waits (round 2 known limit). O2 asks whether to close that gap.
- E4 probe step (2) adds: move a whole recurring series to a new time, and a "this and following"
  edit; step (3) checks the old instance ids come back cancelled. Merge tests add both.
- E4 probe flow: step (1) runs at start, prints "edit now", waits 3 minutes with a countdown, then runs
  step (3) in the same process (the token never leaves memory). A failed probe's result goes in this doc
  and its code is removed in that same commit.
- `TODAY_SYNC_TOKENS` is a constant in `src/main/todayCalendar.ts`, true once E4 is built; off means
  full reads; turning it off needs a patch release (no runtime switch). E4 ships in its own PR after the
  probe; D1, D6, E1 to E3 ship first. REALITY pr-count: finding, two PRs.
- E2 tooltip: "read just now", "read 4 min ago", "read 2 h ago"; "Refresh" when no account qualifies.
  No "yesterday" or dated forms.
- Focus: when a press or Try again leaves the card hidden, focus moves to the Needs you column
  (its region, `tabIndex -1`).
- E3 wording: one forced read each time the closing Tomorrow line mounts (an error then Try again on
  the closing bar mounts it again).

## Answered: D8 / O1 (owner chose A, 2026-12-17)
Commitment comparison:

```text
Commitment                               | Source/approval or pending    | Current (rounds 2, 3)        | A (reading flag + poll)          | B (keep)
Asked read deadline                      | round 2 mechanic              | 15 s                         | 60 s, as every read              | 15 s
Slow but working account after a press   | outside voice 1               | false failure line at once   | its list lands, no false line    | false failure line
Button Reading state ends                | D1 spec                       | at 15 s                      | when main says the read is done  | at 15 s
Press during a running read              | round 3 mechanic              | promote, replace its timer   | queue the follow up only         | promote
D6 (a failed press shows at once)        | owner D6                      | yes                          | yes, when it really fails        | yes
New state in the view                    | —                             | seq                          | seq + reading                    | seq
```

Note: options differ in kind, not coverage, so there is no completeness score.

Question: D8 — O1: When you press Refresh, should the button wait for the real answer instead of a 15 second cut off? ELI10: the plan cut a pressed read off at 15 seconds so you always get an answer fast. The outside reviewer found that each account reads its calendars one after another, so a slow but working connection would be cut off and show "Couldn't read the calendar" when nothing was wrong. Better: the button keeps saying Reading until the read really finishes (up to the usual 60 seconds), then shows the new list, or the failure line if it truly failed. It is also simpler code. Recommendation: A because a false failure warning is worse than a few more seconds of Reading, and it removes the most fragile part of the plan.
Header: Press answer
A) Wait for the real answer (recommended)
Main tells the window a read is running; the window checks every 3 seconds; the button says Reading until done. Effort S, risk low; less code than the 15 s cut off. ✅ No false failure lines. ✅ Removes promotion and a second timer. ❌ On a stalled network the button can say Reading for up to 60 seconds.
B) Keep the 15 second cut off
Keep the round 2 and 3 design. Effort S, risk medium. ✅ Always answers within 15 seconds. ✅ Already written down. ❌ A slow but working account shows a false failure line.
Answer: A.

## Answered: D9 / O2 (owner chose Include, 2026-12-17)
Asked: "Should the calendar also read when you come back to the app window?" A) Include (recommended):
focus or show reads anything over a minute old, 5 s wait, at most one a minute; B) Defer to TODOS.md;
C) Cut. Options differ in kind; no completeness score. Answer: A. Note: this question was asked before
its payload was saved (a failed save, caught and recorded here); the asked text is above.

## TODO choices
None remain: no item was deferred (E4 is accepted, gated on the probe, and ships in a second PR).

## Approval readiness
Checked rows: D1 (owner D1 answer), E1 (D2), E2 (D3), E3 (D4), E4 (D5, kept by D7), D6 (D6), O1 (D8),
O2 (D9), mode (0E menu answer, not a remedy approval), documents (0H answer). Corrections applied from
the three spec rounds and the outside voice are inside these rows and change no owner choice.
Approval readiness: PASS (D1, E1, E2, E3, E4/D7, D6, O1, O2).

## Required outputs

### Reality rows
The seven `REALITY:` lines are in 0B above (pr-count now a finding: two PRs). PLAN_REALITY is recorded
in the report.

### NOT in scope
- Icon on the card only (D1 B): declined, owner D1; unreachable when the card is hidden.
- Settings row "Read calendar now" (D1 C): declined, owner D1.
- Quiet rule for a failed press (D6 B): declined, owner D6.
- 15 s cut off and promotion (O1 B): declined, owner D8; false failure lines.
- Deferring or cutting sync tokens (D7 B, C): declined, owner D7.
- Push notifications: rejected, a desktop app cannot receive Google's webhooks.
- A faster automatic cadence: rejected, owner set 15 minutes (2026-12-16).
- A keyboard shortcut: not offered, Cmd+R reloads development builds.
- Refresh from the next event chip: not offered, the chip opens the card that has the button.

### What already exists
- `TodayCalendar` copy, due rules, one read at a time and `again` (`todayCalendar.ts`): reused, extended.
- `today:get` and `todayGet`: reused with two more validated arguments.
- `useToday` store, minute tick, visibility refresh and the 3 s poll: reused (the poll now also serves
  a press).
- Failure line with Sign in again (`TodayCard.tsx:160`): reused, Try again added beside it.
- Memory graph refresh glyph and Connectors "Reading…" wording: reused patterns.
- `readTodayEvents` row builder (`todayRow`), Join and Open checks: reused for deltas.

### Dream state delta
After this plan the card is right whenever the owner looks (press, open, return, closing) and says when
a press fails. Left for the 12 month ideal: changes made elsewhere while the owner never leaves the window
still wait up to 15 minutes; cheaper reads arrive with E4 if the probe passes.

### Error and rescue registry
See Section 2 (13 rows). After O1: the "deadline (asked)" row is replaced by "an asked read past the
60 s deadline: D6 at once"; a slow but working account lands with no line. One accepted silent row: an
IPC error while the app is closing (old list, Reading ends). 0 critical gaps.

### Failure modes registry
```
  CODEPATH                 | FAILURE MODE               | RESCUED? | TEST? | USER SEES?               | LOGGED?
  ------------------------ | -------------------------- | -------- | ----- | ------------------------ | -------
  press read               | network down               | Y        | Y     | failure line at once (D6)| Y fixed words
  press read               | slow but working (40 s)    | Y        | Y     | Reading, then new list   | N (not a failure)
  press read               | auth refused               | Y        | Y     | Sign in again, card      | Y
  press during a read      | lost press                 | Y        | Y     | follow up result         | N
  open / return read       | network blip               | Y        | Y     | nothing (quiet once)     | Y on 2nd
  window view ordering     | older view over newer      | Y        | Y     | newest view              | N
  Try again                | needs attention account    | Y (hidden)| Y    | Sign in again only       | N
  closing read             | slow or failed             | Y        | Y     | cached Tomorrow line     | Y on failure
  E4 delta                 | 410 / overflow / part way  | Y        | Y     | nothing (full read)      | Y fixed words
  E4 delta                 | series moved, ids stale    | Y (probe)| Y     | no stale rows            | N
  IPC                      | error while closing        | Y        | N     | old list                 | N
```
0 critical gaps (no row is unrescued, untested and silent at once).

### Scope expansion decisions
Accepted: E1 Try again, E2 read time, E3 closing read, E4 sync tokens (kept, D7), O2 read on return.
Deferred: none. Skipped: none (declined alternatives are in NOT in scope).

### Diagrams
System architecture (Section 1), data flow with shadow paths (Section 4), state (Section 11 user flow,
button Reading state), error flow (Section 2 tables), deployment sequence (Section 9 two PRs), rollback
(Section 1: revert, or the E4 constant in a patch release).

### Stale diagram audit
Files touched: `todayCalendar.ts` (header comment describes A1; update it for `maxAgeMs`, `reading`,
the follow up), `useToday.ts` (header comment: add press, open and return reads), `today-calendar.md`
(the "How refresh works" description in its A1 section; add one line pointing here). No ASCII diagrams
in those code files.

## Implementation Tasks
Synthesized from this review's findings. Each task derives from a specific finding above. Run with
Claude Code or Codex; checkbox as you ship. Effort ratio assumption: features ~30x, tests ~50x.

- [ ] **T1 (P1, human: ~4h / CC: ~25min)** main: freshness option, follow up, reading, seq, D6
  - Surfaced by: spec, Read freshness option; O1; D6
  - Files: `src/main/todayCalendar.ts`, `test/today-calendar.test.cjs`
  - Verify: `node --test test/today-calendar.test.cjs`
- [ ] **T2 (P1, human: ~1h / CC: ~5min)** IPC: validated `maxAgeMs` and `asked`
  - Surfaced by: spec, IPC and preload; Section 3
  - Files: `src/main/index.ts`, `src/preload/index.ts`, `src/shared/todayEvents.ts`
  - Verify: helper test in `test/today-events.test.cjs`; `npm run typecheck`
- [ ] **T3 (P1, human: ~2h / CC: ~10min)** pure helpers: `refreshAge`, `boardOpened`, the IPC arg
  check, `todaySections` retry (eng review: no `newerView`, `pressDone` or `windowReturned`)
  - Surfaced by: round 2 Feasibility 3; O1; O2
  - Files: `src/shared/todayEvents.ts`, `test/today-events.test.cjs`
  - Verify: `node --test test/today-events.test.cjs`
- [ ] **T4 (P1, human: ~2h / CC: ~15min)** window store: seq ordering, press Reading with the 3 s
  poll, read on board open and on window return
  - Surfaced by: round 1 Completeness 2; round 3 Clarity 1; O1; O2
  - Files: `src/renderer/src/shell/useToday.ts`
  - Verify: `npm run typecheck:web`; dev office: open Needs you, switch windows, watch reads in the log
- [ ] **T5 (P1, human: ~3h / CC: ~15min)** card: header button, Try again, focus, closing read, strings
  - Surfaced by: D1, E1, E2, E3; outside voice 8, 9, 10
  - Files: `src/renderer/src/components/TodayCard.tsx`, `src/renderer/src/i18n/locales/en.json`,
    `test/today-card.test.cjs`
  - Verify: `node --test test/today-card.test.cjs`; dev office: press, edit in Google, press again
- [ ] **T6 (P2, human: ~1h / CC: ~5min)** docs: changelog, features, design pointers, comments
  - Surfaced by: stale diagram audit; versioning rule (FEATURES.md each land)
  - Files: `CHANGELOG.md`, `docs/FEATURES.md`, `docs/designs/today-calendar.md`,
    `docs/designs/today-calendar-refresh.md`
  - Verify: read through; no dashes in user facing copy
- [ ] **T7 (P1 for E4, human: ~2h / CC: ~15min)** E4 probe, dev builds only; owner runs it
  - Surfaced by: D7; round 2 Clarity 2; outside voice 5, 6
  - Files: `src/main/google.ts`, `src/main/index.ts` (behind `DBM_TODAY_PROBE` and `!app.isPackaged`)
  - Verify: owner runs `DBM_TODAY_PROBE=<calendar id> npm run dev` and pastes the result here
- [ ] **T8 (P2, human: ~2d / CC: ~1.5h)** E4 sync tokens, second PR, only if T7 passes
  - Surfaced by: E4 spec; rounds 1 to 3; outside voice 5, 7
  - Files: `src/main/google.ts`, `src/main/todayCalendar.ts`, `test/today-calendar.test.cjs`
  - Verify: E4 tests in the spec's Tests list; dev office reads after edits in Google

### Completion Summary
```
  +====================================================================+
  |            MEGA PLAN REVIEW — COMPLETION SUMMARY                   |
  +====================================================================+
  | Mode selected        | SELECTIVE EXPANSION                         |
  | System Audit         | refresh = 15 min stale rule only; card hides|
  |                      | when empty; calendars read one by one       |
  | Step 0               | D1 A; E1 to E4 added; E4 kept after reopen  |
  | Section 1  (Arch)    | 0 issues found                              |
  | Section 2  (Errors)  | 13 error paths mapped, 0 GAPS (1 accepted)  |
  | Section 3  (Security)| 4 issues found, 0 High severity unmitigated |
  | Section 4  (Data/UX) | 8 edge cases mapped, 0 unhandled            |
  | Section 5  (Quality) | 0 issues found                              |
  | Section 6  (Tests)   | Diagram produced, 0 gaps                    |
  | Section 7  (Perf)    | 0 issues found                              |
  | Section 8  (Observ)  | 0 gaps found                                |
  | Section 9  (Deploy)  | 1 risk flagged (E4 second PR, no runtime off)|
  | Section 10 (Future)  | Reversibility: 4/5, debt items: 1           |
  | Section 11 (Design)  | 0 issues                                    |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (9 items)                           |
  | What already exists  | written                                     |
  | Dream state delta    | written                                     |
  | Error/rescue registry| 13 rows, 0 CRITICAL GAPS                    |
  | Failure modes        | 11 total, 0 CRITICAL GAPS                   |
  | TODOS.md updates     | 0 items proposed                            |
  | Scope proposals      | 5 proposed, 5 accepted (EXP + SEL)          |
  | CEO plan             | written                                     |
  | Outside voice        | native Claude Plan subagent, completed      |
  |                      | (Codex not run under owner rule)            |
  | Lake Score           | 1/1 recommendations chose complete option   |
  | Diagrams produced    | 6 (arch, data flow, state, error, deploy,   |
  |                      | rollback)                                   |
  | Stale diagrams found | 0 (3 header comments to update, T6)         |
  | Unresolved decisions | 0                                           |
  | Reality rows         | 7/7 rows (PLAN_REALITY below), 0 unverified |
  +====================================================================+
```

### Unresolved Decisions
None. Every question was answered.

PLAN_REALITY: phase=ceo rows=7/7 missing=none unverified=0 verdict=complete


# Eng review (/plan-eng-review, 2026-12-17)

Target: this plan (named path). Report file: this file. Mode: FULL_REVIEW (scope accepted as is).

## Eng Step 0: Scope challenge

**What exists.** Single flight read with one queued follow up (`todayCalendar.ts:120-126`), due rules
(`:80-89`), deadline landing (`:146-154`), the window store with the minute tick, visibility refresh and
3 s first read poll (`useToday.ts:31-60`), the validated IPC handler (`src/main/index.ts:5634-5639`), one
`TodayCalendar` per process (`index.ts:1662`; a business switch relaunches, `index.ts:270`). The plan
extends these; nothing is rebuilt.

**Minimum change.** The approved scope (D1, D6, E1 to E3, O1, O2) is the minimum for the asks; E4 is
already its own later PR behind the owner's probe. No further cut proposed.

**Complexity.** First PR, proposed changed files [estimated from the spec]: product source 8
(`todayCalendar.ts`, `index.ts`, `preload/index.ts`, `shared/todayEvents.ts`, `useToday.ts`,
`TodayCard.tsx`, `en.json`, `ClosingTimeBar.tsx` unchanged but checked), tests 3 (existing files), docs 4.
New classes or services: 0. The 8 file gate trips. Feature cuts: none proposed. Structure: decided
without a question under the owner's standing rule (no code arrangement questions; take the
recommendation): Original arrangement, since every new helper already lands in an existing file
(`src/shared/todayEvents.ts`) and no smaller arrangement keeps the approved contracts.
Scope record: feature answers: none asked (no cuts); structure: Original arrangement (owner rule,
auto); accepted scope: the spec as approved (D1, D6, E1, E2, E3, E4/D7 gated, O1, O2); pending
remedies: none.

**Search check.** No new library, infrastructure or concurrency primitive: single flight with a
queued follow up already ships; answers stay in build order over the one ordered IPC channel [Layer 1]. Web search
skipped as not needed.

**TODOS cross reference.** `TODOS.md` has no Today calendar item; nothing blocks this plan and no
TODO is needed. **Distribution.** No new artifact; ships in the normal app release.

**Reality rows (eng).**
REALITY: premise-table pass 6 premises from the CEO table rechecked against code, unverified=0 docs/designs/today-calendar-refresh.md:56
REALITY: already-done pass origin/main since 2026-12-16 has only the shipped Today card commits (7fd25b23 and earlier), no refresh work src/main/todayCalendar.ts:1
REALITY: surface-check pass `today:get` handler and its `waitMs` cap verified src/main/index.ts:5634-5639
REALITY: binding-decisions pass owner answers D1 to D9 kept; 15 minute cadence (owner 2026-12-16) kept src/main/todayCalendar.ts:17
REALITY: numbers pass 15 min [measured: src/main/todayCalendar.ts:17]; 60 s deadline [measured: src/main/todayCalendar.ts:20]; 15 s IPC wait cap [measured: src/main/index.ts:5637]; 3 s poll [measured: src/renderer/src/shell/useToday.ts:15] src/main/todayCalendar.ts:17-20
REALITY: deferred-asks pass no linked issue; the owner's ask (manual refresh) is fully covered docs/designs/today-calendar-refresh.md:7
REALITY: pr-count finding two PRs (first: D1, D6, E1 to E3, O1, O2; second: E4 after the probe); the split costs one more ship and land cycle; no user facing text spans both docs/designs/today-calendar-refresh.md:344

Findings: S1 [INFORMATIONAL] (confidence: 9/10) complexity gate tripped at 8 product files, 0 new
classes; resolved by the owner rule above. Dispositions: S1 accepted (structure auto decided).

## Eng Section 1: Architecture

```
  window (useToday store)                          main (TodayCalendar)
  ───────────────────────                          ────────────────────
  press / Try again ──refreshToday({0, asked})──▶  get(): sync, due(maxAgeMs) ──kick()──┐
  board opened / window returned                    │  running? store follow up opts    │
     ──refreshToday({TODAY_LOOK_AGE_MS})──────────▶ │  (smallest maxAgeMs, any asked)   │
  closing mount ──refreshToday({0})───────────────▶ │                                   ▼
  minute tick ──refreshToday()────────────────────▶ │                     readDue(opts): one read per
                                                    │                     connected due account, 60 s
  answers published in arrival order ◀──view()────┘                     deadline; land(); reading
  press: waited calls while reading:true;                                 =false at read end; asked
  ends on reading:false or a failed call                                  failure shows at once (D6)
  main window focus ──today:windowFocus──▶ store (60 s age read)
```

Design twice: no new module, service or public boundary (three pure helpers in an existing shared
file and two optional fields on an existing call); skipped.

Red flags: hand synced list (8) found, A2. No others: one owner per state (main owns copies, window
owns only display state), no pass through layer added.

[CRITICAL] (confidence: 9/10) docs/designs/today-calendar-refresh.md:291 — A1: "until a view arrives
with `reading` false and a `seq` above the one seen at the press" never ends when the press starts no
read. `todayCalendar.ts:95` kicks only when `a.status === 'connected'` and due; `todayCalendar.ts:112`
gives a needs attention account a failure line, and `todayEvents.ts:193` (`|| s.failures.length > 0`)
shows the card for it, with the button. An owner whose only account needs signing in again presses
Refresh: no read, no `seq` change, Reading forever and the 3 s poll forever. Fix: Reading ends on the
first press answer with `reading: false` (final form after the outside voice: a loop of waited calls). Covered by D8 (owner: "the button says Reading until done"; main saying not reading is done).

[INFORMATIONAL] (confidence: 8/10) docs/designs/today-calendar-refresh.md:285 — A2: the IPC bound
900,000 restates `TODAY_STALE_MS` (`todayCalendar.ts:17`) and the 60 s open and return age is written
in two triggers. An agent changing the cadence in main would leave the bound behind. Fix: both
constants in `src/shared/todayEvents.ts`, imported by main, the IPC check and the window. Small
mechanic, decided (owner rule: decide small choices).

Production failure per new path: press while offline (D6 line at once, tested); focus storm while
switching windows (60 s age, tested); closing mount during a slow read (cached Tomorrow line, kept);
press with no connected account (A1, fixed).

Dispositions: A1 accepted (correction under D8, spec updated); A2 accepted (decided small mechanic,
spec updated).

## Eng Section 2: Code quality

[INFORMATIONAL] (confidence: 9/10) docs/designs/today-calendar-refresh.md:322 — Q1: "Window focus and
the visibility refresh are unchanged (plain)" contradicted O2 (read on return). Removed.

[INFORMATIONAL] (confidence: 7/10) src/main/todayCalendar.ts:96-99 — Q2: today a waiting `get()` races
one `running` promise against `waitMs`; waiting "through any queued follow up" needs a loop, and a timer
per loop turn would stretch the 15 s cap. Fix: one deadline for the whole wait. Implementation of the
approved D1 contract, spec updated.

Shared code: no extraction proposed (no two verified callers with the same contract).

Dispositions: Q1 accepted (correction); Q2 accepted (correction).

## Eng Section 3: Tests

Framework: node:test through `npm test` (`tools/run-tests.cjs`); pure TS helpers through `loadTs`.

```
CODE PATHS                                                   USER FLOWS
[+] src/main/todayCalendar.ts                                [+] Press Refresh
  ├── due(maxAgeMs) 0 / 60 s / default  [GAP] planned          ├── [GAP] online: Reading, new list
  ├── list re-read only at 0            [GAP] planned          ├── [GAP] offline: line at once (D6)
  ├── follow up opts merge              [GAP] planned          ├── [GAP] slow 40 s: no false line (O1)
  ├── asked failure inARow (D6)         [GAP] planned          └── [GAP] only needs attention: ends at once (A1)
  ├── seq per land and read end         [GAP] planned        [+] Try again (connected failure only) [GAP] planned
  ├── reading through follow up         [GAP] planned        [+] Needs you opens / window returns
  ├── tick unchanged (15 min)           [★★★ TESTED] :125      ├── [GAP] boardOpened cases planned
  ├── quiet network for tick reads      [★★★ TESTED] :149      └── [GAP] focus event read (store) cases planned
  ├── follow up after a read            [★★★ TESTED] :204    [+] Closing bar fresh read
  └── deadline lands as network         [★★★ TESTED] :233      └── [★★ TESTED] cached line shown (today-card)
[+] src/shared/todayEvents.ts helpers
  ├── refreshAge, todaySections retry   [GAP] planned
  └── store factory (press loop, order, poll, listeners) [GAP] planned (outside voice 5)
  └── IPC arg check                      [GAP] planned
[+] TodayCard.tsx source checks (aria-disabled, retry)  [GAP] planned

COVERAGE: 6/23 paths tested today; every GAP has a planned test in the spec's Tests list
QUALITY: ★★★:4 ★★:1  |  GAPS: 17 (0 E2E, 0 eval; Electron window flows covered by pure helpers)
```

Regression contract (carried forward, approved in the plan's "Not changed" at 0H): the existing 15
`today-calendar` tests and 9 `today-card` tests pass unchanged; in particular `:125` (tick reads only
past 15 minutes), `:149` (tick network failures quiet once), `:204` (one follow up), `:233` and `:250`
(deadline). CRITICAL to keep: the minute tick and the first read poll behave as shipped.

Gaps found by this review and added to the spec's Tests: A1 (no connected account press), and after
the outside voice the store factory tests (arrival order, press loop end, poll reschedule, listeners). Decided as
test shape under the owner rule. Value cards are in the test plan artifact. Tests made obsolete: none.

Dispositions: test gaps accepted (spec Tests updated).

## Eng Section 4: Performance

No issues found. Scale per press: one calendar list call plus one events call per calendar, per
connected account (unknown calendar counts; at most `TODAY_EVENTS_CAP` rows each). Open and return
reads: at most one a minute per account (60 s age). Calendars are read one after another with a 30 s
call timeout (`google.ts:28`); the 60 s deadline bounds a read. No queries in loops, no unbounded cache
(copies keyed by account, two days of rows).

## Eng outside voice (Claude Plan subagent, native fallback; Codex not run under owner rule)

Completed in 269 s, inside the five minute timer. Native findings, not outside coverage.
VERDICT: FINDINGS (1 High, 4 Medium, 5 Low). Every claim was checked against the code. Dispositions,
all taken as the recommendation under the owner's standing rule (plan reviews: decide small choices;
no code arrangement questions), since each is how an approved behavior is built, not a new behavior:
1. High, the Tests list (`pressDone` "higher `seq`") still encoded the A1 bug: fixed, the line is gone.
2. Medium, `seq` and `newerView` were not needed (answers arrive in build order): applied, both
   removed; the latest caller guard is deleted instead.
3. Medium, the press needed less machinery and stuck on a failed call: applied, a loop of waited
   calls ending on `reading: false` or a failure; `pressDone` and `pollAgain` removed.
4. Medium, the page's focus event fires on clicks into the email and case study frames: applied,
   main's window focus event is used (one new channel). Keeps O2 to what the owner chose, coming back
   to the app window.
5. Medium, no behavior test for the store: applied, a store factory with its own test file.
6. Low, follow up options outliving their press: applied, cleared when evaluated.
7. Low, the wait loop on a frozen test clock: applied, one real timer promise.
8. Low, the Needs you column had no focus target: applied, `AskMeTab.tsx` added to the change.
9. Low, `retry` through `todaySections` and the `TODAY_STALE_MS` import: applied.
10. Low, the 60 s age makes return reads close to once a minute: kept. The owner saw this cost in
    D9 ("at most one a minute"); the frame fix in 4 removes the in app part of it.

## Eng TODO choices
None: no finding was deferred, so no TODO is proposed.

## Eng approval readiness
Checked: A1 (covered by D8, the owner's "Reading until done"), A2, Q1, Q2, test gaps and outside voice
1 to 9 (implementation of approved D1, D6, E1, E3, O1, O2; decided under the owner's standing rule on
small mechanics and test shape), outside voice 10 (kept by D9). No new behavior was approved here.
Approval readiness: PASS (A1/D8, A2, Q1, Q2, tests, OV1 to OV9, OV10/D9).

## Eng required outputs

### NOT in scope (eng)
- A shorter return age or a longer one: D9 set 60 s (OV10 kept).
- An end to end Electron test of the press: the store factory and main unit tests cover the logic;
  Electron's reply order is relied on, not tested.
- E4 sync tokens: second PR after the owner's probe (D7), reviewed again when built.

### What already exists (eng)
Reused: single flight read and follow up, due rules, deadline landing, the validated `today:get`
handler, main's window focus handler (`index.ts:3601`), the first read poll. Rebuilt: none. Removed:
the latest caller guard (`useToday.ts:36`). Net new: two optional `get` fields, `reading`, `readAt`,
`retry`, one channel, a store factory.

### Failure modes (eng)
```
  NEW PATH                 | REALISTIC FAILURE                 | TEST | HANDLED          | USER SEES
  press loop               | IPC call rejects (app closing)    | Y    | loop ends        | old list, button ready
  press loop               | no connected account              | Y    | ends after 1     | button ready at once
  press loop               | slow 40 s account                 | Y    | waits (O1)       | Reading, then list
  follow up options        | press read starts nothing         | Y    | cleared          | ticks stay quiet
  window focus channel     | event lost or window not ready    | N    | next tick or open| read up to 15 min later
  board / focus listeners  | leaked after stop/start           | Y    | one of each      | nothing
```
Critical gaps (untested, unhandled and silent): 0. The lost focus event is handled by the existing
tick and is visible as an older list, not silent loss.

### Worktree parallelization
| Step | Modules touched | Depends on |
|------|----------------|------------|
| Main read options, reading, IPC | src/main/, src/preload/, src/shared/ | — |
| Window store factory and triggers | src/renderer/src/shell/, src/shared/ | main step (view fields) |
| Card button, Try again, column focus | src/renderer/src/components/, i18n | store step |
| E4 sync tokens (second PR) | src/main/ | owner probe |
Sequential implementation, no parallelization opportunity: each step needs the previous one's fields,
and they share `src/shared/todayEvents.ts`.

## Implementation Tasks
Synthesized from this review's findings. Each task derives from a specific finding above. Run with
Claude Code or Codex; checkbox as you ship. Ratios: features ~30x, tests ~50x. These replace the CEO
list's T1 to T5 for the first PR (same scope, eng corrections in); T6 to T8 stand.

- [ ] **T1 (P1, human: ~4h / CC: ~25min)** — main — read options, follow up options cleared when evaluated, one wait deadline, `reading`, `readAt`, `retry`, D6
  - Surfaced by: Eng Section 2 Q2; outside voice 6, 7; eng A1 (main side)
  - Files: `src/main/todayCalendar.ts`, `test/today-calendar.test.cjs`
  - Verify: `node --test test/today-calendar.test.cjs`
- [ ] **T2 (P1, human: ~1h / CC: ~10min)** — shared and IPC — constants in shared, arg check, `today:windowFocus`
  - Surfaced by: Eng A2; outside voice 4, 9
  - Files: `src/shared/todayEvents.ts`, `src/main/index.ts`, `src/preload/index.ts`
  - Verify: `npm run typecheck`; arg check test in `test/today-events.test.cjs`
- [ ] **T3 (P1, human: ~3h / CC: ~20min)** — window store — factory, guard removed, press loop, focus and board triggers
  - Surfaced by: outside voice 2, 3, 4, 5; eng A1
  - Files: `src/renderer/src/shell/useToday.ts`, `src/renderer/src/shell/todayStore.ts`, `test/today-store.test.cjs`
  - Verify: `node --test test/today-store.test.cjs`
- [ ] **T4 (P1, human: ~3h / CC: ~15min)** — Today card — button, Try again via `todaySections` retry, column focus, closing read, strings
  - Surfaced by: D1, E1, E2, E3; outside voice 8, 9
  - Files: `src/renderer/src/components/TodayCard.tsx`, `src/renderer/src/components/AskMeTab.tsx`, `src/renderer/src/i18n/locales/en.json`, `test/today-card.test.cjs`, `test/today-events.test.cjs`
  - Verify: `npm test`; dev office: press, edit in Google, come back to the window
- [ ] **T5 (P2, human: ~1h / CC: ~5min)** — docs — changelog, features, design pointers, header comments
  - Surfaced by: CEO stale diagram audit; versioning rule
  - Files: `CHANGELOG.md`, `docs/FEATURES.md`, `docs/designs/today-calendar.md`
  - Verify: read through; no dashes in user facing copy

_No new tasks from Performance._ E4 stays CEO T7 (probe) and T8 (second PR).

### Eng completion summary
- Step 0: Scope Challenge — scope accepted as-is (structure: original arrangement, owner rule)
- Reality rows: 7/7 applicable rows emitted (PLAN_REALITY below), 0 unverified premises
- Architecture Review: 2 issues found (A1 critical, fixed under D8; A2)
- Code Quality Review: 2 issues found (Q1, Q2)
- Test Review: diagram produced, 2 gaps identified (A1 case; store behavior tests)
- Performance Review: 0 issues found
- NOT in scope: written
- What already exists: written
- TODOS.md updates: 0 items proposed to user
- Failure modes: 0 critical gaps flagged
- Unresolved decisions: 0 in this review
- Outside voice: native Claude Plan subagent, completed (10 findings, all resolved); Codex not run under owner rule; no outside coverage
- Parallelization: 0 lanes, 0 parallel / 4 sequential
- Lake Score: N/A (no answers scored for Completeness in this review)

PLAN_REALITY: phase=eng rows=7/7 missing=none unverified=0 verdict=complete


# Design review (/plan-design-review, 2026-12-17)

Target: this plan (named path). DESIGN.md points to `branding/DESIGN.md`; the plan's tokens are the
app's (`src/renderer/src/design/tokens.css`). UI scope: the Today card header button, its Reading
state, Try again on a failure line, the column focus move, one status phrase. Initial impression 7/10.
Focus: all 7 passes (owner). Mockups: HTML and CSS with the app's tokens (owner rule, no image
designer): `~/.gstack/projects/agentvivekkumar-dontbemichael/designs/today-refresh-20261217/today-refresh-states.html`
(idle with tooltip, 2A, 2B, focus ring, failure line with Try again and a long address at 300 px).
Outside design voice: declined by the owner.

## Design passes

**Pass 1, information architecture: 8 → 9.** Header order: clock, Today, date, Refresh, info tip;
rows; failure lines. The info tip text said "about every 15 minutes", untrue once reads happen on open
and on return: corrected (DR4, a fact fix, no behavior change).

**Pass 2, states: 6 → 9.**
```
  ELEMENT        | IDLE                 | READING (press)        | FAILED                      | DONE
  ---------------|----------------------|------------------------|-----------------------------|-----------------------
  Refresh button | ink-3 arrow, tooltip | ink-4 arrow, tooltip   | ready again; the line shows  | ready; "Calendar read"
                 | "Refresh, read 4 min | "Reading…", aria-busy  | at once (D6)                 | spoken (DR2)
                 | ago"                 |                        |                             |
  Try again      | on a connected       | aria-disabled          | stays on the line           | line gone
                 | account's failed line|                        |                             |
  Card           | as shipped           | old list stays         | old list plus the line      | new list; hidden if
                 |                      |                        |                             | empty, focus to column
```
The gap was a mouse user seeing nothing after a press: DR1 (owner chose 2A, the icon dims).

**Pass 3, journey: 7 → 9.**
```
  STEP | OWNER DOES                       | FEELS              | PLAN SPECIFIES
  1    | moves a meeting in Google        | "is the app stale?"| return read (O2) updates on coming back
  2    | presses Refresh                  | wants an answer    | icon dims (DR1), Reading tooltip
  3    | read ends, nothing changed       | "did it work?"     | icon back, tooltip "read just now" (E2)
  4    | offline press                    | annoyed            | line at once with Try again (D6, E1)
  5    | closes the office                | wants tomorrow     | fresh closing read (E3)
```

**Pass 4, AI slop: 10 → 10.** No new card, section or layout; one icon button in an existing header.
No issues found.

**Pass 5, design system: 8 → 9.** Tokens: `ink-3` idle, `ink-4` reading, `card-2` hover, `indigo`
focus ring, `r-md` corner, the memory graph glyph (`MemoryGraphPanel.tsx:354`); Try again reuses
`linkBtn` (`TodayCard.tsx:51`) like Sign in again. The header height gap: DR3 (decided, a negative
block margin, no visible change but no jump).

**Pass 6, responsive and accessibility: 6 → 9.** Desktop only (Electron); the column is narrow
(about 300 px): the failure line already wraps with Try again pushed to the end (mockup state 4).
Target 28 px, as the app's other icon buttons (desktop, pointer). Keyboard: Tab reaches the button,
Enter and Space press it, focus stays while reading (`aria-disabled`, never `disabled`), indigo ring.
Screen readers: label carries the read age; failure lines are status; success was silent: DR2.
Contrast: `ink-3` on white is 5.3:1; `ink-4` reading is decorative (state also in `aria-busy`).

**Pass 7, unresolved decisions.** None left. Checked: Try again and Sign in again never share a line
(`retry` only when `signIn` false); the column focus target exists after the eng fix.

## Design decisions
- DR1 (owner, "2A: icon dims (recommended)"): the icon dims to `ink-4` while a press reads.
  Changed by the owner after trying it in the dev office (2026-12-17): a dimmed arrow read as switched off with no reason given. The arrow now spins (`cth-spin`, 0.9 s, linear, until the read ends) in its normal `ink-3`, with a busy pointer; nothing dims, Try again included. With reduced motion it stays still at 45% opacity.
- DR2 (owner, "Say \"Calendar read\" (recommended)"): a hidden status phrase after a successful press.
- DR3 (decided under the owner's rule on small mechanics): negative block margin keeps the header
  18 px.
- DR4 (decided, a fact fix): the info tip says reads happen on open and about every 15 minutes.

### NOT in scope (design)
- A spinning icon: no motion (CEO 6A); DR1 gives the busy sign.
- "Reading…" in the header text (2B): declined by the owner (DR1).
- 44 px targets: desktop app with pointer input; matches the app's icon buttons.

### What already exists (design)
The memory graph refresh glyph and icon button shape, `linkBtn`, the failure line, the card's
existing "Reading your calendar" first read state, InfoTip.

### Implementation tasks (design)
DR1 to DR4 belong to eng T4 (Today card): add `today.refreshDone` and the corrected `today.info` to
`en.json`; a source check in `test/today-card.test.cjs` that the hidden status line sits in `AskMeTab.tsx`
(always mounted) and is only set by the press path; a store test that a successful press reports done
and an automatic read does not. No new task.

## Design Review Completion Summary
```
  +====================================================================+
  |         DESIGN PLAN REVIEW — COMPLETION SUMMARY                    |
  +====================================================================+
  | System Audit         | DESIGN.md -> branding/DESIGN.md; UI: header  |
  |                      | button, Try again, status phrase             |
  | Step 0               | 7/10 initial; all 7 passes                   |
  | Pass 1  (Info Arch)  | 8/10 → 9/10 after fixes                      |
  | Pass 2  (States)     | 6/10 → 9/10 after fixes                      |
  | Pass 3  (Journey)    | 7/10 → 9/10 after fixes                      |
  | Pass 4  (AI Slop)    | 10/10 → 10/10 after fixes                    |
  | Pass 5  (Design Sys) | 8/10 → 9/10 after fixes                      |
  | Pass 6  (Responsive) | 6/10 → 9/10 after fixes                      |
  | Pass 7  (Decisions)  | 2 resolved, 0 deferred                       |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (3 items)                            |
  | What already exists  | written                                      |
  | TODOS.md updates     | 0 items proposed                             |
  | Approved Mockups     | 1 HTML board (5 states), 2A approved         |
  | Decisions made       | 4 added to plan                              |
  | Decisions deferred   | 0                                            |
  | Overall design score | 6/10 → 9/10                                  |
  +====================================================================+
```
Unresolved decisions: none.


# Eng review re-run (/plan-eng-review, 2026-12-17, after the design review)

Target: this plan. Scope: the same accepted scope plus design DR1 to DR4; structure kept (owner rule).
Scope Challenge: scope accepted as-is; no new files beyond `AskMeTab.tsx`, already in the change.

REALITY: premise-table pass premises unchanged since the first eng run, unverified=0 docs/designs/today-calendar-refresh.md:56
REALITY: already-done pass no refresh work on origin/main since 2026-12-16 src/main/todayCalendar.ts:1
REALITY: surface-check pass `today:get` handler unchanged src/main/index.ts:5634-5639
REALITY: binding-decisions pass D1 to D9, DR1, DR2 kept src/main/todayCalendar.ts:17
REALITY: numbers pass 15 min [measured: src/main/todayCalendar.ts:17]; 60 s deadline [measured: src/main/todayCalendar.ts:20]; 15 s wait cap [measured: src/main/index.ts:5637] src/main/todayCalendar.ts:17-20
REALITY: deferred-asks pass no linked issue docs/designs/today-calendar-refresh.md:7
REALITY: pr-count finding two PRs, unchanged (E4 second) docs/designs/today-calendar-refresh.md:344

Section 1, architecture: [INFORMATIONAL] (confidence: 9/10) src/renderer/src/components/TodayCard.tsx:77-79
— R1: "a visually hidden `role="status"` line in the card" (DR2) cannot speak when the press leaves the
card empty, because the card then returns null, and a live region must be mounted before its text
changes. Fix: the line lives in the always mounted column root. Covered by DR2 (owner: say "Calendar
read" after a press). Disposition: accepted, spec updated.

Section 2, code quality: [INFORMATIONAL] (confidence: 7/10) src/renderer/src/components/TodayCard.tsx:51
— R2: Try again (`linkBtn`, `indigo-text`) ignores presses while reading but would look active, unlike
the dimmed icon (DR1). Fix: `ink-4` and a default pointer while reading. Decided (owner rule on small
mechanics). Disposition: accepted, spec updated.

Section 3, tests: the store and card tests gain R1 (status line placement; success after a press only).
Every other path keeps its planned test; diagram unchanged from the first run. No new gap.

Section 4, performance: no issues found (the design adds no reads).

## Eng re-run outside voice (Claude Plan subagent, native fallback; Codex not run under owner rule)

Completed in 243 s, inside the five minute timer. Native findings, not outside coverage.
VERDICT: FINDINGS (5 Medium, 6 Low). Each was checked against the code (`test/load-ts.cjs:10,60`,
`App.tsx:492-493`, `TodayCard.tsx:77-79,160-171`, `todayCalendar.ts:83,112`). All applied; each builds
an approved behavior (D1, D6, DR1, DR2, O2, D7) and was decided under the owner's standing rule on
small mechanics and test shape:
1. status cleared when a press starts, so a second press is announced; 2. "done" defined (a read ran,
no connected failure; needs attention accounts do not block it); 3. focus to the Refresh button when
Try again's line goes; 4. the DR1, DR2, R1, R2 and OV tests copied into the binding Tests section;
5. the store factory in its own loadable file, default instance built lazily; 6. a `pressing` flag
in the snapshot; 7. open and return reads keep the 15 minute retry wait for non network failures
(keeps the shipped wait; only presses and closing skip it); 8. the IPC section lists the new channel
and its unsubscribe; 9. board mode includes person mode with no person picked; 10. the E4 probe never
enters the first PR; 11. a failed press is announced too ("Calendar not read"), following D6.

## Eng re-run completion summary
- Step 0: Scope Challenge — scope accepted as-is
- Reality rows: 7/7 applicable rows emitted, 0 unverified premises
- Architecture Review: 1 issue found (R1)
- Code Quality Review: 1 issue found (R2)
- Test Review: diagram unchanged, 0 new gaps (outside voice added cases)
- Performance Review: 0 issues found
- TODOS.md updates: 0 items proposed; Failure modes: 0 critical gaps; Unresolved decisions: 0
- Outside voice: native Claude Plan subagent, completed (11 findings, all resolved); no outside coverage
- Parallelization: sequential, unchanged; Lake Score: N/A

PLAN_REALITY: phase=eng rows=7/7 missing=none unverified=0 verdict=complete

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | 5 proposals, 5 accepted, 0 deferred |
| Outside Review | native Claude Plan subagent, after CEO, Eng and the Eng re-run (Codex not run under owner rule) | Independent 2nd opinion | 3 | completed (native, not outside coverage) | 10, 10 and 11 findings; all resolved |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 2 | ISSUES OPEN | 2 issues, 0 critical gaps (both resolved in the plan) |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | CLEAR | score: 6/10 → 9/10, 4 decisions |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | — | — |

- **OUTSIDE COVERAGE:** Codex plan review skipped at CEO, eng and the eng re-run under the owner's rule (Codex only for the adversarial DeepSeek pass); native fallback completed each time (10, 10, 11 findings, all resolved); design outside voice declined by the owner; no completed external review.
- **CROSS-MODEL:** not applicable; no external reviewer completed.
- **VERDICT:** CEO + DESIGN CLEARED. eng review required

NO UNRESOLVED DECISIONS
