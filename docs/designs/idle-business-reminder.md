# A reminder when another business has been closed too long

Status: CEO and eng reviewed 2026-12-13, built the same day (see Build notes) and shipped in 0.6.1. T6 (Open it on a signed build) stays open.

Ask (owner, 2026-12-13): "when a user have multiple businesses, it would be great to get a reminder when other offices are not opened for too long".

## What the app does today (receipts)

- One business is open at a time. Every other business is closed: its agents, mail checks and schedules do not run until the owner opens it (docs/designs/separate-businesses.md D16; step two, both at once, is deferred in TODOS.md:59-65).
- The app notes when the open business stops, on a switch away or a quit: `noteOfficeClosed()` writes `offices[id].closedAt` (src/main/officeSettings.ts:332-338, called at src/main/index.ts:4722 and 6643).
- `listBusinesses()` returns each business's state and `closedAt` (src/main/officeSettings.ts:175-191). The top bar's business menu and Settings, Your businesses show "Closed since <time>" (src/renderer/src/shell/BusinessMenu.tsx:123-124, src/renderer/src/components/YourBusinesses.tsx:69).
- A closed business's schedules are kept in its settings (`offices[id].settings.missions`), and `nextRunAt()` gives each job's next run (src/shared/missions.ts:131).
- A closed business's open questions for the owner are its `blocked` cards with an unanswered `humanQA` entry in `<office folder>/hive/tasks.json`, readable from disk while it is closed (src/renderer/src/components/AskMeTab.tsx:214).
- The app already shows macOS notifications from main (src/main/index.ts:780, 2704).
- This Mac today: three businesses, each closed between 0.4 and 1.3 days [measured: config.json, 2026-12-13].

## Step 0A. Premise

- **Real problem:** a closed business is frozen. Its customers' mail goes unread, its schedules don't run and its questions for the owner wait, and nothing tells the owner while they work in another business. The menu shows "Closed since", but only when the owner opens the menu.
- **The ask solves a proxy, partly:** "closed for N days" stands in for "something there needs you". A quiet business closed for a week may need nothing, and a busy one may need the owner after a day.
- **Cost of doing nothing:** a business the owner forgets about misses mail, follow ups and scheduled work for days, with no signal.
- **The full fix** is step two (both businesses running at once), which is deferred (XL). A reminder is the stopgap until then.

## Step 0B. Existing code to reuse

| Sub-problem | Reuse | Gap |
|---|---|---|
| When a business closed | `closedAt` (officeSettings.ts:332-338) | missing for a business closed before the field existed, or one never opened on this install |
| List of businesses with state | `listBusinesses()` (officeSettings.ts:175) | none |
| Where to show it | business menu rows and Your businesses (BusinessMenu.tsx:123, YourBusinesses.tsx:69) | no badge on the closed button, no line about what waits |
| Opening the other business | switch through closing time (E4, D10) | none |
| What waits there | missions + `nextRunAt` (missions.ts:131); blocked cards with open asks in its tasks.json | not read for a closed business today |
| OS notification | `new Notification` in main (index.ts:780) | no rule for how often |

## Step 0C. Dream state

```
  CURRENT STATE                     THIS PLAN                          12-MONTH IDEAL
  "Closed since" in the menu,  ->   the owner is told when another  ->  both businesses run at once
  seen only when opened; a          business has been closed too        (step two); one Needs you list
  forgotten business is silent      long (and, if chosen, what waits)   marked by business; no reminder
                                                                         needed because nothing freezes
```

The reminder moves toward the ideal: whatever it reads about a closed business ("what waits there") is the same data step two's combined Needs you list needs.

## Landscape (search, 2026-12-13)

- Layer 1: apps with several accounts mark the other accounts on the switcher. Slack puts a dot on a workspace with activity and a red badge when something needs you ([Slack guide](https://slack.zendesk.com/hc/en-us/articles/360025446073-Guide-to-Slack-notifications)); Shift sums unread items per workspace with opt outs ([Zapier](https://zapier.com/es/blog/slack-notifications-multiple-workspaces)).
- Layer 2: reminder advice is consistent: few nudges with growing gaps, stop until the user returns, let the user set it, and make each one actionable ([Smashing](https://smashingmagazine.com/2025/07/design-guidelines-better-notifications-ux/), [DEV](https://dev.to/driftya/designing-respectful-notifications-in-a-social-platform-41pc), [Courier](https://www.courier.com/blog/how-to-reduce-notification-fatigue-7-proven-product-strategies-for-saas)).
- Layer 3: in those apps the other account keeps running in the cloud, so "unread" exists. Here a closed business is frozen, so no new mail is ever counted there. What can be known without opening it: how long it has been closed, which of its schedules came due and did not run, and which of its questions wait on the owner. **Eureka:** tell the owner what the closed business missed, not only how many days passed.

## Reality rows

```
REALITY: premise-table finding unverified=1 (a business closed before closedAt existed has no closedAt: inferred from the field's only writer, not checked on an old install) src/main/officeSettings.ts:332
REALITY: already-done pass no commit on origin/main since 2026-11-18 adds a closed business reminder (git log --grep remind/closed since at 7be8d9ea) src/main/officeSettings.ts:175
REALITY: surface-check pass listBusinesses, noteOfficeClosed, nextRunAt and the business menu rows exist as named src/shared/missions.ts:131
REALITY: binding-decisions pass gstack-decision-search found no branch decisions; memory rules kept: Michael orchestrates and the app is the interface; schedules run as configured; less verbose UI; MoblizeIT is a reference office (fix for every install) docs/designs/separate-businesses.md:64
REALITY: numbers pass three businesses, closed 0.4 to 1.3 days [measured: src/main/officeSettings.ts:337 closedAt read from config.json]; no threshold claimed yet docs/designs/idle-business-reminder.md:5
REALITY: deferred-asks pass no linked issue docs/designs/idle-business-reminder.md:5
REALITY: pr-count pass no .gstack/ship-policy.json, one PR (rides the running branch to the next release) TODOS.md:59
```

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| IDLE-1 approach (owner) | the ask; a closed business is frozen (0A); Layer 3 eureka | none: "Closed since" only inside the menu | A) a reminder after N days closed, B) A plus what waits there (missed schedules, open questions), C) build step two instead | approved: B | D1 answer 2026-12-13, "B) Days plus what waits (recommended)", asked again after the owner's question "how will option B figure out what is missing while office is closed?": a reminder after a set time closed, carrying counts read from the closed business's own files (open asks, follow ups past due, scheduled jobs that missed a run); no mail count, no network, never shown to agents |
| D2 mode (owner) | 0E | — | four modes | approved: SELECTIVE EXPANSION | D2 answer 2026-12-13, "Selective expansion (recommended)" |
| X1 mail count (owner) | 0G | none | add / defer / skip | skipped | D3 answer 2026-12-13, "Skip": never count mail for a closed business; no TODO |
| X2 Open it on the notification (owner) | 0G | none | add | approved: add | D4 answer 2026-12-13, "Add to this plan (recommended)": the notification's Open it switches through closing time |
| X3 how long is too long (owner) | 0G | none | per business time | approved, amended | D5 answer 2026-12-13, owner's own words: "consider not opened for more than 4 hours is too long. owner can snooze it for a long time if they want for a particular business": one fixed time, 4 hours, for every business; a per business snooze that can be long; no per business time setting |
| X4 button marks (owner) | 0G | none | number when something waits, dot when only time | approved: add, with a limit | D6 answer 2026-12-13, "option A as long as no where additional agents are created just to track this": the marks are added; no agent, Michael or Claude session is started or used to track closed businesses |
| D7 plan approval (owner) | 0H | — | approve | approved | D7 answer 2026-12-13, "Approve and continue (recommended)" |
| R1 notice repeat (owner, Section 4) | one notice per spell left a closed business quiet for good | once per spell | daily / per spell / every 4 hours | approved: every 4 hours | D8 answer 2026-12-13, "Every 4 hours": the notice repeats every 4 hours while the business stays closed and unsnoozed |
| Q1 what the count covers (owner, outside voice OV2) | useNeedsYou.ts:170 counts seven kinds | open questions and reports only | everything Needs you counts / questions only | approved: everything | D9 answer 2026-12-13, "Everything Needs you counts (recommended)": one shared count rule over every owner decision kind read from the closed business's files; reports and running office items excluded |
| OV1, OV3, OV4, OV5, OV7 (reviewer) | outside voice, each confirmed in code | as planned | corrections | applied | factual corrections that keep D1 to D9's behavior (same count as Needs you, non-writing reads, the switch and menu plumbing, Section 9 text) |
| OV6 (reviewer) | To do nextAt is a member's step | follow ups in the number (D6) | drop from the number | declined, kept | D6 answer stands; copy says "follow ups due" |

## Answered: IDLE-1 (D1, "B) Days plus what waits (recommended)")
Commitment comparison:

```text
Commitment                          | Source/approval or pending | Current        | A days only         | B days + what waits     | C both at once
Owner told a business sits closed   | the ask                    | only in menu   | yes                 | yes                     | not needed (nothing closes)
Reminder says why it matters        | 0A proxy finding           | no             | no, days only       | yes: missed jobs, asks  | n/a
Reads a closed office's files       | 0B                         | no             | no                  | yes, its tasks.json     | n/a
Owner sets how long is too long     | Layer 2                    | no             | yes                 | yes                     | n/a
Effort                              | estimate                   |                | S                   | M                       | XL
```

Question: D1 — IDLE-1: How should the app remind the owner about a business that has been closed too long?
Project: Don't Be Michael, an office of AI agents on the owner's Mac. ELI10: only one business runs at a time. A closed business is frozen: its mail isn't read, its schedules don't run and its questions for you wait. Today the only sign is "Closed since" inside the business menu. Stakes: a forgotten business misses customers and scheduled work for days. Recommendation: B, because days closed is only a stand in; telling the owner that 3 scheduled jobs didn't run and 2 questions wait is what makes them open it, and it needs no network, only files the app already keeps. Note: options differ in kind, not coverage — no completeness score.
Header: Approach
A) Days closed only
After a business has been closed longer than a time the owner sets, the business button gets a dot, its menu row says how long, and one Mac notification goes out, then nothing until it is opened. Effort S, risk low, reuses closedAt and the menu. ✅ Smallest change, built on what is there. ✅ Easy to understand. ❌ Says nothing about whether anything needs the owner, so a quiet business nags and a busy one waits the full time.
B) Days plus what waits (recommended)
Same reminder, plus what waits, read from files only (no agents, no network): questions on its Needs you (blocked cards with an open ask in its tasks.json), follow ups that came due while closed (cards whose check back time passed), and its scheduled jobs that missed a run (its saved schedules with nextRunAt). New mail is not counted. Effort M, risk low. ✅ The reminder says why to open it now. ✅ The same counts feed step two's combined Needs you list later. ❌ Reads another business's files from the open one (owner's own data, counts only, never shown to agents), and an hourly standup misses a run within an hour of every close.
C) Build step two instead
Run every business at once so none ever freezes, and drop the reminder. Effort XL, risk high. ✅ Removes the problem itself. ✅ Was the chosen direction (D1, 2026-11-18). ❌ Weeks of work, doubles Claude usage, and was deferred on purpose; nothing helps the owner until it ships.

## Mode

SELECTIVE EXPANSION (D2, 2026-12-13, "Selective expansion (recommended)"). B is the floor; each extra is asked on its own.

Found while choosing extras: a closed business's missed jobs already run once when it reopens (`armPlan` catch up floor for timed and weekly jobs, an overdue interval job fires at once; src/shared/missions.ts:218-240). So "jobs that missed a run" means "jobs that will catch up when you open it".

## 0F/0G. HOLD checks on B

1. Complexity: about 12 files [estimated], one new module (the counts). Under the challenge line for new services; the counts stay one pure function plus one main reader.
2. Minimum for the goal: the counts, a time setting, a mark on the business button, a line on the menu row and in Your businesses, and one Mac notification per crossing.
3. Invariants kept: the open business's agents never learn about another business (separate-businesses isolation); the app shows, never moves cards or runs another business's jobs (Michael orchestrates); schedules keep running as configured (the reminder changes no schedule).

## 0G. Extras (pending until answered)

| ID | Extra | Effort | Risk | Recommendation |
|---|---|---|---|---|
| X1 | New mail count for a closed business (log in to its mailboxes read only, count unread) | M | medium | Defer |
| X2 | "Open it" on the Mac notification, switching through closing time | S | low | Add |
| X3 | How long is too long set per business, on its row in Your businesses | S | low | Add |
| X4 | Two marks on the business button: a number when questions or follow ups wait, a plain dot when only time has passed | S | low | Add |

### currentDecision (X1)
Question: D3 — X1: Should the reminder also count new mail in the closed business?
Header: Mail count
A) Defer to TODOS.md (recommended): Ship B's file counts first and see if they are enough. Effort S now (zero implementation work), risk low. ✅ Keeps this change small and offline. ✅ No second business's mailbox is opened from the open one. ❌ The biggest thing waiting, customer mail, stays invisible until the owner opens that business.
B) Add to this plan: Every few hours while a business is closed, log in to each of its mailboxes read only and count unread mail. Effort M, risk medium. ✅ Shows the signal owners care about most. ✅ Read only, nothing marked as read. ❌ Uses that business's saved logins from the open one, adds network failures and Google sign in refreshes to a reminder.
C) Skip: Never count mail for a closed business. ✅ Nothing to build. ✅ Keeps businesses strictly apart. ❌ Owners keep guessing about mail.

### currentDecision (X2)
Question: D4 — X2: Should the Mac notification have an Open it button?
Header: Open button
A) Add to this plan (recommended): The notification's button opens that business through closing time, the same switch as the menu. Effort S, risk low. ✅ One click from reminder to the business. ✅ Reuses the existing switch, nothing new to go wrong. ❌ A click starts closing the business you are in.
B) Defer to TODOS.md: Notification only says it; the owner opens the menu. Effort S (zero now). ✅ Smaller. ✅ No accidental switch. ❌ An extra step every time.
C) Skip: ✅ Nothing to build. ✅ No surprise switches. ❌ Same extra step, never fixed.

### currentDecision (X3)
Question: D5 — X3: Should "how long is too long" be set per business?
Header: Per business
A) Add to this plan (recommended): Each business row in Your businesses has its own time (default 3 days), with Never. Effort S, risk low. ✅ A holding company checked monthly and a shop checked daily both fit. ✅ Never turns it off for one business. ❌ One more control per row.
B) Defer to TODOS.md: One time for every business now. Effort S (zero now). ✅ Simplest setting. ✅ Can split later. ❌ A quiet business nags or a busy one waits too long.
C) Skip: ✅ Simplest forever. ✅ Less UI. ❌ Same mismatch, never fixed.

### currentDecision (X4)
Question: D6 — X4: Should the business button show a number when something waits, and only a dot when just time has passed?
Header: Button mark
A) Add to this plan (recommended): A number (questions plus follow ups waiting) when anything waits, a plain dot when only the time is up. Effort S, risk low. ✅ Tells urgent from overdue at a glance, like other apps with several accounts. ✅ Uses the counts B already makes. ❌ Two looks to explain in the info tip.
B) Defer to TODOS.md: One dot for both. Effort S (zero now). ✅ Simpler. ✅ Can add later. ❌ The owner must open the menu to see whether it matters.
C) Skip: ✅ Simpler forever. ✅ Less to test. ❌ Same.

## Answers to the extras (2026-12-13)

D3 X1 Skip. D4 X2 Add. D5 X3 amended by the owner (4 hours for all, per business snooze). D6 X4 Add, with no agent created or used to track it.

## Accepted scope (working plan)

Everything below runs in the app's main process and the top bar. No agent, Michael or Claude session reads, counts or is told anything about another business (D6 limit; separate-businesses isolation). Small mechanics below were decided by the reviewer under the owner's rule to decide small choices in plan reviews (2026-10-27); spec review 1 (2026-12-13) corrected several.

1. **Too long = 4 hours (D5).** A closed business (state `closed` in `listBusinesses`) is due once `now - closedAt >= 4 h`. Not a setting (supersedes the "time setting" in 0F item 2 and the "Owner sets how long" row of the D1 grid). Businesses in `setup` or `missing` state, and the open one, are never due. A closed business with no `closedAt` (closed before the field existed, or never opened on this install) gets `closedAt = now` the first time the reader sees it, so it becomes due 4 hours later.
2. **What waits (D1, B; arrangement D10).** Saved while the business is open, used while it is closed. A closed business changes nothing while closed, so this is its count.
   - `needsYou`: the window's own Needs you number (useNeedsYou.ts:170, D9), without the items about a running office (the engine setup card, a stop only the owner can fix, silent members: useNeedsYou.ts:175-180) and never with reports (OV3). `publish()` keeps this owner items number apart before adding those, and sends it to main when it changes (`needsYou:report`).
   - `needsYouReturns`: the times at which an owner item hidden now comes back on its own (a Not now on a foundation question ends, `isSnoozed`; a list's shelf life ends, `isSettled`), sent with the number. While closed, each passed time adds one (EOV1).
   - `followUpDue`: the due times of To do cards (`nextAt`, valid by `isNextAt`) and Waiting cards (`waitingChecks` with the hive's own clocks), computed in main from the live board after the card parser and `ownerLedger` (no triage cards, EOV6).
   - `catchUpDue`: for each enabled schedule that is not the office's own upkeep (`kind === 'heartbeat'`, `kind === 'compact'`, `m.id === OPS_STANDUP_MISSION.id`): the save time when `armPlan` would fire it at once (already missed), else its next run time (`nextRunAt`) (EOV3).
   - An unreadable board or schedule list at save time keeps the previous saved values instead of saving zero (EOV5).
   - While closed: follow ups = due times at or before now; catch ups = schedules whose saved next run is at or before now. A business with no saved values (closed before this shipped, or one whose save failed) has unknown counts: the dot and the time only.
   - One pure function `whatWaits(saved, now)` and `dueTimes(tasks, clocks, missions, now)` in `src/shared/closedBusiness.ts`.
3. **Saving and reminding** (main): the saved values live in the business's own app data file `closed-waits.json` (`officeDataPath`, userData/offices/<id>/), not config.json, so saves never fire `config:changed` (BusinessMenu.tsx:43 reloads on it). Saved, with the due times recomputed each time, on each `needsYou:report`, on each board or schedule change, and on every reminder tick for the open business (written at most every 5 seconds), and at close (`noteOfficeClosed`). After a crash the counts are at most 5 seconds old and the due times at most one tick old (EOV4). Needs you reads the board again when the window is shown (`visibilitychange`), since it skips reads while hidden (useNeedsYou.ts:233), so a business switched from a window that was minimized saves a fresh number (EOV2; this also fixes a stale Needs you number after unhiding today). After the office is noted closed, later reports from that process are ignored, so a late report can never land on the business opened next (E4). The reminder tick reads each closed business's `closed-waits.json` (app data the app wrote, never the business's own folder) on launch, every 15 minutes, on waking from sleep (`powerMonitor` resume), and after a switch, add, remove, relocate, snooze change or Open it, and returns `due`, `waits` and `snoozedUntil` on the `listBusinesses` rows (new optional fields). The renderer refreshes on `config:changed`, which the tick sends only when a business's due state or counts changed, and which snooze and `lastRemindedAt` writes send anyway.
4. **Snooze per business (D5).** On the business's row in Settings, Your businesses: Remind me again, with For a day, For a week, For a month and Not until I turn it back on. Stored as `offices[id].remindSnoozedUntil` (a time, or `'off'`). A snoozed business shows no mark and sends no notification; its row says until when, with Turn back on. Opening the business does not end a snooze. When a timed snooze ends and the business is still due, it notifies at the next check, then every 4 hours.
5. **Marks on the business button (D6).** A number (sum of `asks + followUps` over due, unsnoozed businesses with known counts) when above zero; else a plain dot when any closed business is due (unknown counts give the dot); else nothing. Tooltip and the button's accessible label say it in words. Catch up jobs show on the row only.
6. **Menu row line.** A due business's row in the menu and in Your businesses reads like "Closed 6 hours · 1 on Needs you · 2 follow ups · 3 jobs to catch up" (no dashes; parts at zero are left out; unknown counts give only the time). One formatter, `closedForText(ms)`, and one key family, used by the row and the notification.
7. **One notification per closed spell (D4).** An app warning like "Agents need a restart" (docs/designs/michael-only-notifications.md, row 6; sent through `ownerToast`, index.ts:2701, so it follows the Notifications switch), titled with the business's name: body like "Closed 6 hours. 1 on Needs you and 2 follow ups wait." (or "Its mail and schedules wait." when counts are zero or unknown). Clicking the notification opens that business on every platform; on macOS it also has an Open it button. Repeats every 4 hours while the business stays closed and unsnoozed (D8): `offices[id].lastRemindedAt` holds when it last went out, so a relaunch doesn't send it early; a new closed spell starts the count again from its `closedAt`. When two or more businesses become due in the same check (at launch or on a tick), one notification names them all and clicking it brings the window forward with the business menu open.
8. **Open it** calls the switch's main side, extracted from the `config:changeHome` handler into one function both use (OV4), so it does exactly what choosing the business's row does: a switch through closing time (E4, D10); during a closing already running it carries on to that business (D20); if the business has since gone missing or into setup, it brings the window forward and sends `businessMenu:open`, a new event the top bar listens for (OV4).
9. **Copy** in en.json, no dashes, one info tip on Your businesses for what the marks mean (less verbose UI).
10. **Tests** (`test/closed-business-reminder.test.cjs`, plain node where it can): `whatWaits` (no saved values → unknown; follow ups and catch ups counted against now; upkeep not counted); `dueTimes` (To do `nextAt`, invalid `nextAt` ignored, Waiting by `waitingChecks` with and without a `nextAt`, triage cards left out, a schedule missed before close counts at once, upkeep left out, an unreadable board keeps the previous values); a foundation Not now ending while closed adds one; the owner items number leaves out the running office items and reports (useNeedsYou); `reminderPlan` (due at exactly 4 hours; snoozed; repeat at 4 hours across a relaunch; snooze end; two due in one check grouped); a report after close is ignored; saving writes the app data file and never config.json; Open it routes like the row (switch, during closing, missing or setup → menu); no closed business's folder is read and no agent, hive message or prompt mentions another business (a scan of the reminder module); copy has no dashes.
11. **Verify before building the button:** Electron notification action buttons on macOS need a signed app and an alert style entry in Info.plist (electron-builder `extendInfo`); check it on a signed build. If it can't be had, the body click is enough and the button is dropped (no owner question: D4's Open it stays as the click).

## Spec review (2026-12-13)

Two reviewer launches. Review 1: 6/10, 17 issues, all applied. Review 2: 9/10, all 17 confirmed fixed, 2 new clarity items (the questions count includes reports; two file locations unnamed), both applied after it: the count reads "on Needs you", and the files are named. Issues verified: 2 of 2 against the text above (not re-reviewed).

Plan approval: D7 answer 2026-12-13, "Approve and continue (recommended)": both documents as they stood after spec review 2.

## 0I. Temporal interrogation

```
  HOUR 1 (foundations):   offices live in config.offices (officeSettings.ts); a closed office's files are under
                          its home: hive/tasks.json, privateRoot(home)/foundations.json and card-guard.json.
                          Foundations reads through a home() dep (foundations.ts:216), so a read-only instance per
                          closed home works; the card guard file is private to Hive (hive.ts:4717), so the Waiting
                          clocks need a small plain reader by home.
  HOUR 2-3 (core logic):  moving the Needs you row rule (AskMeTab.tsx:214-223) into src/shared without changing
                          its rows; foundationAsk/isSnoozed/isSettled are already shared (@shared/foundations).
                          armPlan needs standupId and standupFiredThisLaunch: pass true so the standup's own
                          launch rule never counts.
  HOUR 4-5 (integration): a switch started from main (the notification), not the renderer: reuse the main side of
                          the menu's switch (pendingSwitch, E4). config:changed reloads many screens, so the tick
                          writes config only when something changed.
  HOUR 6+ (polish/tests): macOS action buttons on a signed build (item 11); Windows untested by rule (ships anyway).
```

Effort: human team about 3 days; CC + gstack about 2 hours [estimated].

## Section 1: Architecture

```
  main process                                                renderer (top bar, Settings)
  ┌──────────────────────────────────────────────┐            ┌──────────────────────────────┐
  │ reminder tick (launch, 15 min, resume,        │            │ BusinessMenu button: number  │
  │   after a switch/add/remove/relocate/snooze)   │ config:    │   or dot                     │
  │   listBusinesses() ── closed rows              │ changed ──▶│ menu rows: "Closed 6 hours · │
  │   per closed home (read only):                 │            │   1 on Needs you · ..."      │
  │     hive/tasks.json  private/foundations.json  │            │ Your businesses: snooze      │
  │     private/card-guard.json  offices[id].missions           └──────────────────────────────┘
  │   whatWaits() (src/shared, pure) ◀── needsYouRows() ◀── also AskMeTab (Needs you)
  │   writes offices[id]: closedAt (stamp), remindedFor, remindSnoozedUntil (snooze IPC)
  │   ownerToast-class notification ── click / Open it ──▶ existing switch (closing time, E4)
  └──────────────────────────────────────────────┘
  never: hive, agents, Michael, prompts (D6 limit)
```

- Coupling: one new shared module and one main module; AskMeTab now depends on the shared row rule instead of owning it (justified: one count, two places).
- Config writes are `writeConfig`'s synchronous read, merge, write (config.ts:785), so the tick and a Settings save never interleave in the one main thread.
- Scaling: a handful of businesses; at 100 businesses the 15 minute tick parses 100 task files, see Section 7.
- Single point of failure: config.json, as for everything else; a failed write leaves the reminder unsent, never wrong.
- Security boundary: the open business's agents get nothing; only counts and the business's own name reach the window and the notification.
- Rollback: an older build ignores the new optional fields; reversible in one release.
- Findings: none beyond those already in the accepted scope.

## Section 2: Error and rescue map

```
  CODEPATH                         | WHAT CAN GO WRONG                     | RESCUE                                   | OWNER SEES
  ---------------------------------|---------------------------------------|------------------------------------------|---------------------------
  read <home>/hive/tasks.json      | missing, unreadable, bad JSON         | counts null                              | time only, dot
  read foundations.json            | missing or bad                        | no foundation filter (Needs you's own    | count as Needs you shows
                                   |                                       |   behavior with no record)               |   with no record
  read card-guard.json waiting      | missing or bad                        | Waiting cards by nextAt only             | follow ups may be fewer
  missions in offices[id].settings  | not an array, bad row                 | repairMissionText rules, bad rows skipped | catch ups may be fewer
  homeFolderStatus                  | folder gone or disk unmounted         | listBusinesses says missing: never due   | "Folder not found" as today
  writeConfig (stamp, remindedFor)  | disk full, permission                 | catch, log fixed words, retry next tick  | maybe the notice again later
  Notification                      | unsupported, switched off             | marks only                               | marks, no notice
  click / Open it                   | switch refused (missing, setup now)   | window forward, business menu open       | the menu
  the tick itself                   | any throw                             | caught per business; others still run    | that business: time only
```

- No catch-all hides a failure: each rescue is per file and per business, and every catch logs one fixed line ("[closed-business] <step> failed for one business"), never a path or card text (owner rule on report fields, 2026-12-08).
- No LLM call anywhere in this feature.

## Section 3: Security and threat model

| Threat | Likelihood | Impact | Mitigated? |
|---|---|---|---|
| Another business's card text reaching the open business's agents or prompts | Low | High (isolation) | Yes: only counts leave the reader; the module may not import the hive or send messages (test in item 10) |
| Prompt injection through a closed business's card titles | Low | Medium | Yes: no card text is shown or sent anywhere; counts and the business's own name only |
| A crafted tasks.json in a closed folder (huge, deep) | Low | Low | Parsed as today's readers do; size measured in Section 7; a parse failure gives null |
| Notification click switching business unexpectedly | Low | Low | Same as choosing the row: closing time with Cancel switch (D20) |

No issues found beyond these, all mitigated by the accepted scope.

## Section 4: Data flow and interaction edge cases

```
  INPUT (files, config) ─▶ VALIDATE (JSON parse, isNextAt, armPlan rules) ─▶ COUNT (whatWaits) ─▶ PERSIST (stamp, remindedFor) ─▶ OUTPUT (marks, row, notice)
    nil: file gone → null        invalid row → skipped              null stays null         write fails → next tick           unknown → dot
    empty: [] → zeros            nextAt > 30 days → not due          zeros → time only       duplicate tick → remindedFor     zeros → time only
    stale: a closed office's files don't change while it is closed; its counts change only with time (follow ups, catch ups)
```

Async ordering: the tick reads the open office from `harnessHome`; a switch writes `closedAt` (noteOfficeClosed) before it writes the new home, so the business just closed is never due at once, in either order of tick and switch. A tick during closing time sees the old office still open.

| Interaction | Edge case | Handled? | How |
|---|---|---|---|
| Notification click | twice, or during a closing already running | Yes | carries on to that business (D20) |
| Notification click | business went missing or into setup | Yes | window forward, menu open (item 8) |
| Snooze | chosen while its notice is on screen | Yes | the notice still opens it; no new notice until the snooze ends |
| Mac asleep for days | ticks stop | Gap, fixed in place | also check on `powerMonitor` resume (added to item 3's triggers: decided, small) |
| Clock set back | now < closedAt | Yes | not due |
| App quit overnight | every other business due at launch | Yes | one grouped notice at launch (item 7) |
| Business left closed for days | one notice per spell would mean one notice, ever | Yes (R1, D8) | repeats every 4 hours until opened or snoozed |

### Answered: R1 (D8, "Every 4 hours")
Question: D8 — R1: Should the notification repeat while a business stays closed?
Header: Repeat
A) Once a day until opened or snoozed (recommended): a business still closed gets its notification again every 24 hours. Effort S, risk low. ✅ Matches your "snooze it for a long time": snooze is what quiets a business you leave closed on purpose. ✅ A forgotten business is not forgotten after one missed notice. ❌ A daily notice per closed business until you snooze it.
B) Once per closed spell: one notification the first time it passes 4 hours, then only the marks until it is opened. Effort S, risk low. ✅ Fewest interruptions (the usual advice). ✅ Marks stay as a reminder. ❌ One dismissed notice and the business is quiet for good, and snooze only matters for the marks.
C) Every 4 hours: repeat at the same 4 hours. Effort S, risk low. ✅ Hardest to miss. ✅ Same rule everywhere. ❌ Up to six notices a day per business; likely muted.

## Section 5: Code quality

- Fits existing patterns: pure counting in `src/shared` with a plain node test, main reads files like `checkedBackfill.ts:131`, the row line beside "Closed since" in BusinessMenu and YourBusinesses.
- Duplication removed, not added: the Needs you row rule leaves AskMeTab.tsx:214-223 for `needsYouRows`; the follow up rule is `waitingChecks`; the catch up rule is `armPlan`.
- Naming: `whatWaits`, `needsYouRows`, `closedForText`, `lastRemindedAt`, `remindSnoozedUntil` say what they hold.
- Complexity: `whatWaits` is three small counts; the due and notify choice (due, snoozed, last reminded, grouped) goes in one pure `reminderPlan(rows, now)` so the tick has no branching of its own and the test covers it.
- Finding (WARNING, decided): moving the Needs you rule must not change a single row; the test compares the old and new results on the same boards (item 10 already requires it).

## Section 6: Tests

```
  NEW THING                         TYPE         HAPPY                         FAILURE                         EDGE
  whatWaits                         unit         counts on a real shaped board tasks.json missing / bad → null  [] → zeros; upkeep jobs not counted;
                                                                                                                never fired interval counted
  needsYouRows                      unit         same rows as Needs you today  no foundations record            snoozed / settled foundation asks, reports
  reminderPlan                      unit         due at 4 h, notice at 4 h     snoozed → nothing                exactly 4 h; clock back; two due → one grouped;
                                                                                                                lastRemindedAt + 4 h across relaunch
  reader (main)                     integration  closed homes read             unreadable file → null, others ok no closedAt → stamped once
  tick + config:changed             integration  writes only on change         write failure logged, retried    sleep and resume
  notification click / Open it      static+unit  routes like the row           missing / setup → menu           during closing → carries on
  isolation                         static scan  module imports no hive, sends no message, writes no prompt
  copy                              static       en.json keys, no dashes
```

- 2am Friday test: three businesses, one closed 5 hours with one open ask, one snoozed, one closed 30 minutes: exactly one notice, the number 1 on the button, the snoozed one silent.
- Hostile QA: a tasks.json that is valid JSON but not an array, cards with `nextAt` in 2099, a mission with no times: no throw, sensible counts.
- Flakiness: every time comes in as `now`; no real timers in the unit tests.
- No LLM or prompt change: no eval suite applies.

## Section 7: Performance

- Measured task files: 955 KB, 291 KB and 51 KB [measured: this Mac, 2026-12-13]. Parsing about 1.3 MB every 15 minutes is a few milliseconds.
- Decided: cache each closed business's parsed files by path, size and modified time; a closed office's files don't change while it is closed, so after the first read a tick parses nothing until time alone changes the counts (follow ups and catch ups are recomputed from the cached cards).
- No database, no network, no agent; the tick runs off the main thread's idle time and never blocks a window.

## Section 8: Observability

- One log line per notice sent ("[closed-business] reminded <count> business(es)") and per read failure (fixed words, Section 2).
- No Pulse metric: the owner sees it working on the button; a failure shows as "time only" counts, which is visible.
- Debuggability: `lastRemindedAt`, `remindSnoozedUntil` and `closedAt` in config.json explain any notice after the fact.
- No new dashboard, alert or runbook: a local reminder with no service behind it.

## Section 9: Deployment and rollout

- No migration: new optional fields on `offices[id]` only; a missing `closedAt` is stamped on first sight (item 1).
- First launch after the update: every business with a `closedAt` more than 4 hours old is due at once, so the owner gets one grouped notice (expected under D5); a business with no `closedAt` is stamped then and becomes due 4 hours later (item 1).
- No feature flag: small, owner facing, and off by snooze per business.
- Rollback: install the previous release; it ignores the new fields.
- Windows ships untested by the owner's rule; the body click works there, the Open it button is macOS only.
- Check after release: the owner's Mac with three businesses shows the marks and one grouped notice at launch.

## Section 10: Long term trajectory

- Debt: one more timer in main; one shared row rule that Needs you now depends on (less debt, not more).
- Reversibility: 5/5.
- Path to step two (both businesses at once): `whatWaits` and `needsYouRows` are the first half of a Needs you list marked by business.
- A new engineer finds it in one module, one shared file and one design doc.

## Section 11: Design and UX

```
  top bar: [ Harbor & Pine Bakery  (2) ▾ ]  ── click ──▶  menu
                                                   ● Harbor & Pine Bakery        Open
                                                     Northgate Realty       Closed 6 hours · 1 on Needs you · 2 follow ups
                                                     Don't Be Michael      Closed since 09:12
                                                     + Add a business
  Settings, General, Your businesses (i):
     Northgate Realty   Closed 6 hours · 1 on Needs you   [Open]  [Remind me again ▾ For a day / a week / a month / Not until I turn it back on]
     Don't Be Michael  Reminders off until 20 Dec        [Open]  [Turn back on]
```

| Feature | Loading | Empty | Error | Success | Partial |
|---|---|---|---|---|---|
| Button mark | last list kept | no mark | no mark (time only) | number or dot | unknown counts: dot |
| Row line | "Closed since" as today | "Closed since" | time only | full line | time plus known parts |
| Snooze | control disabled while saving | n/a | keeps the old value, says it didn't save | "Reminders off until …" | n/a |

- Accessibility: the button's label says it in words ("Business: Harbor & Pine Bakery. 1 item waits in Northgate Realty. Switch business"); the number is not the only signal (the row text says it too); color pairs use the app's tokens.
- Less verbose UI: one info tip on Your businesses explains the marks; no new screen.
- Recommendation: a /plan-design-review is optional; the UI is two small additions to existing rows.


## Outside voice (DeepSeek V4 Pro via codex exec -p deepseek-review, read only, 2026-12-13)

Completed, VERDICT: FINDINGS, 7 findings (2 High, 4 Medium, 1 Low). Plan sent truncated to its first 30 KB (Sections 4 to 11 readable in the repo). Each checked against the code:

| # | Finding | Checked | Disposition |
|---|---|---|---|
| OV1 | (High) the closed business's cards must go through the same parse and `ownerLedger` filter (taskLedger.ts:94, drops triage cards) as Needs you, and the card parser lives in the renderer (hiveTasks.ts:105) | confirmed | applied: the parser and `ownerLedger` filter move to src/shared and both sides use them (factual correction to D1's "same count") |
| OV2 | (High) Needs you's count (useNeedsYou.ts:170) also counts schedule requests, research keeps, job offers, mail approvals, GitHub and calendar holds, not only questions | confirmed | applied by D9: count everything Needs you counts |
| OV3 | (Medium) reports are not in Needs you's number (useNeedsYou.ts:171 counts them apart); the plan added them to the button's number | confirmed | applied: reports never go into the number or the row's waiting count |
| OV4 | (Medium) no main to renderer channel opens the business menu (BusinessMenu.tsx:30 local state); the switch logic lives inline in the `config:changeHome` handler | confirmed | applied: a `businessMenu:open` event from main, and the switch's main side extracted into one function both the handler and the notification call; tests for both fallbacks |
| OV5 | (Medium) `Foundations.read()` writes a `.broken-` copy into the folder on a bad file (foundations.ts:230); the guard file's office identity must be checked like `loadGuard` (hive.ts:4760) | confirmed | applied: the reader uses plain, non-writing JSON reads for every file of a closed business, and ignores a card-guard.json whose office id is not that business's |
| OV6 | (Medium) To do `nextAt` is a member's own next step, not something the owner does | confirmed fact | kept: D6 approved follow ups in the number; they are work that stalled because the business is closed, and opening it is the owner's action. Copy says "follow ups due", not "waiting on you" |
| OV7 | (Low) Section 9 overstated first launch notices for a business with no closedAt | confirmed | applied: Section 9 corrected |

### Answered: Q1 (D9, "Everything Needs you counts (recommended)")
Question: D9 — Q1: What should "on Needs you" count for a closed business?
Header: Count
A) Everything Needs you counts (recommended): questions plus emails waiting for your approval, schedule requests, job offers, research keeps, and GitHub and calendar holds, each read from that business's own files with one shared rule. Effort M, risk medium. ✅ The number is exactly what you'll see when you open it. ✅ Catches an email waiting for your approval, like Kelly's reschedule to Ash. ❌ Seven readers instead of one, each needing its own non-writing read and test.
B) Questions only: count only open questions on cards, labelled "questions", and leave the other kinds out. Effort S, risk low. ✅ One reader, smallest change. ✅ Honest label. ❌ A business with an email waiting for your approval and no question shows nothing waiting.

## Approval readiness

Approval readiness: PASS. Checked rows and their answers: IDLE-1 (D1), D2, X1 (D3, skipped), X2 (D4), X3 (D5, amended in the owner's words), X4 (D6, with its no agent limit), D7 (plan approval), R1 (D8), Q1 (D9), OV1/OV3/OV4/OV5/OV7 (factual corrections within D1 to D9), OV6 (declined; D6 stands). Small mechanics (snooze lengths, grouping, upkeep exclusion, file cache, resume check, stamping a missing closedAt) are decided under the owner's plan review rule (2026-10-27). No unanswered row.

## NOT in scope

- New mail count for a closed business (X1): skipped by the owner (D3), "Skip"; no TODO.
- A per business "how long" setting (X3 as offered): replaced by the owner's 4 hours for all plus a per business snooze (D5).
- Running both businesses at once (step two): stays deferred in TODOS.md:59 (2026-11-18, D3 there).

## What already exists

- `closedAt` and "Closed since" (officeSettings.ts:332, BusinessMenu.tsx:123): reused as the clock.
- `listBusinesses` and the business menu and Your businesses rows: reused, rows gain optional fields.
- The switch through closing time (E4, D10, D20): reused for Open it, its main side extracted.
- Needs you's count (useNeedsYou.ts:170) and row rules: moved to src/shared and shared, not copied.
- `waitingChecks`, `isNextAt` (cardGuards.ts), `armPlan` (missions.ts:218): reused for follow ups and catch ups.
- `ownerToast` (index.ts:2701): reused for the notice and the Notifications switch.

## Dream state delta

After this, a closed business is never silent: the owner sees, without opening it, what waits there and what will catch up. Still short of the ideal: the business does nothing while closed, and new mail stays unknown until it opens. Step two closes that gap and can reuse `needsYouCount` for a combined Needs you list marked by business.

## Error and rescue registry

See Section 2: nine codepaths, each rescued per file and per business with a fixed log line; no catch-all, no silent failure. Added by OV5: every closed business file read is non-writing, and a card-guard.json of another office is ignored.

## Failure modes registry

```
  CODEPATH                    | FAILURE MODE                 | RESCUED? | TEST? | USER SEES?             | LOGGED?
  ----------------------------|------------------------------|----------|-------|------------------------|--------
  tasks.json read             | missing / bad                | Y        | Y     | time only, dot         | Y
  other Needs you sources     | one unreadable               | Y        | Y     | time only, dot         | Y
  foundations / card guard    | bad, or another office's     | Y        | Y     | count as with no record| Y
  missions                    | bad rows                     | Y        | Y     | fewer catch ups        | N (skipped rows, as the scheduler)
  folder gone                 | unmounted disk               | Y        | Y     | Folder not found       | N (existing state)
  config write                | disk full                    | Y        | Y     | notice may repeat late | Y
  notification                | unsupported / switched off   | Y        | Y     | marks only             | N (setting)
  Open it                     | switch refused               | Y        | Y     | business menu opens    | Y
  tick                        | throw in one business        | Y        | Y     | that one: time only    | Y
```

No CRITICAL GAP (no row is unrescued, untested and silent).

## Diagrams

System architecture (Section 1), data flow with shadow paths (Section 4), the error map (Section 2), the user flow (Section 11). No new state machine beyond due, snoozed and reminded, held in `reminderPlan` (Section 5). Deployment is one release with no migration (Section 9); rollback is installing the previous release.

## Stale diagram audit

Files this plan touches with ASCII diagrams: docs/designs/separate-businesses.md (dream state, still accurate: step two stays the ideal). No diagram in the touched source files.

## Reality rows

```
REALITY: premise-table finding unverified=1 (a business closed before closedAt existed has no closedAt: inferred, handled by item 1's stamp) src/main/officeSettings.ts:332
REALITY: already-done pass no commit on origin/main since 2026-11-18 adds a closed business reminder (git log --grep at 7be8d9ea) src/main/officeSettings.ts:175
REALITY: surface-check pass listBusinesses, noteOfficeClosed, armPlan, waitingChecks, ownerToast, useNeedsYou's count exist as cited src/renderer/src/shell/useNeedsYou.ts:170
REALITY: binding-decisions pass no branch decisions; memory rules kept (Michael orchestrates, isolation, less verbose UI, no dashes, Windows ships) docs/designs/michael-only-notifications.md:1
REALITY: numbers pass three businesses [measured: src/main/officeSettings.ts:175 listBusinesses over config.json]; task files 955, 291 and 51 KB [measured: os.path.getsize of each hive/tasks.json, src/main/officeSettings.ts:187]; 4 hours from D5 docs/designs/idle-business-reminder.md:73
REALITY: deferred-asks pass no linked issue docs/designs/idle-business-reminder.md:5
REALITY: pr-count pass no ship policy; one change on the running branch TODOS.md:59
```

PLAN_REALITY: phase=ceo rows=7/7 missing=none unverified=1 verdict=complete

## Implementation Tasks

Synthesized from the CEO review and revised by the engineering review (D10 and EOV1 to EOV6). Each task derives from a finding above. Effort ratio assumed: features ~30x, tests ~50x.

- [ ] **T1 (P1, human: ~3h / CC: ~15min)** — renderer — Needs you keeps an owner items number (no engine setup card, stop, silent members, reports) and the times hidden items return; sends both to main on change; reads again when the window is shown
  - Surfaced by: D10; E3; EOV1; EOV2
  - Files: src/renderer/src/shell/useNeedsYou.ts, src/preload/index.ts, src/shared/foundations.ts (read only use)
  - Verify: the shown Needs you number unchanged on the existing tests; new cases for the owner items number and return times
- [ ] **T2 (P1, human: ~3h / CC: ~15min)** — shared — `dueTimes`, `whatWaits` and `reminderPlan` in src/shared/closedBusiness.ts
  - Surfaced by: items 1, 2, 5, 7; EOV3; EOV6
  - Files: new src/shared/closedBusiness.ts
  - Verify: test/closed-business-reminder.test.cjs unit cases (item 10)
- [ ] **T3 (P1, human: ~4h / CC: ~20min)** — main — Save `closed-waits.json` for the open business (reports, board and schedule changes, tick, close; 5 second limit; ignore reports after close; keep previous values when unreadable); the launch, 15 minute and resume tick over closed businesses; `closedAt` stamp, `lastRemindedAt`, snooze IPC; `listBusinesses` fields; an id form of `officeDataPath` for a closed business's app data
  - Surfaced by: D10; E2; E4; EOV4; EOV5; items 3, 4, 7
  - Files: src/main/officeSettings.ts, src/main/config.ts, new src/main/closedBusinessReminder.ts, src/main/index.ts, src/preload/index.ts
  - Verify: integration cases in item 10; the isolation scan
- [ ] **T4 (P1, human: ~2h / CC: ~10min)** — main — Extract the switch's main side from `config:changeHome`; notification click and macOS Open it; `businessMenu:open` fallback; grouped notice
  - Surfaced by: items 7, 8; OV4
  - Files: src/main/index.ts, src/preload/index.ts, src/renderer/src/shell/BusinessMenu.tsx
  - Verify: routing tests (switch, during closing, missing or setup → menu)
- [ ] **T5 (P1, human: ~3h / CC: ~15min)** — renderer — Button number or dot, row line, Your businesses snooze control and info tip, en.json copy
  - Surfaced by: items 4, 5, 6, 9; Section 11
  - Files: src/renderer/src/shell/BusinessMenu.tsx, src/renderer/src/shell/businessMenuRows.ts, src/renderer/src/components/YourBusinesses.tsx, src/renderer/src/i18n/en.json
  - Verify: static tests for marks and copy (no dashes); run the app with three businesses
- [ ] **T6 (P2, human: ~1h / CC: ~10min)** — build — Check macOS notification action buttons on a signed build (alert style in Info.plist through electron-builder extendInfo); drop the button if not possible
  - Surfaced by: item 11; spec review 5.2
  - Files: electron-builder config (to be confirmed)
  - Verify: a signed local build shows Open it on the notice
- [ ] **T7 (P2, human: ~30min / CC: ~5min)** — docs — docs/FEATURES.md entry and CHANGELOG line at ship
  - Surfaced by: versioning rule (FEATURES.md each land)
  - Files: docs/FEATURES.md
  - Verify: present at ship

The CEO list's T1 (moving the count rule into src/shared) is dropped by D10; nothing moves.

## Completion summary

```
  +====================================================================+
  |            MEGA PLAN REVIEW — COMPLETION SUMMARY                   |
  +====================================================================+
  | Mode selected        | SELECTIVE EXPANSION                         |
  | System Audit         | closedAt and the menu exist; a closed       |
  |                      | business's files are readable offline       |
  | Step 0               | B (days plus what waits); 3 of 4 extras     |
  | Section 1  (Arch)    | 0 issues found                              |
  | Section 2  (Errors)  | 9 error paths mapped, 0 GAPS                |
  | Section 3  (Security)| 4 threats, 0 High severity unmitigated      |
  | Section 4  (Data/UX) | 7 edge cases mapped, 0 unhandled (R1, resume)|
  | Section 5  (Quality) | 1 issue found (row rule move, test added)   |
  | Section 6  (Tests)   | Diagram produced, 0 gaps                    |
  | Section 7  (Perf)    | 1 issue found (file cache, decided)         |
  | Section 8  (Observ)  | 0 gaps found                                |
  | Section 9  (Deploy)  | 1 risk flagged (grouped notice at launch)   |
  | Section 10 (Future)  | Reversibility: 5/5, debt items: 1           |
  | Section 11 (Design)  | 0 issues                                    |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (3 items)                           |
  | What already exists  | written                                     |
  | Dream state delta    | written                                     |
  | Error/rescue registry| 9 rows, 0 CRITICAL GAPS                     |
  | Failure modes        | 9 total, 0 CRITICAL GAPS                    |
  | TODOS.md updates     | 0 items proposed                            |
  | Scope proposals      | 4 proposed, 3 accepted (EXP + SEL)          |
  | CEO plan             | written                                     |
  | Outside voice        | codex (DeepSeek V4 Pro), completed, 7 found |
  | Lake Score           | N/A (no coverage scored question)           |
  | Diagrams produced    | 4 (architecture, data flow, error, UX flow) |
  | Stale diagrams found | 0                                           |
  | Unresolved decisions | 0                                           |
  | Reality rows         | 7/7 rows, 1 unverified                      |
  +====================================================================+
```

### Unresolved Decisions

None.

## Eng review (2026-12-13)

Target: docs/designs/idle-business-reminder.md (named by the owner: "Run /plan-eng-review" right after the CEO review of this plan). Report file: this plan.

### Scope Challenge A: assessment

- **What already solves each part:** `closedAt` and the business menu (officeSettings.ts:175, 332); the switch through closing time; `waitingChecks`, `isNextAt`, `armPlan` for due times; `ownerToast` for the notice. The Needs you number is assembled in the window, not in main (useNeedsYou.ts:170), from eight feeds: cards (`hiveTasks`), schedule requests (`scheduleRequests:list`, index.ts:7297, which also folds and writes config), research keeps (`hive.researchKept`), job offers (computed in the window from the team and the packs, `offersSource`, useNeedsYou.ts:113-118), mail approvals (`mail-proposals.json`, filtered by `memberPresent`, index.ts:7312), GitHub and calendar holds (`github-held.json`, `calendar-held.json`, filtered the same way, index.ts:5506-5511).
- **Finding E1 (CRITICAL to the arrangement, confidence 9/10):** the accepted mechanism (read a closed business's files and recompute its Needs you count, D9 with OV1/OV2/OV5) needs about seven non-writing readers in main, each re-implementing its store's waiting rule, roster filter (`memberPresent` against that office's roster) and Google switch, plus job offers, which only exist in the window (useNeedsYou.ts:113: "The offers need the team and the packs, which this module does not import"). Quote: `ipcMain.handle('mailProposals:list', () => mailApprovals.waiting().filter((p) => memberPresent(p.agentId)));` (index.ts:7312). Every one is a second copy of a rule (red flag 6, two ways to do one task; red flag 8, hand-synced list) that drifts the day a new Needs you kind is added.
- **Minimum for the goal:** a closed business does not change while closed (nothing runs there), so its Needs you count at the moment it closed IS its count while closed. Only time moves follow ups and catch ups, and their due times are known at close.
- **Complexity:** original arrangement about 16 files [estimated] and 3 new modules (needsYouCount, closedBusiness, closedBusinessReminder); trips the gate (8+ files or 2+ new modules).
- **Search check:** no new architectural pattern (a main process timer, a config field and a native notification all exist in the app); search skipped for that reason.
- **TODOS:** step two (TODOS.md:59) is unchanged; nothing else blocks or overlaps.
- **Retrospective:** officeSettings.ts and BusinessMenu.tsx history (32219c2e, deb8e7c2) is business list fixes, no reverts; useNeedsYou.ts grew a kind at a time (46fa6b2a calendar holds, e10987e0 stops), which is the drift E1 predicts for a copied count.

### Scope Challenge B: structure (answered)

Feature cuts proposed: none. Structure question below (question_id plan-eng-review-structure).

### Answered: ENG-S1 (D10, "Smaller arrangement (recommended)")
Comparison grid:

```text
Commitment                               | Approval              | Original arrangement                  | Smaller arrangement
Reminder after 4 h, every 4 h, snooze    | D5, D8                | same                                  | same
Count = everything Needs you counts       | D9                    | recomputed from 7 file readers        | the window's own count, saved while open
Follow ups and catch ups due              | D1                    | recomputed from the business's files  | due times saved while open, counted against now
Never reads another business's files      | D6, isolation         | reads them (non-writing)              | never reads them
Business closed before this ships         | item 1                | counts at once                        | dot only until it is opened and closed once
After a crash (no clean close)            | —                     | exact                                 | the last saved counts (saved on every change)
Files / new modules                       | estimate              | ~16 / 3                               | ~12 / 1
Pending remedies not decided here         | —                     | none                                  | none
```

Question: D10 — ENG-S1: How should the reminder know what waits in a closed business? <gstack-qid:plan-eng-review-structure>
Project: Don't Be Michael. ELI10: the plan reads a closed business's files and recounts its Needs you, but that count is built from eight sources, one of which (job offers) only exists in the open window, so main would need about seven copies of rules that live elsewhere. A closed business changes nothing while closed, so the count it had when you closed it is still its count; only follow ups and catch ups move with time, and their due times are known at close. Stakes: a copied count drifts the day a new kind of Needs you item is added, and the reminder then shows the wrong number. Recommendation: Smaller arrangement, because it uses Needs you's own number (always right, red flags 6 and 8 gone), never opens another business's files, and is about 4 files and 2 modules smaller. Note: options differ in kind, not coverage: no completeness score.
Header: Structure
A) Smaller arrangement (recommended)
While a business is open, the window sends its Needs you number to main whenever it changes, and main saves it with the due times of its follow ups and catch ups on that business's entry; at close those are what the reminder shows. Human ~2 days / CC ~1.5 h, risk low. ✅ The number is Needs you's own, for every kind now and later. ✅ Nothing of a closed business is read. ❌ A business closed before this ships shows only the dot until you open and close it once.
B) Original arrangement
Read each closed business's files and recount with a shared rule moved out of the window, with non-writing readers for each kind. Human ~3 days / CC ~2 h, risk medium. ✅ Counts at once, even for businesses closed before the update. ✅ Exact after a crash. ❌ Seven readers copying rules that live elsewhere; job offers need the team and packs moved out of the window; drifts when Needs you gains a kind.

State: approved
Actual answer: D10 2026-12-13, "Smaller arrangement (recommended)"
Accepted scope: the window sends its Needs you number while a business is open; main saves it with follow up and catch up due times for that business; the reminder uses those saved values for a closed business and never reads a closed business's files. Businesses closed before this ships show the dot until opened and closed once.
Scope record: feature answers: none proposed; structure: A (D10); accepted scope: as above; pending remedies: none.
Scope Challenge result: scope accepted as-is (a smaller arrangement that keeps the scope, not a reduction).
History: replaces the CEO plan's file reading mechanism (accepted scope items 2 and 3, OV1, OV2's reader, OV5), keeping D9's count and every other approved behavior.

### Scope Challenge C: findings

1. [CRITICAL] (confidence: 9/10) src/main/index.ts:7312 — E1, the file reading mechanism copies seven Needs you rules. Disposition: accepted, D10 (smaller arrangement).

Reality rows (eng):

```
REALITY: premise-table finding unverified=1 (job offers exist only in the window: verified at src/renderer/src/shell/useNeedsYou.ts:113; a closed business changes nothing while closed: verified, no agent or timer runs for it, src/main/officeSettings.ts:163; a crash leaves the last saved values: unverified until built) src/renderer/src/shell/useNeedsYou.ts:113
REALITY: already-done pass no commit on origin/main since 2026-11-18 adds the reminder or a saved Needs you number (git log at 7be8d9ea) src/renderer/src/shell/useNeedsYou.ts:170
REALITY: surface-check pass officeDataPath (src/main/config.ts:597) resolves only the open office; a closed office's path needs the id form, added in T3; noteOfficeClosed, waitingChecks, nextRunAt, ownerToast exist src/main/config.ts:597
REALITY: binding-decisions pass D1 to D10 in the ledger; owner rules kept (no agents, isolation, Windows ships, no dashes) docs/designs/idle-business-reminder.md:66
REALITY: numbers pass about 12 files and 1 new module [estimated: the arrangement comparison above]; 5 second save limit and 15 minute tick are decided values docs/designs/idle-business-reminder.md:167
REALITY: deferred-asks pass no linked issue docs/designs/idle-business-reminder.md:5
REALITY: pr-count pass one change on the running branch, no ship policy TODOS.md:59
```

PLAN_REALITY (eng): see the check line recorded at the report.

### Section 1: Architecture

```
  window (open business)                          main                                     app data per business
  useNeedsYou.publish()                           needsYou:report  ──(at most every 5 s)──▶ offices/<open id>/closed-waits.json
    ownerItems (no running office items,          noteOfficeClosed (switch, quit) ─────────▶   { needsYou, followUpDue[], catchUpDue[], savedAt }
    no reports) ── needsYou:report ─────────▶      dueTimes(live board, clocks, missions)
                                                   closed flag: later reports ignored
  BusinessMenu / YourBusinesses ◀─ config:changed ─ reminder tick (launch, 15 min, resume, changes)
    number or dot, row line, snooze                  for each closed business: read its closed-waits.json
                                                     whatWaits(saved, now) → reminderPlan(rows, now)
                                                     ownerToast-class notice → click / Open it → switch (closing time)
                                                     writes offices[id].lastRemindedAt / remindSnoozedUntil (config)
  never: a closed business's own folder, the hive of another business, any agent or prompt
```

Two shapes compared (design twice): A, recount from the closed business's files (seven readers, shallow and leaky: the Needs you rule in two places); B, save the window's own number while open (one owner of the rule: useNeedsYou; main only stores and compares times). B picked by D10: it hides the whole Needs you policy behind one number.

Red flags screened: shallow module no (two pure functions plus one reader); information leakage no (the count rule stays in useNeedsYou); temporal decomposition no; pass-through no; split ownership: `closed-waits.json` has one writer (main) and `offices[id]` reminder fields one writer (main); two ways to do one task no; importable internals no; hand-synced list no.

Findings:
1. [INFORMATIONAL] (confidence: 8/10) src/renderer/src/shell/BusinessMenu.tsx:43 — E2: saving the number in config.json would fire `config:changed` on every Needs you change, and the menu and other screens reload on it (`useEffect(() => window.cth.onConfigChanged(() => load()), [load]);`). Disposition: accepted under the owner's small choices rule (2026-10-27): saved in the business's own app data file (item 3).
2. [INFORMATIONAL] (confidence: 7/10) src/main/officeSettings.ts:332 — E4: during a switch, a report from the old window could arrive after the new office is set and be saved on the new business. Disposition: accepted under the same rule: reports are ignored once the office is noted closed in that process (item 3).

Production failure per path: a crash before a clean close keeps the last saved values (at most 5 seconds old); a failed write leaves the previous values and logs a fixed line; an unreadable `closed-waits.json` gives unknown counts (dot). Distribution: no new artifact.

### Section 2: Code quality

1. [INFORMATIONAL] (confidence: 9/10) src/renderer/src/shell/useNeedsYou.ts:175 — E3: the number the window shows includes running office items (`if (setupCardShown(merged)) feed = { ...feed, count: feed.count + 1 };`, the stop and silent members); saved for a closed business they would say "1 on Needs you" for a state that ends when it reopens. Disposition: accepted under D9's exclusion of running office items: `publish()` computes the owner items number first and sends that (item 2).
2. Shared code: none needed now; the count rule stays in one place (useNeedsYou). The CEO plan's `needsYouCount` extraction is dropped by D10, so no moved code.
3. Error handling: Section 2 of the CEO review stands for the parts that remain (write failure, unreadable saved file, notification unsupported, switch refused); the per file readers of a closed business are gone.
4. ASCII diagrams in touched files: none.

### Section 3: Tests

Framework: node's built in test runner over `test/*.test.cjs` (tools/run-tests.cjs), static source checks and plain node where it can, Electron's node for store tests.

```
CODE PATHS                                              USER FLOWS
[+] src/shared/closedBusiness.ts (new)                  [+] Owner works in A while B is closed
  ├── whatWaits(saved, now)                               ├── [GAP] B passes 4 h: number or dot appears, one notice
  │   ├── [GAP] no saved values → unknown                 ├── [GAP] 4 h later: notice again (D8)
  │   ├── [GAP] follow ups / catch ups at and before now  ├── [GAP] click notice → closing time → B opens
  │   └── [GAP] upkeep jobs never counted                 └── [GAP] snooze B a week → silent, row says until when
  ├── dueTimes(tasks, clocks, missions, now)            [+] Edge flows
  │   ├── [GAP] To do nextAt, invalid nextAt ignored        ├── [GAP] two businesses due in one check → one notice
  │   └── [GAP] Waiting with and without nextAt             ├── [GAP] B's folder gone after the notice → menu opens
  └── reminderPlan(rows, now)                               ├── [GAP] app quit overnight → grouped notice at launch
      ├── [GAP] exactly 4 h; clock set back                 └── [GAP] business closed before this shipped → dot only
      ├── [GAP] snoozed, snooze end, 'off'
      └── [GAP] repeat at 4 h using lastRemindedAt
[+] src/renderer/src/shell/useNeedsYou.ts
  └── [GAP] owner items number leaves out setup, stop, silent, reports
[+] src/main (reminder, officeSettings)
  ├── [GAP] report after close ignored (E4)
  ├── [GAP] saves go to closed-waits.json, never config.json (E2)
  ├── [GAP] Open it: switch / during closing / missing or setup → businessMenu:open
  └── [GAP] isolation scan: no read of a closed business folder, no hive send, no prompt
COVERAGE: 0/21 paths tested today (all new)  |  GAPS: 21, all planned in item 10
```

Value cards (one per critical path and edge case are in the Test Plan artifact):
- Value: protects=a closed business with an open ask shows a number after 4 h; fails_when=the saved number or the 4 h rule is wrong; why_new=no reminder exists; seam=none; no_claim=a real relaunch and macOS notice (unit with fixed now)
- Value: protects=a late report never lands on the next business; fails_when=the closed flag is removed; why_new=new path; seam=none; no_claim=a real switch relaunch

Regression rule: the only existing behavior at risk is the Needs you number in the window (E3 changes how `publish()` adds its parts). Contract: the number shown on Needs you is unchanged for every input; only the separately sent owner items number is new. Covered by the existing Needs you tests plus one case in item 10 (carried from D9, no new question).

### Section 4: Performance

No issues found. The saved file is a few hundred bytes per business; the tick reads one such file per closed business; writes are limited to one every 5 seconds while a business is open; no network, no agent, no database.

### Outside voice (eng, DeepSeek V4 Pro via codex exec -p deepseek-review, read only, 2026-12-13)

Running the outside voice automatically (standard step). Prompt: the accepted scope and this engineering review (25.7 KB). VERDICT: FINDINGS. Its recommendation was to rework D10 so main computes the count at close; each finding below has a fix inside D10, so D10 stands (the owner chose it with the trade offs in view) and the fixes are mechanics taken under the owner's small choices rule (2026-10-27).

| ID | Severity | Finding (verified) | Disposition |
|----|----------|--------------------|-------------|
| EOV1 | Critical | The count is time dependent: a foundation Not now (`isSnoozed`, src/shared/foundations.ts:706) or a list's shelf life (`isSettled`, :415) can end while closed | Accepted: the window also sends `needsYouReturns` times (item 2) |
| EOV2 | High | Needs you skips task reads while the window is hidden (src/renderer/src/shell/useNeedsYou.ts:233) and has no `visibilitychange` read | Accepted: read again when shown (item 3) |
| EOV3 | High | `nextRunAt` returns only future slots; a schedule already missed at close fires at once on reopen (`armPlan`, src/shared/missions.ts:212-239) and would be left out | Accepted: missed at close counts from the save time (item 2) |
| EOV4 | High | Due times saved only on count changes or close; a crash can leave them hours old, so "at most 5 seconds" was wrong | Accepted: also saved on board and schedule changes and on every tick (item 3) |
| EOV5 | Medium | `hive.tasks()` turns an unreadable tasks.json into no tasks (src/main/hive.ts:4359), saving known zero | Accepted: unreadable keeps the previous values (item 2) |
| EOV6 | Medium | `dueTimes` input filter unstated; triage cards would count | Accepted: card parser and `ownerLedger` first (item 2) |
| EOV7 | Medium | On macOS a quit with no terminals skips the close note (src/main/index.ts:8086-8095) | Not taken: the business open at quit is the one that opens at the next launch, so it is never a closed business; reminders cover only the others, and a switch always runs `noteOfficeClosed` (src/main/index.ts:4722) |

Cross-model: both reviews agree the count rule must stay in one place; the outside voice found the time dependent parts this review missed (EOV1, EOV3, EOV4).

### Eng required outputs

**NOT in scope (eng):** recounting a closed business from its files (replaced by D10); counts for businesses closed before this ships (dot only until opened and closed once, D10); a reminder while the app is quit (nothing runs).

**What already exists (eng):** reused as is: `noteOfficeClosed`, `listBusinesses`, `waitingChecks`, `isNextAt`, `armPlan`, `nextRunAt`, `ownerLedger`, `ownerToast`, the switch's closing time, `officeDataPath`. Rebuilt: none. No shared code extraction (the count rule stays in useNeedsYou).

**Failure modes (eng paths):**

| Path | Failure | Covered by | User sees |
|------|---------|-----------|-----------|
| Save on report | write fails (disk full) | previous values kept, fixed log line; test | the last good counts |
| Save at close | board unreadable | previous values kept (EOV5); test | the last good counts |
| Late report after close | lands on the next business | ignored (E4); test | nothing wrong |
| Hidden window at switch | stale number | read on show (EOV2); test | fresh count |
| Read closed-waits.json | unreadable | unknown counts; test | dot and time only |
| Crash while open | no close save | saved within 5 s and each tick (EOV4) | counts at most one tick old for due times |

Critical gaps: 0.

**Worktree parallelization:**

| Step | Modules touched | Depends on |
|------|----------------|------------|
| T2 pure rules | src/shared | — |
| T1 window number | src/renderer/src/shell, src/preload | — |
| T3 save and tick | src/main, src/preload | T2 |
| T4 switch and notice | src/main, src/preload, src/renderer/src/shell | T3 |
| T5 marks and copy | src/renderer | T3 |

Lane A: T2 → T3 → T4 (shared src/main). Lane B: T1 (independent until T3 wires its IPC). Lane C: T5 after T3. Conflict flags: src/preload and BusinessMenu.tsx touched by several steps; sequence them. In practice one running branch, built in order T2, T1, T3, T4, T5.

**TODOS.md:** no new items proposed (nothing deferred that needs one).

**Approval readiness (eng):** PASS. Checked: D10 (owner answer, "Smaller arrangement (recommended)"); E2, E3, E4, EOV1 to EOV6 (small mechanics decided under the owner's 2026-10-27 rule, each keeping an approved behavior: D9 count, D1 follow ups and catch ups, D8 repeat); EOV7 not taken. Regression contract: the shown Needs you number unchanged (carried from D9).

### Eng completion summary

- Step 0: Scope Challenge — scope accepted as-is (smaller arrangement, D10)
- Reality rows: 7/7 applicable rows emitted (PLAN_REALITY: phase=eng rows=7/7 missing=none unverified=1 verdict=complete), 1 unverified premise
- Architecture Review: 2 issues found (E2, E4)
- Code Quality Review: 1 issue found (E3)
- Test Review: diagram produced, 21 gaps identified (all planned in item 10)
- Performance Review: 0 issues found
- NOT in scope: written
- What already exists: written
- TODOS.md updates: 0 items proposed to user
- Failure modes: 0 critical gaps flagged
- Unresolved decisions: 0 in this review
- Outside voice: codex (DeepSeek V4 Pro), completed, 7 findings (6 accepted, 1 not taken)
- Parallelization: 3 lanes, 2 parallel / 1 sequential
- Lake Score: N/A (0 answers scored for Completeness)

### Build notes (2026-12-13)

Built on the running branch after the engineering review. Differences from the plan, each a mechanic that keeps an approved behavior:

- **No closed time is stamped (item 1).** `neverOpenedBusiness` (src/main/officeSettings.ts:314) reads a missing `closedAt` as "finished setup, never opened"; stamping one would make that business show "we can't find your office" at its first open. A closed business with no `closedAt` is never due instead. Every business that has been opened and closed has one.
- **Owner items** leave out the app and team update cards and the case study card as well as engine setup, a stop and silent members (they are about the app or a running office, D9).
- **macOS Open it** is offered on the notice (Electron `actions`); macOS shows it only when the owner sets the app's notifications to alerts. The Info.plist alert style was not changed, since it would turn every app notice into an alert. T6 (check on a signed build) stays open.
- **The window reports** on every Needs you change and board change (cards' status and next step times), and main saves at most every 5 s; a settings save (schedules included) starts a check 2 s later, which also saves the open business.
- The reminder module takes the settings, its files, the board and the switch as functions from index.ts and imports neither electron nor the hive, so its tests run in plain node and the isolation scan covers it.
- **The windows hear of a changed row** through a `businesses:changed` event, not `config:changed`, and the check over closed businesses lists them without looking at their folders (`listBusinesses({ folders: false })`).

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | 4 proposals, 3 accepted, 0 deferred |
| Outside Review | codex exec -p deepseek-review (DeepSeek V4 Pro), CEO and Eng plan reviews | Independent 2nd opinion | 2 | completed | CEO: 7 findings; Eng: 7 findings (6 accepted, 1 not taken) |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 1 | ISSUES OPEN (all mapped to tasks) | 24 issues, 0 critical gaps |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | — | — |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | — | — |

**OUTSIDE COVERAGE:** codex (DeepSeek V4 Pro), plan-review phase: CEO pass completed (7 findings), Eng pass completed (7 findings).
**CROSS-MODEL:** both agree the Needs you rule must have one owner; the outside voice added the time dependent cases (EOV1, EOV3, EOV4).
**VERDICT:** CEO CLEARED; Eng review done with every finding mapped to T1 to T7 (status issues_open means mapped work, not open questions).

NO UNRESOLVED DECISIONS
