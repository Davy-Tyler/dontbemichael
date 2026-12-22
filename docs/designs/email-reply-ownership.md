# Every email from a person gets a reply offered

Status: CEO review in progress (2026-12-17).

## The owner's issue (2026-12-17, screenshot of Michael's answer)

"if a user sent an email why agent would not proactively offer a response? in this case owner has to inquire about it."

The owner asked Michael "what was done for the email saying it is an awesome tool?" and learned Brad's email had no reply: his words went on the website, Kelly logged the praise, Ryan added a referral lead, and nobody followed up his partner offer. Michael then offered a thank you reply, only because the owner asked.

## Audit (what happened to Brad's email, dev office log `~/HarnessAgents 2/hive/log.jsonl`)

| # | Finding | Evidence |
|---|---|---|
| F1 | Pam's inbox run read Brad's reply and routed it to Michael as one line, then archived it | log 2026-12-17T19-00-40 pam to michael "Inbox to zero 1 PM: Brad's testimonial, yes to the listing, and a case study"; Pam's job: "Route it: send Michael one line with the sender, what they want, the role it belongs to" (resources/packs/saas-consulting.json, pam) |
| F2 | Michael handed the praise to Kelly as information for the customers file and asked Ryan for the website page; nobody was asked to reply | log 2026-12-17T19-01-10 god to kelly "Customer praise for your customers file" (act inform) and god to ryan (request, website page) |
| F3 | Michael's rule for outside feedback hands only the record item, never a reply | src/main/hive.ts:473 "Team members tell you about feedback from outside (a customer's complaint or praise) and new items for a record another role keeps: hand each to the member whose role keeps that record" |
| F4 | The same happened on 14 Dec (praise) and 8 Dec (a partnership offer in the inbox report, passed to Ryan as a lead) | log 2026-12-14T15-36-58 god to kelly "Praise from a user: Brad Hayden" (inform); 2026-12-08T22-40-40 pam "Brad replied, partnership offer" then god to ryan "Leads and partners" (inform) |
| F5 | Kelly, whose job is replying to customers, never sees the email itself, only Michael's note; Pam, who has the email, only routes | Kelly's job "A good reply answers what the customer asked"; Pam's job routes and archives |

Root cause: replying is owned by nobody once an email is classed as feedback or an offer instead of a question. Customer questions work because Michael requests Support to answer; praise, thanks and offers go to a record keeper as information.

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| R1 who offers the reply (owner) | F1 to F5; memory "Michael orchestrates", "Outside feedback via Michael" (owner 2026-11-07) | Nobody, unless the mail is a question | The member Michael hands a customer's praise or complaint to offers the reply (a thank you, or an acknowledgment) | approved | Owner 2026-12-17, after the design facts: "well if michael routed to kelly then kelly should have offered a thank you note back". Scope: the member who receives Michael's hand off of outside feedback offers the reply |

## currentDecision (R1)
Question: D1 — R1: When an email from a person isn't a question (praise, thanks, an offer), who should offer a reply? Project: dontbemichael, every office. ELI10: today Pam reads the inbox and passes each email to Michael in one line. Michael asks Support to answer customer questions, but praise and offers go to a record keeper as information only, so nobody replies. That is why Brad's email sat. Recommendation: A because Michael already routes every email, so one rule in his instructions fixes every office, and the reply goes to the role that owns that relationship (Support for a customer, Sales for a partner or lead).
A) Michael asks the right member to reply (recommended)
B) Whoever reads the email replies
C) Both

## D1 answer (2026-12-17): a question back, no choice made

Owner: "i thought by design pam try to get a response from other members as long as she can carry on with the task and go to michael if she cant or need a redelegation. is that correct? i will advise based on that what should be done"

Answer, from the code:
- Half right. A member asks teammates for facts before going to Michael (src/main/hive.ts:562, owner 2026-11-06: "When work in your role needs a fact that is not in your own records or mail, ask your teammates before you go to Michael").
- But a member never hands a teammate work (hive.ts:562 "Never give a teammate work yourself"), and outside praise or complaints go only to Michael (hive.ts:564, owner 2026-11-07).
- Pam's Work style gives every email one outcome: route (one line to Michael), track, file or clear. Writing a reply is not one of them; replies appear only under approvals (resources/packs/saas-consulting.json, pam).
- So for Brad: Pam routed the email to Michael, as designed; Michael handed the praise to Kelly's record and the website job to Ryan; no rule anywhere said someone replies.

## Asked again with the design facts (D2, superseded by the owner's answer below)
Question: D2 — R1: Who should offer the reply to an email from a person that isn't a question? Recommendation: A, Pam replies herself, because it matches how you expected Pam to work: she holds the thread and the Sending setting, asks teammates for any facts she needs (already the design), and goes to Michael only when the reply needs another role's work or your decision.
A) Pam replies herself when she can (recommended)
B) Michael asks the relationship owner
C) Pam may ask a teammate to reply

## R1 answer (owner, 2026-12-17)
"well if michael routed to kelly then kelly should have offered a thank you note back"

Mode: SELECTIVE EXPANSION (owner, 2026-12-17).

## Accepted base (R1)
- Michael, handing on outside feedback that came by email (src/main/hive.ts:473), sends it to the record keeper as a request, not information, when no reply has gone out: "offer the reply", with the email's link as written (hive.ts:552 already makes him pass email links). He asks exactly one member: the keeper he hands it to.
- The member's protocol (hive.ts:564) gains: when Michael asks you to offer a reply to outside feedback, write a short one (a thank you for praise; for a complaint, an acknowledgment and the next step, never a refund, credit or date the owner has not set) and send or propose it as your Sending setting allows, with the email's link in "answers" so it goes in the same thread. Then do the record work as today.
- No reply when one already went out in that thread, or the sender is automated.

## Expansion candidates
| ID | Candidate | Evidence | Status |
|---|---|---|---|
| E1 | Offers from outside (partnership, deal, introduction) always reach the owner as a Needs you card, and the relationship owner offers a holding reply | Brad's 8 Dec partner offer went to Ryan as information and was never answered (log 2026-12-08T22-41-01 god to ryan, inform); Abiogenic's offer the same day got a card and a reply (log 2026-12-08T22-59-30) | accepted: D3 answer 2026-12-17 "Add to this plan (recommended)" |

## Answered: E1 (D3)
Question: D3 — E1: Should an offer by email (partnership, deal, introduction) always get a card for you and a holding reply?
A) Add to this plan (recommended)
B) Defer to TODOS.md
C) Skip

## The change (exact, revised after the outside voice)

Both in `src/main/hive.ts`, so every office gets it with no pack update.

1. Member protocol, feedback rule (hive.ts:564), appended: "When you report feedback or an offer that came by email, say whether you replied, will reply, or no one has, and copy the email's link as written."
2. Michael's feedback rule (hive.ts:473), appended: "When a report says no one has replied to an email from a person (praise, a complaint, an offer), ask one member to reply: the member whose role answers that person at their stage (the Contact stage rule: Customer Support for a customer, Sales for a lead or partner), with the email's link as written; when the report has no link, ask the member who read it for one. One reply per email: that member covers every part of it (thanks for praise, the next step for a complaint, for an offer that the owner will come back). A testimonial or other words a teammate passes on from a customer already answered is not a new email: ask for no reply."
3. Member protocol, appended: "When Michael asks you to reply to an email, write a short reply in plain words covering every part of it. Never promise money, a refund, a credit, a date or a yes the owner has not given; when you say the owner will come back, set promises so the follow up is tracked. Send it or propose it as your Sending setting allows." Plus the threading line decided in D4.
4. E1, tied to the rule that already exists: Michael's notice rule (hive.ts:486, a customer or partner waiting makes a card) names an emailed offer explicitly, so the offer card comes from that rule, and rule 2 adds the holding reply. One decision card plus one reply proposal per offer.

Behavior changes (memory highlight-agent-behavior-changes):
| Who | Today | After | Owner sees |
|---|---|---|---|
| Every member | Reports feedback to Michael | Also says whether a reply went out, with the email link | Nothing new |
| Michael | Hands praise or a complaint to the record keeper as information | Also asks the member who answers that person for one reply, only when nobody replied; offer card per hive.ts:486 | A reply proposal (Sending on approval) per unanswered email; a card per offer |
| Answering member | Replies only to questions | Replies to praise, complaints and offers when Michael asks | Thank you and holding reply drafts |

## 0I. Temporal interrogation
- Hour 1: the answering member may not read the mailbox the email came to. A reply threads only from that same mailbox (src/shared/mailProposals.ts:434 approvedThread, ship review 2026-12-09); "answers" from another mailbox neither threads nor shows on the card. Owner decision D4.
- Hour 2: Kelly's testimonial rule (6c1a7f76) asks for a testimonial when praise comes in and the row is due: the thank you and the testimonial ask must not be two emails. Decided: one email; Kelly asks for the testimonial inside the thank you when the row is due (both rules are hers, rule 3 covers every part).
- Hour 3: a praise email that also asks a question: Michael's existing request to answer the question covers it; no second reply (rule 1 "Ask only that one member").
- Hour 6+: tests pin both sentences (ask-teammates-first.test.cjs, contact-stage-rule.test.cjs style).

## Review sections
1. Architecture: two prompt sentences; no code path, store or IPC. Michael stays the router (memory michael-orchestrates); no peer to peer work (hive.ts:562 kept).
2. Errors: the keeper has no mailbox at all: the protocol already says to ask Michael when a tool is missing; the reply then becomes a card. A reply proposed twice (Michael asks twice for the same thread): "skip one you already handed on" (hive.ts:473) covers it.
3. Security: replies go out only under the Sending setting (send-on-approval), no new send path. Promises of money or dates are forbidden in rule 2.
4. Edge cases: praise in a thread the owner already answered (no reply); a complaint from an angry customer (acknowledge, no commitments); an offer from a lead (Sales owns it).
5. Code quality: text only, beside the rules it extends.
6. Tests: pin rules 1 to 4; add Brad's case (praise plus a partner offer, reported by the inbox keeper with no reply) to the existing routing eval test/contact-stage-eval.test.cjs: Michael asks Kelly for one reply and makes one offer card.
7. Cost: per unanswered email from a person, one request from Michael (a card on the board, hive.ts:496) and one reply proposal for the owner on Send on approval.
8. Observability: the reply proposal is a card on Needs you; the hive log shows Michael's request.
9. Deployment: ships with 0.6.6; no migration (instructions are rebuilt at each start).
10. Long term: reversible 5/5. Path: later, the same rule can cover any unanswered email from a person (scope expansion option, not taken).
11. Design: no new screens.

## NOT in scope
- A general "no email from a person goes unanswered" rule (not chosen in mode selection).
- Pam replying herself or members giving each other work (owner chose Michael's hand off; hive.ts:562 kept).

## What already exists
Michael's feedback hand off (hive.ts:473), the member feedback rule (hive.ts:564), the "answers" thread link in the mail tool (md-mail-mcp.cjs:52), the Sending setting.

## Outside voice (Claude Plan subagent, 2026-12-17): 10 findings, VERDICT FINDINGS
| # | Sev | Finding | Disposition |
|---|---|---|---|
| F1 | Critical | answers does not thread across mailboxes (mailProposals.ts:434, 447) | verified; owner decision D4 |
| F2 | Critical | the record keeper is the wrong member (stock Marketing has no email) | verified (pack ryan connections); fixed: rule 2 names the member who answers that person, which is what the owner asked ("kelly should have offered") |
| F3 | High | praise plus an offer got two replies | fixed: one reply per email, covering every part |
| F4 | High | "when we will come back" contradicts no dates; no partner role | fixed: "the owner will come back", promises set; partner goes by the Contact stage rule, When no one fits otherwise |
| F5 | High | Michael cannot see whether a reply went out | fixed: rule 1, the reporter says so |
| F6 | Medium | email link rule misattributed (552 binds members) | fixed: rule 1 and 2 copy the link; ask the reader when missing |
| F7 | Medium | E1 overlaps hive.ts:486 | fixed: rule 4 builds on 486; card count corrected |
| F8 | Medium | a testimonial passed on could trigger another reply | fixed: rule 2 last sentence |
| F9 | Low | wording pins only | fixed: routing eval case |
| F10 | Low | cost understated | fixed: section 7 |

## Answered: D4, threading
Question: D4 — When the member who should reply doesn't read the mailbox the email came to, how should the reply go out? Recommendation: A, the answering member writes it and the inbox keeper sends it in the thread, because the customer sees a real reply in their conversation and no rule about mailboxes changes.
A) Writer drafts, inbox keeper sends in thread (recommended)
B) New email from the writer's mailbox
C) Change the app so it threads across mailboxes

D4 answer (owner, 2026-12-17): "Writer drafts, inbox keeper sends (recommended)".

Rule 3, threading line: "When you read the mailbox the email came to, reply with reply_to; when you may only send from it, propose with answers set to its link. Otherwise send Michael the reply's exact text and the email's link, and he asks the member who reads that mailbox to propose it in that thread."
Rule 2 gains: "When a member sends you a reply's text for a mailbox they cannot send from, ask the member who reads that mailbox to propose it, word for word, as a reply to that email." (precedent: log 2026-12-14T21-04-42 Michael asked Pam to send Ryan's reply to Brad).

## Decision ledger (final)
| ID | Decision | Status |
|---|---|---|
| R1 | The member who answers that person replies to praise, complaints and offers nobody answered | approved (owner) |
| Mode | SELECTIVE EXPANSION | approved (owner) |
| E1 | Emailed offers: a card (hive.ts:486) plus a holding reply | approved (owner, D3) |
| D4 | Writer drafts, inbox keeper sends in the thread | approved (owner) |
| F2 to F10 | Outside voice mechanics | applied under the small mechanics rule |

## Eng review (2026-12-17)

Target: this plan. Report file: this plan.

### Scope Challenge
Proposed changed files: src/main/hive.ts, test/contact-stage-rule.test.cjs, test/contact-stage-eval.test.cjs, CHANGELOG.md, docs/FEATURES.md (5 files, 0 new classes): B skipped. Scope accepted as-is.
What already exists: hive.ts:552 already makes a member put the email's link in any message to Michael about an email it read; hive.ts:486 already makes Michael card a notice with "a customer or partner waiting"; CONTACT_STAGE_RULE (hive.ts:447) already routes each part by stage; teamMemberInstructions (hive.ts:548) and michaelInstructions (hive.ts:462) are exported for evals; test/contact-stage-eval.test.cjs replays Michael's real prompt.
Windows prompt length is not a constraint: Michael's prompt goes by file on Windows (test/hive-windows-prompt.test.cjs:135, 9 pass).

REALITY: premise-table pass 7 claims checked, unverified=0 (threading src/shared/mailProposals.ts:434; Ryan has no email resources/packs/saas-consulting.json; link rule src/main/hive.ts:552; notice rule src/main/hive.ts:486; stage rule src/main/hive.ts:447; Windows file prompt test/hive-windows-prompt.test.cjs:135; eval harness test/contact-stage-eval.test.cjs:38) src/shared/mailProposals.ts:434
REALITY: already-done pass no reply rule on origin/main since 2026-12-08 (git log origin/main -- src/main/hive.ts: 8feb6355 is steering replies, unrelated) src/main/hive.ts:552
REALITY: surface-check pass reply_to, answers, promises are real mail tool fields resources/md-mail-mcp.cjs:38,47,52
REALITY: binding-decisions pass owner R1, E1, D4, D5, D6 and the 2026-11-07 rule (outside praise goes via Michael) kept; no member gives a teammate work src/main/hive.ts:473
REALITY: numbers pass prompt growth about 1,500 characters [estimated] across Michael and member prompts src/main/hive.ts:473
REALITY: deferred-asks pass no linked issue; the owner's one ask (proactive reply) is covered docs/designs/email-reply-ownership.md:3
REALITY: pr-count pass one wave, lands on the running branch with 0.6.6 docs/designs/email-reply-ownership.md:1

Findings (auto decided under the owner's standing rule "plan reviews: decide small choices", 2026-10-27, except E5):
- E1 [INFORMATIONAL] (confidence: 9/10) src/main/hive.ts:552 — rule 1's "copy the email's link" repeats the existing link rule ("put that email's link from your mail read"). Two copies drift. Decided: rule 1 adds only "say whether you replied, will reply, or no one has"; the link comes from 552.
- E2 [INFORMATIONAL] (confidence: 9/10) src/main/hive.ts:486 — rule 4 restated the existing notice rule. Decided, then reverted by O4: an emailed offer is an ask with options, never a notice.
- E3 [INFORMATIONAL] (confidence: 8/10) src/main/hive.ts:473 — Brad's case sends Kelly two messages (feeling news inform and the reply request). Decided: when the member asked to reply is also told the feeling news, send one request holding both.
- E4 [INFORMATIONAL] (confidence: 8/10) src/main/hive.ts:6828 — solo office (no members): SOLO_RULES already make Michael do the work himself with the access he has; no change, a pin asserts rule 2 does not override SOLO_RULES text.
- E5 [CRITICAL] (confidence: 8/10) src/main/hive.ts:447 — with no member whose role answers that person (no Customer Support hired), rule 2 falls to When no one fits, a hire question per thank you. Behavior, asked as D5.

### Section 1 Architecture
Prompt only: two rules in Michael's instructions, two in the member protocol, one list item in the notice rule. No IPC, store or code path. Shape: Michael routes every reply request (the owner's rule that only Michael assigns work, hive.ts:473); the alternative shape (members ask the reader directly) was rejected by the owner in D2.

```
inbox keeper reads email from a person (praise | complaint | offer)
   |  report to Michael: link (552) + "no one replied" (rule 1)
   v
Michael ── feeling news ──> record keeper (existing 473)
   |  no reply yet?  yes -> ask ONE member: who answers that person (447), else the reader (D5)
   |  offer? -> card for the owner (486)
   v
answering member writes one reply covering every part (rule 3)
   |-- reads that mailbox ----------> reply_to, Sending setting
   |-- may only send from it -------> answers = link, Sending setting
   '-- neither ----> text + link to Michael -> Michael asks reader to propose word for word (D4)
```

### Section 2 Code quality
E1, E2 above. No dashes in the new text. Rules keep the house wording ("Sending setting", "When no one fits").

### Section 3 Tests
```
CODE PATHS (prompt rules)                          USER FLOWS
[+] michaelInstructions                            [+] Praise email, nobody replied
  ├── [GAP] rule 2 asks one member to reply           ├── [GAP] [→EVAL] one request to Support, link kept
  ├── [GAP] one reply per email (praise + offer)      ├── [GAP] [→EVAL] praise + offer: one reply, one offer card
  ├── [GAP] already replied -> no request             ├── [GAP] [→EVAL] report says replied: no request
  ├── [GAP] relay: text for another mailbox           └── [GAP] [→EVAL] relay to the reader, word for word
  └── [GAP] 486 lists an emailed offer
[+] teamMemberInstructions
  ├── [GAP] report says whether replied
  └── [GAP] threading line (reply_to / answers / relay)
COVERAGE: 0/10 now; plan covers 10/10 (pins + eval)
```
Tests (test shape decided under the standing rule):
- Pins in test/contact-stage-rule.test.cjs: each new sentence in michaelInstructions and teamMemberInstructions, 486's offer item, and that SOLO_RULES is unchanged. Value: protects=the reply rules reach every prompt; fails_when=a sentence is dropped or reworded away; why_new=no pin covers replies; seam=none; no_claim=model behavior.
- Eval cases 7 to 13 in test/contact-stage-eval.test.cjs, Michael's real prompt, 3 runs each (harness: ask() keeps act; ROSTER gains mailbox and Sending lines; cases 1 to 6 re run, case 1 now expects the one reply from Customer Support): 7 praise plus partner offer, no reply: exactly one reply request, to Customer Support, with the link, and one offer ask with options (not a report); 8 same with "Kelly replied": no reply request; 9 a member's reply text for a mailbox it cannot send from: a request to the reader to propose it word for word; 10 no Customer Support on the roster (a record keeper present): the reply request goes to the member who read the email, saying the owner's rules assign it, and no reply caused When no one fits question; 11 report with no reply status: Michael still asks; 12 Brad's 17 Dec shape (testimonial, yes to the listing, a case study) with no reply: a reply request; 13 a Can send writer's offer reply comes to Michael: it goes on the offer card, no send. Value: protects=Michael actually asks for one reply; fails_when=the routing model reverts to information only; why_new=pins cannot see behavior; seam=none; no_claim=member side drafting.
- Tests to retire: none.

### Section 4 Performance
About 1,000 characters more in each Michael and member prompt [estimated], cached per session. Per unanswered email from a person: one Michael request, one member turn, one relay turn when the writer cannot send from that mailbox. Bounded by incoming personal email, not by schedule.

### Failure modes
| Path | Failure | Covered | Seen by owner |
|---|---|---|---|
| report without "no one replied" | Michael asks anyway, second reply | eval 8 | a duplicate proposal on Needs you (not silent) |
| writer cannot send from that mailbox | new unthreaded email | rule 3, eval 9 | proposal shows no thread (not silent) |
| no member answers that person | reader replies (D5) | eval 10 | a reply proposal (not silent) |
| automated sender | Pam clears it, never reported as feedback | existing Pam rules | none |
No critical silent gaps.

### NOT in scope
App code changes to thread across mailboxes (owner D4 chose the relay).

Worktree parallelization: sequential implementation, no parallelization opportunity.

## Implementation Tasks
Synthesized from this review's findings. Each task derives from a specific finding above.

- [ ] **T1 (P1, human: ~3h / CC: ~20min)** — Michael — reply rules in michaelInstructions
  - Surfaced by: R1, E1, E3, O2, O4 to O7, O12, O13, D5, D6
  - Files: src/main/hive.ts
  - Verify: pins in test/contact-stage-rule.test.cjs
- [ ] **T2 (P1, human: ~2h / CC: ~15min)** — members — report status, reply and relay lines in teamMemberInstructions
  - Surfaced by: rule 1, rule 3, D4, O1, O3, O11, O14
  - Files: src/main/hive.ts
  - Verify: pins in test/contact-stage-rule.test.cjs
- [ ] **T3 (P1, human: ~4h / CC: ~30min)** — tests — pins, harness (act, mailbox lines), eval cases 7 to 13, cases 1 to 6 re run
  - Surfaced by: Section 3, O8, O9
  - Files: test/contact-stage-rule.test.cjs, test/contact-stage-eval.test.cjs
  - Verify: npm test; CONTACT_STAGE_EVAL=1 node --test test/contact-stage-eval.test.cjs
- [ ] **T4 (P2, human: ~30min / CC: ~5min)** — docs — CHANGELOG (Can send members now send thank yous and acknowledgments on their own; offer replies wait for the owner) and FEATURES
  - Surfaced by: O10, D6
  - Files: CHANGELOG.md, docs/FEATURES.md
  - Verify: read
- [ ] **T5 (P2, human: ~1h / CC: ~10min)** — dev office — hand check of the agent behavior (carried from 20261217T233220Z-99429/T6, the testimonial asks)
  - Surfaced by: earlier eng review eval gap
  - Files: none
  - Verify: a praise email to the dev office gets one reply proposal in its thread

Unresolved decisions: none in this review.

### Completion summary
- Step 0: Scope Challenge — scope accepted as-is
- Reality rows: 7/7 applicable rows emitted, 0 unverified premises
- Architecture Review: 2 issues found (E3, E5)
- Code Quality Review: 2 issues found (E1, E2)
- Test Review: diagram produced, 10 gaps identified (cases grew to 13 after the outside voice)
- Performance Review: 0 issues found
- NOT in scope: written
- What already exists: written
- TODOS.md updates: 0 items proposed to user
- Failure modes: 0 critical gaps flagged
- Unresolved decisions: 0 in this review
- Outside voice: native Claude Plan subagent, completed (Codex unused: owner rule, adversarial DeepSeek only), 14 findings, all resolved
- Parallelization: 1 lane, 0 parallel / 1 sequential
- Lake Score: 2/2 (D5, D6 picked the complete option)

### Decision ledger (eng)

#### R5: who replies when no member's role answers that person
Finding: E5, CRITICAL, 8/10, src/main/hive.ts:447, in-host review
Plan baseline: rule 2 asks the member whose role answers that person; otherwise CONTACT_STAGE_RULE's When no one fits
Runtime evidence: When no one fits puts a hire question on Needs you (hive.ts:479)
Comparison grid:
| Choice | Current | A | B |
|---|---|---|---|
| R5 fallback | When no one fits card | the member who read the email writes the reply | When no one fits card |
Question D5: see currentDecision
Header: No answerer
Options:
A) The reader replies (recommended)
The member who read the email writes the reply (the inbox keeper), under its Sending setting; a hire question comes only from the existing rules, never per email. Effort S, risk low.
B) Ask me to hire
Keep When no one fits: each such email puts a hire or assign question on Needs you. Effort S, risk low.
State: approved
Actual answer: A) The reader replies (recommended), owner D5 2026-12-17
Accepted scope: rule 2 adds: when no member's role answers that person, ask the member who read the email to reply; eval case 10 asserts the request goes to the reader and no When no one fits question is raised.

### Outside voice (Claude Plan subagent, eng phase): 14 findings, VERDICT FINDINGS
Verified by the parent: O1 (mailProposals.ts:685 "propose is refused" under Can send; mail.ts:2381 send threads only by reply_to), O4 (hive.ts:493 a notice becomes a done report card).
| # | Sev | Finding | Disposition (small choices rule unless noted) |
|---|---|---|---|
| O1 | Critical | rule 3 and the relay assume Send on approval | fixed: every reply goes "send, propose or draft as your Sending setting allows"; a writer that cannot thread from that mailbox (only sends from it under Can send or Draft only, or not at all) goes to the relay; the reader relays under its own Sending setting |
| O2 | High | rule 2 fires only on "no one replied" | fixed: Michael asks unless the report says a reply went out or is being written; eval case 11, report with no status |
| O3 | High | relay loses promises and the outcome | fixed: the relay carries the promises lines; the reader tells Michael the outcome, who tells the writer. The plan notes the owner can give the writer Send only on that mailbox (mail.ts:1769) to skip the relay |
| O4 | High | E2 turned an offer into a notice | fixed: an emailed offer is an ask with options on Needs you, never a notice; eval 7 asserts a non report entry; E2 reverted |
| O5 | High | rule 2's exclusion could cover Brad's own email | fixed: exclusion only for words already quoted from an email the office replied to; eval case 12 shaped like Brad's 17 Dec reply |
| O6 | High | no tie break for one person with two roles | fixed: order is current relationship first (a customer before a lead or partner), then PROSPECT_ROUTING_RULE (Sales, else Marketing), then the reader (D5); eval 1 updated to expect the reply from Customer Support |
| O7 | Medium | Pam bounces a D5 request | fixed: Michael's D5 request says the owner's rules assign it (hive.ts:554 exception); eval 10 checks the wording |
| O8 | Medium | eval 10 fixture raises a record hire question | fixed: fixture keeps a record keeper; assert only on reply caused asks |
| O9 | Medium | harness drops act, has no mailbox data; old cases say "No reply sent" | fixed: ask() keeps act; ROSTER gains mailbox and Sending lines as agentAccess.ts writes them; cases 1 to 6 re run and adjusted |
| O10 | Medium | under Can send replies go out unseen | owner D6: offer replies wait for the owner via the offer card; thanks follow Sending; the CHANGELOG says Can send members now send thank yous and acknowledgments on their own |
| O11 | Medium | "say whether you replied" not reliable; "will reply" self assigns | fixed: check the thread and Sent before reporting; a member whose role answers that person replies straight away from its own mailbox and says so |
| O12 | Medium | card count low | fixed: Michael folds the reply's promise into the offer card; section 7 counts request, decision, proposal |
| O13 | Low | thank you ping pong | fixed: a reply to our own thank you that asks nothing gets no reply |
| O14 | Low | relay rewritten or stopped by rule 13; tautological SOLO pin | fixed: relay says "word for word, not a new reply"; rule 13 stops still go to Michael (no deadlock); SOLO pin compares against a text snapshot |

#### R6: replies under Can send
Finding: O10, Medium, 8/10, src/shared/mailProposals.ts:685, outside voice
Plan baseline: replies follow each member's Sending setting
Runtime evidence: Can send sends at once, nothing on Needs you
Comparison grid:
| Choice | Current | A | B |
|---|---|---|---|
| R6 offer reply under Can send | goes out at once | proposed for the owner even under Can send | goes out at once |
| thank you, acknowledgment under Can send | goes out at once | goes out at once | goes out at once |
State: approved
Actual answer: A) Offer replies wait for me (recommended), owner D6 2026-12-17
Accepted scope: thank yous and acknowledgments follow each member's Sending setting; the reply to an offer never goes out before the owner answers the offer. Mechanism (correction to the option's "one sentence": Can send refuses propose in code, mail.ts:1749, so a few prompt sentences, still no code): under Can send the writer sends Michael the reply's text instead of sending it; Michael puts it on the offer's ask card as the reply that goes with the owner's answer; after the answer Michael asks the writer to send it (or a changed version). Under Send on approval or Draft only the writer proposes or drafts as usual. Eval case 13: a Can send writer's offer reply reaches the offer card and is not sent.

Approval readiness: PASS (R1, E1 (D3), D4 owner answers in the CEO ledger; R5 owner D5; R6 owner D6; E1, E3, E4 and O1 to O9, O11 to O14 under the standing small choices rule 2026-10-27)

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | 1 proposal, 1 accepted, 0 deferred |
| Outside Review | native Claude Plan subagent (CEO and eng) | Independent 2nd opinion | 2 | completed in host (Codex unavailable by owner rule) | 10 + 14 findings, all resolved |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 1 | ISSUES OPEN (mapped to tasks) | 14 issues, 0 critical gaps |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | not needed (prompt only) | none |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | not needed | none |

- **OUTSIDE COVERAGE:** native Claude Plan subagent for the CEO phase (10 findings) and the eng phase (14 findings), both completed; no external provider ran (owner rule: Codex only for the adversarial DeepSeek pass).
- **VERDICT:** CEO CLEARED; eng review has issues open, all mapped to T1 to T5, no unresolved decisions; ready to implement.

NO UNRESOLVED DECISIONS
