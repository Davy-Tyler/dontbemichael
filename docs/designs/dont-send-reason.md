# Don't send with a reason

Status: built 2026-12-21 after CEO review (Selective expansion); test/dont-send-reason.test.cjs.

## Problem (owner, 2026-12-21)

Pam proposed a follow up email to a prospect. On a call, the owner had already
learned the prospect is not a fit, so no follow up is needed at all. Pressing
**Don't send** stops this one email, but the member never learns why:

- The member gets "Email not sent: The owner chose not to send your email to
  <address>, <subject>. Nothing was sent; do not send it another way."
- Its memory gets "do not send your email to <domain>, <subject>." (domain only, D6).
- Nothing tells it the person is not a fit, so a later follow up with another
  subject can come back to Ask me.

The owner's only way today is a separate 1:1 message after Don't send.

## What already exists

| Piece | Where | Today |
|---|---|---|
| Decline with a note, email | `MailApprovals.decide` (src/main/mailApprovals.ts:425) | Accepts a note on decline, stores it on the proposal, passes it on |
| Decline message | `decisionMessage` (src/shared/mailProposals.ts:621, decline body :680) | Adds "Note: <note>" when given |
| Decline memory line | `memoryLine` (src/shared/mailProposals.ts:687) | Adds the note when given |
| Group email decline | `decideGroup` (mailApprovals.ts:491) | Same note handling |
| WhatsApp decline | `decideWhatsApp` (mailApprovals.ts:639), `whatsappMessage` (mailProposals.ts:396) | Same note handling |
| IPC | `mailProposals:decide`, `whatsapp:decide` (src/main/index.ts:7822, 5848) | Pass the note through for decline |
| Card | `MailProposalCards.tsx:160`, `WhatsAppSuggestionCard.tsx:71` | Never sends a note with decline |
| Note box | "Ask for changes" opens a `GrowingTextarea` (MailProposalCards.tsx:409) | Reusable |

So the server side is done. The gap is the card, and what the member is told to
do with a reason.

## Plan

Owner answers: D1 (reason box), D2 and E1 (the reason arrives as an ordinary
message, handled by existing principles), D3 (the reason can override "do not
send it another way"). Every other line below is mechanics.

### 1. The cards (D1)

Email card (`MailProposalCards.tsx`, one person and group) and WhatsApp
suggestion card (`WhatsAppSuggestionCard.tsx`):

- **Don't send** no longer decides at once. It opens a `GrowingTextarea`
  (autofocus, `dir="auto"`, the same box Ask for changes uses) with the
  placeholder "Why not? Optional", and the buttons become **Cancel** and
  **Don't send**.
- The second Don't send decides, with the box's text (trimmed) as the note, or
  no note when it is empty. It is never disabled for an empty box.
- Its own state (`whyNot`), separate from the Ask for changes note, so words
  typed for one never ride on the other. The card is in one of three states:
  buttons, asking for changes, or saying why not. On the email card the offer
  times and standing approval rows hide in both note states, as they do for Ask
  for changes today; the WhatsApp card has neither.
- A card that leaves the board while the reason box holds text keeps it, as a
  typed Ask for changes note does today: `whyNot` joins `edited`
  (MailProposalCards.tsx:138) and the WhatsApp card's dirty check
  (WhatsAppSuggestionCard.tsx:53), both feeding `useGoneLine` (needs-you-card-wide.md 2A).
- The confirm calls `decide('decline', whyNot.trim())` on the email card, and
  the card's local `decide` forwards its note argument for decline as well as
  changes (today it drops it unless `decision === 'changes'`,
  MailProposalCards.tsx:160). The WhatsApp card's local `decide` does the same
  (WhatsAppSuggestionCard.tsx:71), passing `whyNot.trim()` for decline. The Ask
  for changes note (`note`) is never sent with a decline.
- New string: `askMe.mailWhyNot` "Why not? Optional". No other copy; no InfoTip
  (the placeholder says it).

### 2. What the member hears (D2, E1, D3)

Owner principle (2026-12-21): the reason is feedback like any other message. No
rule for "not a fit" or any other kind of reason, and no new rule for Michael.
The member reads it with its context and does what it does with any message:
acts on it itself, asks teammates for context, or asks Michael when it cannot
decide (to redelegate, or to work it out with the owner). Those principles are
already in every member's instructions.

- **No reason:** the decline stays an `inform`, word for word as today.
- **With a reason:** the decline goes as a `request` from the app (sender
  `mail`, as Approve and Ask for changes already do), subject "Email not sent,
  with the owner's reason" (fixed, D14), body:
  - "The owner chose not to send your email to {to}, {subject}. Nothing was
    sent. Do not send it another way unless the owner's reason says to."
  - "The owner's reason: {note}"
  - "The email as you proposed it (your draft, not the owner's words):" then
    its subject and body, so the member has the context even after its session
    moved on.
  - "If the reason asks for it to go later or in another form, propose it
    again; this proposal itself can no longer be sent."
  - "Act on this as you would on any message from the owner."
- WhatsApp: the same shape in `whatsappMessage` (reply text instead of subject
  and body). Group email: the same, naming the people as the group card does.
- Where: inside `decisionMessage` and `whatsappMessage`, which already receive
  the note; `mailApprovals.ts` callers are unchanged.

D3: "unless the owner's reason says to" lets a reason such as "send it after
Monday" stand. Any new send still goes through the member's Sending setting: on
Send on approval it comes back to Ask me; a standing approval still needs the
email to fit its kind.

### 3. Memory

No reason: unchanged. With a reason, the decline memory line reads as the
owner's decision plus their reason, not as a standing "do not send", so it
agrees with D3: "From the owner ({date}): chose not to send {what}. Their
reason: {note}" (`memoryLine`, mailProposals.ts:687; `whatsappMemoryLine`,
:401). Recipients stay as domains in memory (D6); the request names the full
address, which is what the member acts on.

The send guard for the declined proposal id stays as it is
(`proposalSendProblem`, mailProposals.ts:715): that id never sends. A reason
that asks for a later or changed send is followed by proposing again (see the
request text), which goes through the member's Sending setting.

### 4. Docs

- send-on-approval.md, "What the agent hears": Don't send carries an optional reason.
- FEATURES.md: the reason box.
- This doc becomes the design record.

### 5. Tests

| Behavior | Test | Assertion it rejects |
|---|---|---|
| No reason: message unchanged | unit, `decisionMessage` and `whatsappMessage` decline with `''` | act stays `inform`, body equals today's text word for word |
| Reason: request with context | unit, same functions with a note | act `request`; fixed subject without the email subject (D14); body has the reason, the proposed subject and body, "unless the owner's reason says to" and "Act on this as you would on any message from the owner" |
| Group and WhatsApp shapes | unit | group names the people; WhatsApp carries the reply text |
| Server path end to end | broker test as send-on-approval.test.cjs:109: decline with a note | proposal saved `declined` with the note; one request reaches the member; memory line reads "chose not to send ... Their reason: ..."; a later send with that id is still refused |
| Card forwards the reason | source pin | the card's `decide` passes its note for decline, not only for changes |
| Whitespace reason | unit | `'   '` behaves as no reason (inform) |
| Card wiring | source pins as send-on-approval.test.cjs:154 | Don't send opens the box; confirm calls `decide('decline', whyNot.trim())`; WhatsApp passes `whyNot` for decline; `note` never sent with decline; `whyNot` in both dirty checks |
| No dashes | the existing no dash scans over message text | new text has no em, en or spaced hyphen dashes |

`no_claim` for the unit rows: how a live member actually acts on the request
(model behavior, not tested; the request text is the contract).

## Behavior changes (owner decides each)

| Who | Rule today | Proposed | What the owner sees |
|---|---|---|---|
| Owner | Don't send is one click, no reason | Don't send opens an optional reason box, then Don't send confirms (D1) | One more click on every decline; the reason box is optional |
| Member who proposed | Told not to send this email (inform); nothing else | With a reason: a request holding the email and the reason, acted on like any owner message (D2, E1) | The member follows up on the reason: closes or changes its plans, asks teammates, or asks Michael |
| Member who proposed | "Do not send it another way" always | "...unless the owner's reason says to" (D3) | A reason like "send it after Monday" is followed, through the usual approval |
| Michael | Hears nothing about a decline | Unchanged rules; hears from the member only if it cannot decide | A rare escalation, as for any message |

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| D1 card shape (owner) | Card buttons MailProposalCards.tsx:424; less verbose UI rule | Open a reason box: Don't send opens an optional box (placeholder "Why not? Optional") with Cancel and Don't send, on the email and WhatsApp cards | B) one click plus an "Add a reason" link; C) reason in the toast afterwards | approved | Owner answer 2026-12-21, "Open a reason box (recommended)"; covers the card shape only |
| D2 member follow through (owner) | decisionMessage mailProposals.ts:680, whatsappMessage mailProposals.ts:396 | With a reason, the decline goes as a request with the email and the reason; the member acts on it like any owner message | B) pass the reason on, ask nothing | approved, then refined | Owner answer 2026-12-21 "Act on it (recommended)", refined by the E1 answer: generic, no reason-specific text |
| E1 team wide close (owner) | Michael rules hive.ts:510, :601, :457 | Reopened after spec review (Michael's rule reaches only the keeper). Resolved: no new rule; the member handles the reason with existing principles (act, ask teammates, ask Michael) | Michael close rule; keeper only | approved (reopened) | Owner answer 2026-12-21: "think generic and scalable way... new rules are not required to be invented. Harness should try to use same principals as there are" |
| D3 fixed line (owner) | decisionMessage decline body mailProposals.ts:683 | "Do not send it another way unless the owner's reason says to" | Fixed line always wins | approved | Owner answer 2026-12-21 "Reason can override"; new sends still pass the member's Sending setting |

## CEO review (2026-12-21, Selective expansion)

### Step 0

- **0A premise:** real. The owner learned on a call that a prospect is not a
  fit; Don't send stops one email and the member learns nothing, so follow ups
  return. Doing nothing costs a repeat Ask me card per follow up and a manual
  1:1 each time.
- **0B leverage:** the server already stores and forwards a decline note on all
  three paths (see What already exists). The plan is the card plus message
  text; no new store, IPC or rule.
- **0C dream state:**

```
  TODAY                         THIS PLAN                         12 MONTHS
  Don't send = silent stop -->  reason travels as an ordinary --> every owner decision on
  member keeps drafting         message; member acts with         a card can carry a why,
                                existing principles               handled by the same loop
```

- **0E mode:** Selective expansion (owner answer). One candidate addition (E1),
  accepted, then reopened by the spec review and resolved generically by the owner.
- **0I temporal:** hour 1, the card state machine (three states, two notes);
  hours 2 to 3, the message text and group and WhatsApp shapes; hours 4 to 5,
  the existing source pin tests that match the old card line will fail and need
  updating (send-on-approval.test.cjs:154); hour 6+, docs. Effort: human about
  half a day; CC about 30 minutes.

### Section 1: Architecture

```
  Card (email | group | WhatsApp)
     | Don't send -> reason box -> Don't send
     v
  IPC mailProposals:decide / whatsapp:decide   (unchanged)
     v
  MailApprovals.decide / decideGroup / decideWhatsApp   (unchanged)
     |-- save proposal {state: declined, note}           (unchanged)
     |-- decisionMessage / whatsappMessage  <-- CHANGED: note ? request+context : inform
     |-- onDecision telemetry 'decline'                  (unchanged)
     '-- remember(memory line with note)                 (unchanged)
     v
  Hive -> member session (sender mail) -> member acts: itself | query teammates | Michael
```

Data flow: happy (reason given, request delivered); nil (no reason, inform as
today); empty (whitespace trimmed to none, inform); error (hive off: `send`
returns false and the decision still stands, as today). No new state object;
the card gains one view state. Rollback: revert the card and message change;
stored proposals need nothing. No issues beyond the spec review's, now fixed.

### Section 2: Error and rescue map

| Codepath | What can go wrong | Rescued? | User sees |
|---|---|---|---|
| Card confirm | decide returns not ok (already decided, not found) | Y, `setFailed` | "couldn't" line above the buttons, as today |
| Card confirm | IPC throws | Y, catch sets failed | same |
| decide, message send | hive off or send throws | Y, logged, decision stands | card closes; member not told (as today) |
| decide, remember | memory write fails | Y, decision stands | nothing (as today) |

No new catch-all, no new silent path. 0 gaps.

### Section 3: Security

- The owner's reason is owner text: trusted. Capped at 2000 characters (NOTE_MAX).
- The proposed body in the request is the member's own draft, which may quote
  outside text. Labelled "the email as you proposed it", so it never reads as
  the owner's words. Likelihood low, impact medium; mitigated by the label.
- D3 override: a reason can let the member send later. Every new send still
  passes the member's Sending setting (Ask me under Send on approval; fit check
  under a standing approval). No unauthorized send path is added.
- No new endpoint; the IPC already accepted the note.

### Section 4: Edge cases

| Interaction | Edge case | Handled? | How |
|---|---|---|---|
| Confirm | double click | Y | `busy` disables the buttons |
| Confirm | empty or whitespace box | Y | trimmed; inform as today |
| Confirm | 5000 character reason | Y | server cuts at 2000 |
| Typing | card withdrawn meanwhile | Y | `whyNot` in the dirty check; gone line keeps the text to copy |
| Typing | Cancel, then Don't send again | Y | `whyNot` is kept, as `note` is for Ask for changes |
| Typing | switch to Ask for changes | Y | separate states; the box text does not travel |
| Group | reason about one person | Y | member reads it with the people named; acts as on any message |
| Member | reason it cannot act on | Y | asks teammates or Michael (existing principle) |

### Section 5: Code quality

Small: one view state, one string, two message branches. Cyclomatic growth is
one branch per message function. The source pin test at
send-on-approval.test.cjs:154 matches the card's decide line and will need its
new form. No issues.

### Section 6: Tests

The table in Plan section 5 covers every new path. 2am Friday test: the broker
test with a note asserting the request and the memory line. Hostile test: a
whitespace reason and a 5000 character reason. No flaky inputs (no time, no
network). No prompt eval suite applies; the member instructions do not change.

### Section 7: Performance

A reasoned decline wakes the member for one turn (a request instead of an
inform): one agent turn per reasoned decline, only when the owner wrote a
reason. No other cost.

### Section 8: Observability

The reason is stored on the proposal (kept 7 days) and in the member's memory;
the request is in the office log as any message. Telemetry keeps `decline`
(no new category, so team performance figures read as before). If a bug is
reported, the proposal, the message and the memory line reconstruct it.
No gaps.

### Section 9: Deployment

Desktop app, no migration; old proposals and old messages are untouched.
Mixed versions do not exist on one machine. Rollback is a revert. Smoke: decline
with and without a reason on the dev office.

### Section 10: Long term

Reversibility 5/5. Debt: none new. Path: the same "reason travels as an
ordinary message" shape fits other cards (calendar hold, GitHub) later, without
new rules.

### Section 11: Design and UX

```
  [Don't send] [Ask for changes] [Approve]
       |
       v
  ( Why not? Optional              )
  [Cancel] [Don't send]
       | empty or text
       v
  card leaves the board (decided)
```

| Feature | Loading | Empty | Error | Success | Partial |
|---|---|---|---|---|---|
| Reason box | buttons off while busy | allowed, sends no reason | "couldn't" line, text kept | card leaves | gone card keeps text |

Placeholder only, no InfoTip (less verbose UI rule). Keyboard: autofocus in the
box; Tab reaches Cancel and Don't send. Wide card: same layout, the box grows.

### Outside voice (DeepSeek V4 Pro, read-only, 2026-12-21)

| Finding | Severity | Disposition |
|---|---|---|
| Card `decide` helpers drop a decline note | Critical | Fact, accepted: Plan 1 now says both helpers forward the note for decline; test row added |
| Memory line "do not send" contradicts D3 | High | Fact, accepted as part of D3: with a reason the memory line reads "chose not to send ... Their reason" |
| Old proposal id stays blocked; member not told to propose again | Medium | Fact, accepted: request text says to propose again; guard unchanged |
| "Not a fit" has no concrete handling | Medium | Kept as decided: owner chose generic handling (E1 answer); the motivating case rests on existing principles, a live check after build is the proof |

No choice reopened: the first three apply approved decisions (D1, D3), the
fourth restates a risk the owner already weighed.

Approval readiness: PASS (D1 owner answer "Open a reason box"; D2 owner answer "Act on it", refined by the E1 answer; E1 owner answer "think generic and scalable way..."; D3 owner answer "Reason can override"; outside fixes apply D1 and D3 only).

## NOT in scope

- A rule for "not a fit" or any kind of reason, and any new Michael rule: owner E1 answer (generic handling with existing principles).
- A reason on other cards (calendar hold, GitHub, schedule): not asked; the same shape can follow later.
- Quick pick reasons ("Not a fit", "Bad timing"): not proposed; a free text box covers them.

## What already exists

Server decline note on email, group and WhatsApp (mailApprovals.ts:425, :491, :639); note in the decline message and memory line; IPC passing the note (index.ts:7822, :5848); the Ask for changes box to copy. All reused.

## Dream state delta

After this, a decline carries the owner's why to the member through the normal message loop. Left for later: the same on other approval cards.

## Error and rescue registry

4 codepaths (card confirm x2, message send, memory write), all rescued as today, 0 critical gaps.

## Failure modes registry

```
  CODEPATH        | FAILURE MODE          | RESCUED? | TEST? | USER SEES?          | LOGGED?
  card confirm    | already decided       | Y        | Y     | couldn't line       | n/a
  card confirm    | IPC throws            | Y        | N     | couldn't line       | n/a
  decline message | hive off              | Y        | Y     | card closes         | console
  memory write    | write fails           | Y        | N     | nothing (as today)  | no
```

0 critical gaps.

## Implementation Tasks

- [ ] **T1 (P1, human: ~1h / CC: ~10min)** cards: reason box on Don't send
  - Surfaced by: D1, outside voice finding 1
  - Files: src/renderer/src/components/MailProposalCards.tsx, src/renderer/src/components/WhatsAppSuggestionCard.tsx, src/renderer/src/i18n/locales/en.json
  - Verify: source pin tests; open the dev office and decline with and without a reason
- [ ] **T2 (P1, human: ~1h / CC: ~10min)** messages and memory: request with context, D3 wording
  - Surfaced by: D2, E1, D3, outside voice findings 2 and 3
  - Files: src/shared/mailProposals.ts
  - Verify: unit tests in Plan 5
- [ ] **T3 (P1, human: ~1h / CC: ~10min)** tests
  - Surfaced by: Section 6
  - Files: test/send-on-approval.test.cjs, test/mail-proposals-whatsapp.test.cjs, test/ship-fixes-2026-10-07.test.cjs
  - Verify: npm test and npm run typecheck
- [ ] **T4 (P2, human: ~20min / CC: ~5min)** docs
  - Surfaced by: Plan 4
  - Files: docs/designs/send-on-approval.md, docs/FEATURES.md
  - Verify: read through

## Completion summary

```
  +====================================================================+
  |            MEGA PLAN REVIEW: COMPLETION SUMMARY                    |
  +====================================================================+
  | Mode selected        | Selective expansion                         |
  | System Audit         | server already carries a decline note       |
  | Step 0               | D1 box, D2+E1 generic message, D3 override  |
  | Section 1  (Arch)    | 0 issues found                              |
  | Section 2  (Errors)  | 4 error paths mapped, 0 GAPS                |
  | Section 3  (Security)| 2 issues found, 0 High severity             |
  | Section 4  (Data/UX) | 8 edge cases mapped, 0 unhandled            |
  | Section 5  (Quality) | 1 issue found (source pin update)           |
  | Section 6  (Tests)   | Diagram produced, 0 gaps                    |
  | Section 7  (Perf)    | 0 issues found                              |
  | Section 8  (Observ)  | 0 gaps found                                |
  | Section 9  (Deploy)  | 0 risks flagged                             |
  | Section 10 (Future)  | Reversibility: 5/5, debt items: 0           |
  | Section 11 (Design)  | 0 issues                                    |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (3 items)                           |
  | What already exists  | written                                     |
  | Dream state delta    | written                                     |
  | Error/rescue registry| 4 rows, 0 CRITICAL GAPS                     |
  | Failure modes        | 4 total, 0 CRITICAL GAPS                    |
  | TODOS.md updates     | 0 items proposed                            |
  | Scope proposals      | 1 proposed, 1 accepted (resolved generic)   |
  | CEO plan             | written                                     |
  | Outside voice        | DeepSeek V4 Pro, completed, 4 findings      |
  | Lake Score           | N/A                                         |
  | Diagrams produced    | 4 (dream state, architecture, flow, card)   |
  | Stale diagrams found | 0                                           |
  | Unresolved decisions | 0                                           |
  +====================================================================+
```

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | 1 proposal, 1 accepted, 0 deferred |
| Outside Review | DeepSeek V4 Pro via codex exec, plan review | Independent 2nd opinion | 1 | completed | 4 findings; 3 resolved by fix; 1 kept as decided |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 0 | not run | |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | not run | |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | not run | |

- **OUTSIDE COVERAGE:** DeepSeek V4 Pro, plan review, completed, 4 findings (1 Critical, 1 High, 2 Medium); spec review subagent (native), 6/10, issues fixed, not re-run.
- **VERDICT:** CEO CLEARED, eng review required.

NO UNRESOLVED DECISIONS

