# Support Claude Opus 5.6, and tell owners when a new model comes

Status: CEO and engineering reviewed, and built (2026-12-21) on `mit/new-model-card`. Not released. Still open: T8, the live try in the owner's office, and a real Enterprise block.
Owner's ask (2026-12-21): "opus 5.6 is not yet supported".

## The problem

Anthropic released Opus 5.6 and it is now Claude Code's own default Opus on most plans. The app's
model lists stop at Opus 5.5, so an owner cannot pick it, and setup still says "We recommend Opus
5.5, the newest model."

## Facts

| Claim | Evidence | Verdict |
|---|---|---|
| Neither model list has Opus 5.6 or Sonnet 5.6 | `src/shared/modelCatalog.json:5`, `docs/model-catalog.json` | verified |
| Opus 5.6 runs on this account through Claude Code 2.1.354, 1M window | [measured: one word test, 2026-12-21] | verified |
| Anthropic asks for Claude Code 2.1.354 or later | code.claude.com/docs/en/model-config; changelog 2.1.354 | verified |
| An older Claude Code still runs Opus 5.6, but 2.1.270 and 2.1.300 treat it as a 200k window; 2.1.353 uses 1M | [measured: one word test on each, print mode, 2026-12-21] | verified for a short reply; a full member session was not tried |
| Claude Code 2.1.270 refuses Opus 5.5 outright ("version 2.1.280 or newer is required") | [measured: same test] | verified |
| Same list price as Opus 5.5; the app already prices it right | `src/main/pricing.ts` `opusPrice`, version 5.5 and up | verified |
| Sonnet 5.6 costs the same as Sonnet 5.5 and the app already prices it right | [measured: `knownPrice` in `src/main/pricing.ts`, 2026-12-21] | verified |
| Released copies accept the list with the new fields | [measured: the 0.3.5, 0.5.0 and 0.6.9 parsers each read all 14 Claude rows, 2026-12-21] | verified |
| Same starting effort (medium) as Opus 5.5 | model-config docs | verified |
| Installed copies read the online list from main within 6 hours, with no release | `src/main/modelCatalog.ts` CATALOG_URL, TTL_MS | verified |
| Each member keeps its own saved model; a new default never moves one | roster records; `src/main/config.ts` `modelForRole` | verified |
| On Enterprise plans an admin must allow 5.6 first; it needs 30 day data retention | changelog 2.1.354 | verified |
| A model the account can't use is refused with an error on every message ("It may not exist or you may not have access to it"), not swapped | [measured: made up model id on 2.1.354, print mode, 2026-12-21] | verified for an unknown id; a real Enterprise block was not reproduced (an `availableModels` setting passed on the command line had no effect) |

## Proposed plan

### Part A: the new models
1. Opus 5.6 and Sonnet 5.6 go first in their groups of both lists, tiers `top` and `middle`, labels
   "Opus 5.6 · 1M" and "Sonnet 5.6". The 5.5 models stay in the lists (D2).
   Both rows carry `minAppVersion` 0.7.0, so a copy without the new version check never offers them;
   its owner sees them after updating.
2. The version check learns both: each needs 2.1.354. `modelForCli` follows the chain (Opus 5.6,
   5.5, 5; Sonnet 5.6, 5.5, 5); today it swaps once, which could land on a refused Opus 5.5.
3. A new office starts on Opus 5.6: the recommended model, the saved default, and setup's sentence.

### Part B: the new model card (D1, the owner's own design)
4. When the list gains a newer model for one a member runs on, Michael's card appears on Needs you.
   It lists each member with a tick, today's model and the newer one. The owner ticks who moves,
   then Upgrade, or Not now. Built like the team upgrade card (`CliUpdateNotice.tsx`): made by the
   app, counted in Needs you, nothing in `tasks.json`, so no agent can write or answer it.
5. The list itself says what a model is newer than: a new optional field, `replaces`, with the model
   ids it follows. Editing the online list is then enough for the card to appear for any future
   model, with no release. Same line only (Opus to Opus, Sonnet to Sonnet), never a higher list
   price; a test holds the list to both. Copies without this feature ignore the field. This change
   fills it for every Claude line with every older id, not only the one before, so a member on Opus 4.8
   or Haiku 4.5 is offered the newest too.
6. The list can also carry the oldest Claude Code a model needs (`minCli`), so a model added after a
   release is checked too. The card waits while this Mac's Claude Code is older than that.
7. The card has a row for new hires (the default agent model), ticked like the rest. Without it the
   next hire would start on the old model.
8. One shared step changes a member's model everywhere it is saved: the model AND the start command
   (only the model part of it, other options stay), and Michael's own setting (`godModel`) for Michael.
   The new hires row sets `defaultModel`. The command is read with the app's own `tokenizeCommand`:
   `--model x` and `--model=x` are replaced, a repeated one is removed, a missing one is added, and
   everything else is written back quoted as it was. It
   changes a member only if that member is still on the model the card showed. All three Pulse paths move to it.
9. Not now, or leaving a member unticked, hides that offer until a still newer model comes. Kept
   per office.
10. Upgrade first tests each new model once: the app's own background Claude session
   (`hiddenClaude.ts`) with the sign in every member of the office shares, one word. It passes only when that one word
   comes back from that model, read from the session's transcript. If the account can't use the
   model, nobody is changed and the card says so; if the test could not run, the card says it could
   not check and Upgrade can be pressed again.
11. Then each ticked member restarts as soon as it is free and keeps its conversation (D4), one
   member at a time, never several at once. Free means idle on two checks in a row; waiting at a prompt is
   not free (`useHive.ts:843`), which the older queue does not check. The waiting list is its own (`store.modelMoves`), not a
   reason in `store.pendingRestart`: that queue interrupts after 10 minutes and merges reasons, so a
   connector change would have made a waiting model move interrupt at once. The two never restart the
   same member together, and any restart of a waiting member completes its move, since the new start
   command is already saved. A member that is not running just starts on the new model next time.
12. If a restart fails the app keeps trying, as today, and the card comes back with that member and
   "Could not restart. Still trying." Today a failed restart shows only on the Access tab.

Found while tracing (from the code, not yet reproduced in the app): Pulse's "Try Sonnet" Apply saves
only `model` (`PulseView.tsx:358` and Undo at `:372`, and the same Apply on the all clear card,
`AllClearTipCard.tsx:161`), but a member starts from its saved `command`
(`useRestoreTeam.ts:103`, `useHive.ts:517`), which still names the old model. So the change says
"Applied" and never takes effect. Item 8 fixes it.

Tests, `docs/FEATURES.md`, `docs/ARCHITECTURE.md` and `branding/DESIGN.md` 7.8 go with each part.

## Behavior changes

| Who | Before | After | Owner sees |
|---|---|---|---|
| New office | Michael and the team start on Opus 5.5 | They start on Opus 5.6 | Setup names Opus 5.6 |
| Existing office | Nothing says a newer model exists | A card lists who could move; nobody moves without the owner's click | The card on Needs you |
| Pulse's model advice | Names Opus 5.5 and Sonnet 5.5; Apply has no effect | Names the 5.6 models; Apply takes effect | The newer names |
| Claude Code older than 2.1.354 | n/a | A member set to 5.6 starts on 5.5 or 5 | Nothing on screen, as today; it is logged |

## Decisions

| ID | Question | Status | Answer |
|---|---|---|---|
| Mode | Review mode | approved | Hold scope (owner, 2026-12-21) |
| D1 | How do existing offices move? | approved | Owner's words: "a card can be suggested when new models come giving a card showing each agent with current model and telling they can be upgraded. business owner can decide that time" |
| D2 | Sonnet 5.6 too? | approved | Add it (owner, 2026-12-21) |
| D3 | Release | approved | First answer: into 0.7.0. Reopened when the card made it larger; answer: "Hold 0.7.0 for the card" (owner, 2026-12-21) |
| D4 | When does a ticked member move? | approved | "As soon as each is free" (owner, 2026-12-21) |

Approval readiness: PASS (Mode, D1, D2, D3, D4; answers above). Small mechanics decided under the
owner's rule of 2026-10-27: ticks start on, `replaces` and `minCli` in the list, per office Not now,
the separate waiting list, the card coming back on a failed restart.

## Step 0

**Premise.** The gap is real and it repeats: Opus 4.8 stayed the default until 2026-09-23 because
nobody bumped it (`agentProvider.ts:158`), Haiku 5.5 needed issue 774, and now 5.6. Adding one more
model by hand fixes today. The card and the `replaces` field fix the next one: edit the online list
and every office on 0.7.0 or later is asked (the built-in list
gets the same edit for the next release). Doing nothing leaves offices on 5.5, which still works
and costs the same, so this is worth doing well, not in a hurry.

**What already exists, all reused:** the online list and its 6 hour refresh; the version check at
the one door all Claude members start through (`index.ts:4527`); the team upgrade card and its place
in the Needs you count (`CliUpdateNotice.tsx`, `useNeedsYou.ts:188`); restart when free with the
same conversation (`respawnResumed`, `useHive.ts:507`).

```
  TODAY                          THIS PLAN                        12 MONTHS
  a model needs a code     --->  one edit to the online    --->   the same card also shows how the
  change and a release;          list; every office is            newer model did on this office's
  nobody is told                 asked on Needs you               own work
```

## Review

### 1 Architecture
```
  docs/model-catalog.json (main) ─6h─► cached list ─┐
  built-in list ────────────────────────────────────┴► newModelOffers(list, members, new hire
                                                        default, Claude Code version, Not now)
                                                          │ none → no card
                                                          ▼
                                       Needs you: NewModelCard (count +1)
                                         Not now ─► saved per office
                                         Upgrade ─► setMemberModel (model + command; Michael: godModel)
                                                     └► modelMoves ─ free, one at a time ─► respawnResumed
                                                                               └ failed ─► card back
                                         (Upgrade tests the model once before any change)
  every Claude start ─► modelForCli chain ─► 5.6 | 5.5 | 5
```
- Finding A1: Michael's model and the new hire default are shared by every business on this Mac
  (`officeKeys.ts` INSTALL_KEYS). Moving them here moves them for the others at their next open. The
  card says so on those two rows when there is more than one business.
- Finding A2: `modelForCli` swaps once. Chain needed (item 2).
- Rollback: revert the release, or empty `replaces` in the online list, which removes the card from
  every office within 6 hours.

### 2 Errors and rescue
| What can go wrong | Handling | Owner sees |
|---|---|---|
| Online list unreachable or malformed | Cached copy, else the built-in list (today) | The card from what is known |
| `replaces` or `minCli` malformed | That field is dropped, the row stays | The model in the lists, no card for it |
| Claude Code too old | No card for that model; a start uses the chain | Nothing until it updates |
| Claude Code version unreadable | No card; a start keeps the chosen model, as today on purpose (`modelCliFloor.ts`) | Nothing |
| Member's model changed while the card was open | That member is left alone | The card redraws |
| Restart fails | Keeps trying; card back for that member | The card (item 12) |
| App closes before a busy member moved | The saved command already names the new model | It starts on it next time |
| Account may not use the model | The test before Upgrade (item 10); nobody is changed | "Your Claude account can't use Opus 5.6 yet. Nobody was changed." |
| The test can't run (offline, signed out) | Nobody is changed | "Could not check Opus 5.6. Try again." |

### 3 Security
The list is this repo's own file, but its text reaches a command line. Offers accept only ids that
are rows in the same list and look like a model id (letters, digits, dot, dash, underscore, square
brackets), so a bad edit cannot add an option to a start command. No agent can raise, answer or
press the card. No new data leaves the Mac.

### 4 Data flow and interaction edges
Double click: Upgrade is off once pressed. Two offers at once (Opus and Sonnet): one card, each
member with its own target. No ticks: Upgrade is off. New member hired while the card is open: added.
Archived members: left out. Asleep members: listed, saved, not woken. Codex and Gemini: supported by
the same field, no entries in this change. A member with no named model ("CLI default"): left out.
Order: a member that goes busy between the check and the restart is the existing queue's 5 second
check, unchanged.

### 5 Code quality
Pure `newModelOffers` and `setMemberModel` helpers, tested without the app. Pulse uses the same
helper, removing its second, broken path. No new store.

### 6 Tests
| Test | Fails when |
|---|---|
| Both lists hold Opus 5.6 and Sonnet 5.6 first in their tier, and match | a list is missed |
| Chain: 5.6 on 2.1.353 gives 5.5, on 2.1.270 gives Opus 5; unknown version keeps 5.6 | a start lands on a refused model |
| New office starts on Opus 5.6; an office saved on 5.5 stays on 5.5 | someone is moved without a click |
| Every `replaces` stays in its line and never raises the list price | the card offers a dearer model |
| Every older id in a line reaches the newest model | an office two models behind is never asked |
| The 5.6 rows are not offered below app version 0.7.0 | a copy without the check shows them |
| Refused model, wrong model, error text instead of the word, no answer: nobody is changed | a member is moved to a model that can't answer |
| Offers: right members, new hires, none after Not now, again for a still newer model | the card nags or stays silent |
| Command forms: `--model x`, `--model=x`, quoted, repeated, missing | a start command is broken |
| Upgrade changes model AND command, keeps other options, skips a changed member | "Applied" with no effect |
| Pulse Apply and Undo change the start command | the bug found here returns |
| A model move never fires on a busy member, even after 10 minutes or when a connector restart joins; other reasons still do | work is cut off |
| Model moves go one at a time; two queues never restart one member together | every member starts at once |
| Any restart of a waiting member clears its move | it restarts twice |
| Failed restart brings the card back | a member is silently down |
| Prices of 5.6 equal 5.5's | cost pages drift |
| Bad ids in `replaces` never reach a command | an option is injected |

By hand before the release, in the owner's office: the card, one member moved and its conversation
kept, Not now, light and dark. Not covered: a real Enterprise or zero data retention account.

### 7 Performance
No issues. One pass over a short list when the list, the team or the version changes.

### 8 Observability
Each move is one line in the office log (who, from, to, moved or failed). Start swaps are already
logged.

### 9 Release (D3)
1. Branch from main, build A and B, pull request, checks. 2. Merge the same branch into the running
branch so the owner can try the card in the dev office. 3. Merge the pull request: the online list
goes live; older copies ignore the 5.6 rows (item 1). 4. Refresh the 0.7.0 notes, tag, release. The seven other finished changes stay for 0.7.1.
Risk: 0.7.0 is already on main unreleased, so nothing else should merge before the tag.

### 10 Long term
Reversibility 5/5. Debt removed: Pulse's broken path. Adding a model becomes one edit; the how-to
text in `docs/model-catalog.json` explains `replaces` and `minCli`.

### 11 Design
```
  Michael
  A newer model is here
  [x] Michael     Opus 5.5 > Opus 5.6
  [x] Pam         Opus 5.5 > Opus 5.6
  [x] New hires   Opus 5.5 > Opus 5.6
  Each one switches when free and keeps their conversation.
                       [ Not now ] [ Upgrade ]
```
Same frame, avatar and buttons as the team upgrade card; no engine or version words. More than eight
members: the list scrolls inside the card. Each row is a labelled checkbox for the keyboard and
screen readers.

## NOT in scope
- Moving anyone without a click (owner rule, 2026-10-10).
- Comparing results before and after a move: an addition, and this is Hold scope.
- The quiet start swap on an older Claude Code stays a log line, as today.
- Checking Claude Code's version in setup before naming Opus 5.6: setup installs the newest Claude
  Code, and an older one falls back at start, as with Opus 5.5 today.

## Outside review (DeepSeek V4 Pro, plan text only)

| Finding | Outcome |
|---|---|
| Critical: the online list goes live before copies have the version check | Applied: `minAppVersion` 0.7.0 (item 1). Today's harm is a 200k window, not a stop, but Anthropic already refuses Opus 5.5 on old versions |
| High: an unreadable version keeps 5.6 | Kept: deliberate today, and old versions did run 5.6. The table now says it plainly |
| High: a refused model looks like a successful move | Applied; the engineering review replaced the watch with a test before Upgrade (item 10) |
| Medium: `replaces` may miss older models | Applied: every older id, with a test |
| Medium: setup can name 5.6 on an old Claude Code | Kept, see NOT in scope |
| Low: no evidence for Sonnet's version; two lists, not one edit | First part wrong (changelog and docs both say 2.1.354); wording fixed |

## Reality rows

REALITY: premise-table pass facts carry their source; unverified=0, member session still to try docs/designs/opus-5-6.md:14
REALITY: already-done pass no Opus 5.6 on main src/shared/modelCatalog.json:5
REALITY: surface-check pass --model and claude-opus-5-6 run on 2.1.354 src/main/index.ts:4530
REALITY: binding-decisions pass keeps the rule that no model changes without the owner src/main/config.ts:442
REALITY: numbers pass versions and windows measured 2026-12-21 docs/designs/opus-5-6.md:18
REALITY: deferred-asks pass no linked issue docs/designs/opus-5-6.md:4
REALITY: pr-count pass one pull request docs/designs/opus-5-6.md:29

## CEO review summary

Hold scope; 8 own findings and 6 outside, 2 outside findings kept as they are, the rest applied;
0 critical gaps, 0 unresolved, 0 TODOs. Its task list is replaced by the one below.

## Engineering review (2026-12-21)

Target: this plan. Scope accepted as is. About 21 files, 2 new (the offers helper and the card).
Arrangement decided under the owner's standing rule (no code arrangement questions): the original one.

### Findings

1. [CRITICAL] (9/10) `store.ts:1385` "at: prev.at, reason: prev.reason === 'connectors' ? ..." One
   slot per member merges reasons, so a model move could take on the 10 minute limit, or be dropped
   with an email change. Applied: item 11, a separate waiting list.
2. [CRITICAL] (9/10) A blocked model answers every message with an error; the plan assumed a quiet
   swap and watched for it, then changed the saved model by itself. Applied: item 10, one test first.
   Simpler, and nothing changes a model without the owner's click.
3. [CRITICAL] (9/10) `AllClearTipCard.tsx:161` "updateAgent(r.agentId, { model: r.to })" is a third
   path with the Pulse bug. Applied: item 8.
4. [CRITICAL] (8/10) `useHive.ts:1347` loops over every waiting member in one pass, so Upgrade would
   start the whole office at once. Applied: item 11, one at a time.
5. [INFORMATIONAL] (9/10) `hiddenClaude.ts:474` reads the last assistant text, and Claude Code writes
   refusals as assistant text. Applied: the test needs the exact word and the model's name.
6. [INFORMATIONAL] (9/10) `index.ts:1151` `pulseLadder` ignores `minAppVersion`. Applied: it filters
   like the pickers, so advice never names a model this copy may not offer.
7. [INFORMATIONAL] (8/10) A member on 5.5 matches both 5.6 and a later 5.7. Applied: offer the newest
   one this app and this Claude Code can run, skipping any that another candidate replaces.
8. [INFORMATIONAL] (8/10) Members with no saved model follow the new hires row at their next start;
   they get no row of their own.

Known limit: a job a member left running in the background while idle is not seen, so a restart ends
it, as every restart in the app does today.

### Two shapes
The offers could be worked out in main, like Pulse, or in the window. Picked the window: it owns the
members' models and already holds the list; main adds only the Claude Code version and the test.
Main would read a saved copy that lags the window. One pure helper hides the version, line and
Not now rules behind one call. Red flags: two ways to change a model (fixed by finding 3), two copies
of the list (a test already fails when they differ).

### Test coverage
```
newModelOffers      [GAP] line, newest, app version, Claude version, Not now, new hires, no model
setMemberModel      [GAP] command + model, options kept, changed meanwhile, Michael's setting
modelForCli chain   [** TESTED one step] [GAP] two steps, unknown version
catalog parser      [*** TESTED] [GAP] replaces, minCli, bad ids
pulseLadder         [GAP] app version
model test          [GAP] ok, refused, wrong model, error text, no answer, double click
modelMoves          [GAP] busy, 10 minutes, connector joins, one at a time, failed, closed member
other restarts      [** TESTED] unchanged; assert the 10 minute limit still holds for them
Flows               [GAP] Upgrade, some unticked, Not now, account refused, offline, two businesses
```
CRITICAL regressions to protect: other restart reasons keep their timing; the Edit dialog and
Michael's panel keep changing models; pickers and their order for older copies. All proposed tests
extend the existing `model-catalog*`, `model-cli-floor`, `pulse-view` and `needs-you-*` files, plus
one new file for offers and moves. No prompt text changes, so no model evaluation is needed.

### Failure modes
Each path above has handling and a planned test, and shows on the card or is logged. 0 critical gaps.

### Performance
One restart at a time avoids seven Claude starts together. The test is one short call per new model,
only when Upgrade is pressed. No other issues.

### What already exists
Reused: `respawnResumed`, the busy check, `hiddenClaude`, the team upgrade card, the Needs you count,
the online list. Rebuilt: nothing.

### Order of work
Sequential: every step shares the model list and the store. The branch starts from main (0.7.0). The
running branch has changed the same files (`useHive.ts`, `useNeedsYou.ts`, `AskMeTab.tsx`,
`index.ts`), so expect small conflicts when it is merged there for the owner to try.

### Outside review (DeepSeek V4 Pro, plan text only)

| Finding | Outcome |
|---|---|
| High: one test can't cover every member | Factual: an office has one Claude sign in, shared by all members. Item 10 says so |
| High: older copies may not accept the new list fields | Checked: three released versions read it |
| High: rewriting start commands is underspecified | Applied: item 8 and a test |
| Medium: Sonnet 5.6 price unverified | Checked: right already |
| Medium: setup can name 5.6 on an old Claude Code | Kept, see NOT in scope |
| Medium: new hires and Michael settings unclear | Applied: item 8 names both |
| Low: Not now is kept on this Mac only | Kept: so is everything else in an office |

A first run stopped at its time limit with no answer and is not counted.

Approval readiness: PASS (Mode, D1, D2, D3, D4 by the owner's answers; findings 1 to 8 and the outside
ones by the owner's rule of 2026-10-27 on small mechanics). D3: 0.7.0 waits for this.

## Implementation Tasks

- [x] **T1 (P1, human: ~3h / CC: ~12min)** Lists and parser: Opus 5.6, Sonnet 5.6, `replaces`, `minCli`, `minAppVersion`; `pulseLadder` filters by app version
  - Surfaced by: finding 6. Files: both catalogs, modelCatalogPayload.ts, index.ts. Verify: test/model-catalog*.test.cjs
- [x] **T2 (P1, human: ~1h / CC: ~5min)** Version check follows the chain
  - Surfaced by: A2. Files: modelCliFloor.ts. Verify: test/model-cli-floor.test.cjs
- [x] **T3 (P1, human: ~1h / CC: ~5min)** New offices start on Opus 5.6, setup says so
  - Surfaced by: item 3. Files: agentProvider.ts, main/config.ts, OnboardingWizard.tsx, en.json. Verify: default and wizard tests
- [x] **T4 (P1, human: ~3h / CC: ~15min)** One step to change a member's model, used by all three Pulse paths
  - Surfaced by: finding 3. Files: store/config.ts, PulseView.tsx, AllClearTipCard.tsx. Verify: start command changes on Apply and Undo
- [x] **T5 (P1, human: ~4h / CC: ~20min)** Test a model once before Upgrade
  - Surfaced by: findings 2 and 5. Files: hiddenClaude.ts, index.ts, preload. Verify: refused, wrong model, no answer change nobody; one live run with a made up id
- [x] **T6 (P1, human: ~4h / CC: ~20min)** Model moves: own list, free only, one at a time
  - Surfaced by: findings 1 and 4. Files: store.ts, useHive.ts. Verify: move tests; other restart reasons unchanged
- [x] **T7 (P1, human: ~1.5d / CC: ~45min)** Offers, the card, Not now, the count
  - Surfaced by: finding 7. Files: new helper and card, AskMeTab.tsx, useNeedsYou.ts, officeKeys.ts, en.json. Verify: offer tests; the card in light and dark
- [ ] **T8 (P1, human: ~2h / CC: ~15min)** Live try in the owner's office: one member moved, conversation kept
  - Surfaced by: known limits. Verify: the member's next reply names Opus 5.6
- [x] **T9 (P2, human: ~1h / CC: ~10min)** FEATURES, ARCHITECTURE, DESIGN 7.8, 0.7.0 notes

## Completion summary

| Part | Result |
|---|---|
| Scope | Accepted as is |
| Architecture | 4 issues (findings 1, 2, 4, 7) |
| Code quality | 4 issues (findings 3, 5, 6, 8) |
| Tests | Diagram drawn, 8 gaps, all planned |
| Performance | 0 beyond finding 4 |
| Critical gaps | 0 |
| Unresolved decisions | 0 |
| TODOs | None |
| Outside voice | DeepSeek V4 Pro, completed, 7 findings |
| Reality rows | 7 of 7 |
| Parallel work | None, sequential |
| Lake score | N/A (no questions needed) |

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | mode: HOLD_SCOPE, 0 critical gaps |
| Outside Review | `codex exec -p deepseek-review` (DeepSeek V4 Pro) | Independent 2nd opinion | 2 | completed | eng pass: 7 findings; 7 resolved (2 kept as is); 0 unresolved |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 1 | ISSUES OPEN (all mapped to tasks) | 16 issues, 0 critical gaps |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | not run for this plan | |

**OUTSIDE COVERAGE:** DeepSeek V4 Pro, CEO pass 6 findings and eng pass 7 findings, both completed.
**CROSS-MODEL:** both reviews agreed a refused model must not look like a successful move; the test before Upgrade settles it.
**VERDICT:** CEO CLEARED. ENG REVIEWED, every finding is in the plan and its tasks. Ready to build.

NO UNRESOLVED DECISIONS
