# A reply that asks something back is not refused

Status: built 2026-12-21 on `mit/new-model-card` for 0.7.0 (CEO and eng reviewed the same day). Live run on the built check: 50 of 50 good replies pass, 25 of 30 misses caught. T8, the owner's check in the office, is open.
Owner's ask (2026-12-21): "see what is going on here as business owner would fail to deal with this as it is a legitimate email response", with a member's card "The mail check keeps refusing the thank you to [a customer] with your two questions".

## The problem

The app checks that a reply covers everything the other person asked. The check reads their email and our reply together, and often lists the questions **our reply asks them** as if they had asked us. Our reply does not answer its own questions, so it is refused, however it is reworded. The member runs out of tries and the owner gets a card about "the mail check", which no business owner can act on.

Here the owner had asked for the two questions themselves. The check overruled the owner before the owner could see the email.

## Facts

| Claim | Evidence | Verdict |
|---|---|---|
| The reply was refused 5 times, each for "part 1 of 2; part 2 of 2" | office log, `reply-check` rows 12-20 08:43 (2), 20:20, 20:21, 12-21 09:14; the member's session | verified |
| The two parts are the reply's own two questions | [measured: same message and reply through the app's own check, 4 of 4 runs name them; without the questions 4 of 4 pass] | verified |
| The check shows the reply first, then the message, and never says the reply's own questions are not parts | `src/shared/replyParts.ts` `replyPartsPrompt` | verified |
| It is general: of 14 refused emails in two offices since 18 Dec, 10 named something our own reply asked, 2 name something the reply left out, 2 are unclear | [measured: both office logs and the members' sessions, 2026-12-21; for this reply's 5 the names come from the repeat run, since the member was only given numbers] | verified |
| Good replies that ask something back pass 7 of 25 times today | [measured: 5 made up conversations, 5 runs each, Haiku with thinking off, through the app's runner] | verified |
| With the planned rule they pass 25 of 25, and genuine misses are still caught as often as today (20 of 25 both) | [measured: same run, with a looser compare; the eng run below measures the rule as it stands now. The 5 not caught are one conversation, whose reply half answers the question] | verified |
| The member could not see the cause: it sends from the mailbox but does not read it, so it hears numbers "from the parts list you were handed", and nobody had handed it one | `sendBackText` in `src/shared/replyParts.ts`; S21 in `mixed-topic-messages.md` | verified |
| The third refusal should go to Michael, who can release it. It never did: the counts live in memory and the app was restarted twice between tries (2, then 2, then 1) | `src/main/replyCheck.ts` `misses`; app starts 12-20 20:19 and 12-21 09:13 | verified |
| An email waiting for approval is refused before it reaches the owner, who reads the whole email anyway. When the check cannot run at all, the same email is filed | `src/main/mail.ts` propose; `check()` in `src/main/replyCheck.ts` | verified |
| The card can already show an ask the reply does not answer, in red | `src/renderer/src/components/ReplyAsks.tsx`, state `no` | verified |
| Not a second cause: a follow up with nothing incoming skips the check | `replyMessages` in `src/main/mail.ts` returns no messages | verified |

| `path: 'card'` also covers a send under a standing approval, which goes out with no card when the approval fits | `src/main/mail.ts` 2470 to 2520 | verified; shapes item 2 |
| Released since 0.6.7 | `git tag --contains 7d89ce560` | verified |

premise table: unverified=0

## The plan

1. **Only the sender's words count (P1).** The prompt says that parts come only from the incoming messages, their subject included, never from the reply or the office's earlier reply, and asks for `words`: the sender's own words for each part, copied exactly, at most 15.
   - **The compare.** Case, spacing and punctuation are ignored (NFKC, letters and digits only). Theirs is every message's subject and text. Ours is the body of the reply and of the earlier reply, never their subjects, since "Re:" copies the sender's. A part whose words are in ours and not in theirs is dropped. A match needs at least 8 letters or digits. Words found nowhere, missing or too short keep the part, as today. The drop runs before the cut to 30 parts.
   - **Nothing asked is a pass (E1).** All parts dropped, or an empty list, passes when every incoming message has text of its own and, for an empty list, none of that text, nor a subject that is not a reply's ("Re:"), holds a question mark (links left out; ?, ？ and ؟). An empty list for a message with a question is not believed: it stays unreadable, as today (O1). The early poll (`answerReady`) gets the same texts, so it takes an empty answer at once (O2). The prompt tells the model to answer `{"parts":[]}` then. A message with no text left (only quoted history, or answers written below the quote) stays unreadable, as today.
   - One check serves email, WhatsApp and Michael's answers to the owner, so all three are fixed.
2. **A flagged reply reaches the owner on its second try (D1).** On path `card` the first miss goes back to the member as today. The second returns a third outcome, `{ go: false, forOwner: true, parts, note }`. The count is cleared then, as a hold does, so a version after Ask for changes starts at its first try (O3). It is not a pass, so a caller that forgets it refuses the reply and never sends it (E3). `note` is written in the check, by part name, or by number when the member cannot read the messages (E4).
   - `propose`: filed on Needs you, marked; the answer carries `note` and says not to propose it again.
   - WhatsApp suggestion: the same.
   - **Saved draft:** its own path, `draft`. Unchanged: sent back twice, then Michael; saved when the check cannot run.
   - **Standing approval:** never sent. Filed on Needs you, as one the check could not read already is. If the mailbox was switched to Can send meanwhile, it is refused, naming the ask. Both places after the early return change with it: `partsOf` keeps the parts of a `forOwner` outcome, and the filing condition at 2499 includes it, so it can neither be filed unmarked nor fall through to the send (O4).
   - Can send (path `send`): unchanged. Sent back twice, the third waits for Michael.
   - Michael's answer to the owner: unchanged. Delivered on the third.
3. **A refusal a member can act on.** The app cannot know whether a member was handed a list, so one who cannot read the messages hears: "Numbers follow the order of the sender's asks. If you were handed no list of them, ask whoever gave you this reply to write." The sender's words still never go to a member without access (S21).
4. **The log shows a wrong check.** Each `reply-check` row gains `own` (parts dropped as our words), and a flagged reply has the outcome `flagged`. Counts only, never text. `words` is never on `ReplyPart`, so no card or log can keep it.
5. **Words.** Rule 14 in `hive.ts` gains one line: a question of your own in the reply is fine and is never a skipped part. FEATURES (lines 197 and 565), the diagram and the `ReplyPath` comment in `replyCheck.ts`, the S6 and S11 rows of `mixed-topic-messages.md`, CHANGELOG with the table below, and a line in `TODOS.md`: its trigger is this check's miss count, which is unreliable before this fix.
6. **Where it is built.** On `mit/new-model-card`, cut from main, then merged into the running branch. The four code files are the same on both; `hive.ts` and FEATURES differ, so expect a small merge there.

## Behavior changes

| Who | Today | After | What the owner sees |
|---|---|---|---|
| The check | Often counts our own questions as the sender's | Counts only what the sender wrote | Replies that ask something back stop being refused |
| Member, email or WhatsApp that needs approval | Sent back until it passes; the third goes to Michael | Sent back once, then it goes to the owner, marked | The email itself, with "Not answered" beside the ask |
| Member, standing approval | Sent back until it passes | Sent back once, then a card; never sent unseen | A card in the rare case |
| Any reply to a message that asks nothing ("Thanks!") | Sometimes refused for our own questions | Passes | Nothing new |
| Member without access to the mailbox | Hears part numbers from a list it may not have | Is told to ask whoever gave it the reply | Nothing new |
| Can send, saved drafts, and Michael's answers | Third try to Michael; Michael's own are delivered on the third | Same | Nothing new |

## Decisions

| ID | Contract and evidence | Current | Proposed | Status | Approval |
|---|---|---|---|---|---|
| P1 own words | R1 (2026-12-18): a reply covers every part of the message it answers | Item 1 | none | approved | Owner's ask, 2026-12-21; the check breaks R1 as written |
| D1 flagged email | S3, S11 of `mixed-topic-messages.md` | Item 2 | none | approved | Owner picked "Show it, marked (recommended)", 2026-12-21 |
| D2 release | 0.7.0 merged, not tagged | With 0.7.0, beside the new model card | none | approved | Owner picked "With 0.7.0 (recommended)", 2026-12-21. Nothing is pushed until the owner says so |
| A1 standing approval | Owner approved a kind of email, not one the check flags | Filed, never sent | none | approved | Within D1: "the email comes to Needs you" |

Mode: HOLD SCOPE, picked by the owner 2026-12-21.

## Review

**0A Premise.** The pain is a good email that cannot leave and a card the owner cannot act on. Item 1 removes the cause, item 2 makes sure a future mistake by any wording cannot hide an email again. Doing nothing: every reply that asks something back is at risk, about 7 in 10 in the measured set.
**0B Reuse.** Same check, runner, card list, state `no`, and the filing path used for unchecked replies. No new store, screen or model call.
**0C.** Today a check can overrule the owner; after this it advises when the owner is there and stops only when nobody else looks. Ideal: every automatic check in the office works that way.
**0G.** About 10 files with tests and docs, no new module. Nothing in the plan can be dropped without losing D1 or P1.
**0I.** First the pure rule and its tests, then the runner, then the four callers, then live runs. The surprise is the standing approval path (A1).

```
incoming messages ─┐
our reply ─────────┼─► quick model ─► parts + sender's words
our earlier reply ─┘                        │
                         words in ours, not in theirs? ── yes ─► dropped (own +1)
                                            │ no
                              every ask covered? ── yes ─► goes on
                                            │ no
        ┌───────────────┬───────────────────┴──────┬──────────────────┐
   to the owner     standing approval           Can send        Michael to owner
   1st: back        1st: back                   1st, 2nd: back  1st, 2nd: back
   2nd: card,       2nd: card, marked,          3rd: Michael    3rd: delivered
   marked           never sent
```

**1 Architecture.** One issue, A1, resolved. The rule stays in the pure module; callers handle `forOwner`. Rollback: the `REPLY_CHECK` flag, or revert.

**2 Errors.**

| Codepath | What can go wrong | Handled | Owner sees |
|---|---|---|---|
| `readReplyParts` | No `words`, or not text | Part kept, judged as today | Nothing |
| `readReplyParts` | Words copied loosely | Found nowhere: kept, so at worst one send back, then the card | At worst a marked card |
| `readReplyParts` | Answer not readable | As today: card "Asks not checked"; Can send refuses once, then Michael | As today |
| Drop rule | The sender's question also stands in our reply | In their words too, so kept | Nothing |
| `check` | Restart between tries | Count starts again: one more send back, then the card | Nothing |
| Standing send | Flagged | Filed, never sent (A1) | A marked card |

**3 Security.** The sender's text can only add parts. A part is dropped only when our own text holds the words, so a sender has no easy way to drop one. The check guards quality, not safety: text aimed at it could already claim an ask was answered, as today. `words` is outside text: compared, never stored, logged or shown.

**4 Data and edge cases.** Curly quotes, line breaks and wrapped lines are ignored in the compare. Languages without spaces work, since the compare drops spaces. After Ask for changes the count starts again, so the new version gets one send back at most. Two proposals of the same reply at once: each counts as a try, so the second may be filed marked; harmless.

**5 Quality.** One helper, `ownWords`, in `replyParts.ts`. The third outcome fails closed, so no caller can send a flagged reply by forgetting it.

**6 Tests.**

| Behavior | Test | A wrong result it rejects |
|---|---|---|
| Our question is dropped, theirs kept, in reply, earlier reply and both | `reply-parts` | A good reply refused |
| Missing or loose words keep the part; drop before the cut to 30 | `reply-parts` | A real miss let through |
| Accents, curly quotes, a language without spaces | `reply-parts` | False keep or drop |
| Card: back once, then `flagged` with parts; Can send and owner paths unchanged | `reply-check` | An endless loop, or a changed hold |
| A flagged standing send is filed and never sent; same after a switch to Can send | mail test | An unseen email leaves |
| Propose and WhatsApp tell the member what was marked; a draft still stops | mail and WhatsApp tests | Silent mark, or an unmarked draft |
| One short shared word never drops a part | `reply-parts` | A real miss sent under Can send |
| Rows carry `own` and `flagged`, no text | `reply-check` | Private words in the log |
| The real model, 10 conversations, 5 runs each, thinking off | live run through the app's runner | A prompt that only works in theory |

Bar for the live run: the 16 conversations of the eng run, 5 runs each: 50 of 50 good replies pass, and 25 of 30 genuine misses are caught (the 5 are the conversation today's check also misses). `no_claim`: made up conversations on one model; not proof for every wording.

**7 Performance.** Same one call; the answer grows by a few words per part. 50 checks took 34 s at 6 at a time, before and after together. No issue.
**8 Observability.** `own` and `flagged` show a drifting check. No issue left.
**9 Rollout.** No stored data changes; an old card reads as before. After the update, the owner types "Try again" on this customer's card. No issue left.
**10 Long term.** Reversibility 5 of 5. One prompt field to keep. No debt added.
**11 Design.** No new screen or words: the list "Their asks" and "Not answered" exist. One thing to look at live: a marked card in light and dark.

## Outside review of the CEO round (DeepSeek V4 Pro, 2026-12-21)

8 findings, all settled within the approved decisions; nothing reopened.

| Finding | Disposition |
|---|---|
| Critical: a flagged draft would be saved with no mark | Accepted. Drafts stay as today |
| Critical: a loosely copied ask could match our reply and be dropped, then sent under Can send | Accepted. At least 8 letters or digits, with a test. Not seen in 100 measured checks; a small risk remains |
| High: three places in `mail.ts` read only `unchecked` | Already A1; the places are now named |
| High: a reworded question of ours would not match | Not so: the words come from the reply as it is written. In the measured run none were found nowhere |
| Medium: missing words keep the false part | Accepted as is: the owner then sees a marked card (D1) |
| Medium: Can send still goes to Michael on the third | By design: nobody else would look |
| Medium: an email that answers nothing is not checked | Unchanged and right: it is new outreach (S1) |
| Low: planted text could switch the check off | The security claim is corrected above |

## Error & Rescue Registry and Failure Modes

The table in section 2 is the registry: 6 rows, each handled, tested and visible in the log. 0 critical gaps.

## NOT in scope

- Keeping the try counts over a restart: with D1 the worst case is one extra send back.
- Reading one conversation where the reply half answers a question ("miss-canada"): today's check misses it too, and it is unchanged.
- The missing question from other checks (privacy, standing fit): no evidence of this fault there.

## What already exists

The check, its runner and limits (`replyCheck.ts`), the ask list on cards (`ReplyAsks.tsx`), and filing an unread reply for the owner (`mail.ts`). All reused.

## Dream state delta

A check no longer overrules an owner who is about to read the email. Other checks were not reviewed.

## Implementation Tasks

Built on `mit/new-model-card`, in this order, T1 and T2 first.

- [x] **T1 (P1, human: ~4h / CC: ~20min)**, replyParts.ts: The prompt, words, ownWords with subjects, empty list passes when every message has text and no question mark, with tests
  - Surfaced by: P1, E1, E2, O1
  - Verify: `node --test test/reply-parts.test.cjs`
- [x] **T2 (P1, human: ~3h / CC: ~15min)**, replyCheck.ts: The forOwner outcome with its note, the count cleared, answerReady with the texts, path draft, own and flagged in the log, header diagram
  - Surfaced by: D1, E3, E4, E5, O2, O3
  - Verify: `node --test test/reply-check.test.cjs`
- [x] **T3 (P1, human: ~3h / CC: ~15min)**, mail.ts: Propose files it marked; standing send files it with its parts and never sends, also after a switch to Can send; draft on its own path
  - Surfaced by: D1, A1, E3, E5, O4
  - Verify: `node --test test/send-on-approval.test.cjs`
- [x] **T4 (P1, human: ~1h / CC: ~5min)**, whatsapp.ts: File a flagged suggestion, marked
  - Surfaced by: D1
  - Verify: `node --test test/whatsapp-service.test.cjs`
- [x] **T5 (P2, human: ~30min / CC: ~5min)**, words: The numbers sentence in sendBackText, and the line in rule 14
  - Surfaced by: E6, plan item 5
  - Verify: its two tests
- [x] **T6 (P1, human: ~1h / CC: ~5min)**, live run: 16 conversations, 5 runs each, real model, thinking off
  - Surfaced by: numbers row
  - Verify: 50 of 50 good replies pass, 25 of 30 misses caught
- [x] **T7 (P2, human: ~1h / CC: ~10min)**, docs: FEATURES, CHANGELOG, S6 and S11 notes, TODOS note; both typechecks, full tests
  - Surfaced by: plan item 5, E7
  - Verify: full test run
- [ ] **T8 (P1, human: ~10min / CC: ~5min)**, owner check: After a restart: a marked card in light and dark, and Try again on this customer's card
  - Surfaced by: plan section 9
  - Verify: the email arrives as a card

Approval readiness: PASS. P1 (owner's ask), D1, D2 (answers 2026-12-21), A1 (within D1). E1 to E7 and O1 to O4 are needed to deliver these; none adds a decision.

## Reality rows

REALITY: premise-table pass 13 claims, unverified=0 docs/designs/reply-check-own-questions.md:15
REALITY: already-done pass no fix on origin/main for this cause; 854, 859 and 863 were other faults src/shared/replyParts.ts:127
REALITY: surface-check pass REPLY_CHECK, ReplyAsks state no, checkParts path card all exist src/main/mail.ts:2329
REALITY: binding-decisions pass changes S3 and S11 for cards by the owner's D1; S21 and D7 kept docs/designs/mixed-topic-messages.md:158
REALITY: numbers pass all measured 2026-12-21 through the app's runner src/main/standingCheck.ts:24
REALITY: deferred-asks pass no linked issue docs/designs/reply-check-own-questions.md:4
REALITY: pr-count pass one PR, with the new model card for 0.7.0 docs/designs/opus-5-6.md:3

## Completion Summary

| Item | Result |
|---|---|
| CEO round | HOLD SCOPE; 1 architecture issue (A1), resolved; outside review 8 findings, 8 settled |
| Scope Challenge | Scope accepted as is |
| Reality rows | 7/7, 0 unverified |
| Architecture | 3 issues (E1 to E3), resolved in the plan |
| Code quality | 4 issues (E4 to E7), resolved in the plan |
| Tests | Diagram produced, 16 gaps, all in tasks |
| Performance | 0 issues |
| Failure modes | 0 critical gaps |
| Outside voice | DeepSeek V4 Pro, completed: 5 new findings, 4 accepted, 1 kept as is |
| TODOS.md | None new |
| Parallelization | Sequential |
| Lake Score | N/A, no questions asked |
| Unresolved decisions | 0 in this review |

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 for this plan | CLEAR | mode: HOLD_SCOPE, 0 critical gaps |
| Outside Review | Codex CLI, `deepseek-review` profile | Independent 2nd opinion | 2 | completed | 13 findings; 13 settled |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 1 for this plan | ISSUES OPEN | 23 issues, 0 critical gaps; all mapped to tasks |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | none | no new screen |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | none | not applicable |

- **OUTSIDE COVERAGE:** Codex CLI with DeepSeek V4 Pro, plan review, completed in both rounds (8 and 5 findings).
- **CROSS-MODEL:** the outside review confirmed E1 to E7 in the code. Only it found that an empty answer could hide a real question (O1) and that a marked card could lose its mark (O4).
- **VERDICT:** CEO CLEARED. ENG reviewed: every issue is resolved in the plan and mapped to a task; ISSUES OPEN means that work is not built yet. Ready to implement.

NO UNRESOLVED DECISIONS
