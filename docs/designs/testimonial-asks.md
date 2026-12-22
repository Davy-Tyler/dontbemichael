# Asking customers who are not unhappy for a testimonial

Status: CEO review in progress (2026-12-17). Not built.
Builds on: `docs/designs/referenceable-customers.md` (decisions 1 to 6, 2026-11-06).

## The owner's ask

"A customer success agent should always look for customers who are not unhappy and ask for a testimonial." (owner, 2026-12-17)

This settles the open proposal in referenceable-customers.md decision 3 ("Marketing may suggest asking the customer for one"): asking is wanted, and it is a standing job, not a suggestion.

## What exists today (audit)

| Fact | Receipt |
|---|---|
| No pack has a Customer Success role. Every industry pack has Customer Support (front line for customers: questions and complaints). Only the saas consulting and home services cards keep a log of each request; the others work from mail. | `resources/packs/*.json`, agent `kelly` |
| How Support's replies leave differs by pack: saas consulting sends as the Sending setting allows (send, propose for approval, or draft); the other four cards draft every reply. Asks leave the same way as that card's replies. | `src/shared/workStyleUpdates.ts` `kelly-sending-2026-10` (`packs: ['saas-consulting']`), the other cards' `does` (card wording only: what limits sending is each member's Sending setting, `src/shared/mailboxes.ts:420`, so a member set to send sends asks directly; eng review O6) |
| Marketing keeps the list of customers the office may reference, quotes only a customer's exact words, and asks teammates in contact with a customer for praise before naming them. | `resources/packs/saas-consulting.json` ryan `workStyle` |
| Testimonials are Marketing's job to keep; a customer agreeing to be named or giving a testimonial is positive sentiment; "please don't name us" is negative and holds until the customer or owner says otherwise. | `docs/designs/referenceable-customers.md` decision 2 |
| Unhappy (firm rules): an open issue or escalation, a complaint, a refund or dispute, an angry review, a threat to leave, "please don't name us". | `docs/designs/referenceable-customers.md` decision 4 |
| Members already report customer feeling to Michael (decision 2 triggers): the first clear positive or negative feeling, a flip, an open issue, "please don't name us", a customer leaving. Michael hands it to the role that keeps that record, routing by each member's role description. | `src/main/hive.ts:564`, `src/main/hive.ts:473` (built 562c3f02, 2026-11-07) |
| Existing offices get a changed pack card through the Work style update card on Ask me: "Use it" works the new duty into the member's job and adds the card's starter jobs, but keeps the member's own role line (`src/renderer/src/shell/workStyleOffers.ts:60-62`), so a routing change in the pack never reaches an existing member by itself; "Keep mine" keeps everything. | `src/shared/workStyleUpdates.ts:1-60` |
| Starter jobs are pack schedules seeded per hired card. | `src/renderer/src/shell/seedStarterJobs.ts`, `resources/packs/*.json` `starterMissions` |
| Records follow roles: a standing job is a line in the Work style of the role that fits it; gaps go to the owner as a hire or a role extension (supersedes decision 5's duty moves). | owner 2026-11-07 |
| Outside feedback (praise, complaints) goes to Michael, who hands it to the keeper. | owner 2026-11-07 |
| Pack updates reach existing offices as a merge card showing the exact added lines. | owner 2026-11-07 |

## Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| D1 who (owner) | Which role holds the job. No Customer Success role exists. | Customer Support's Work style, every pack | B: new Customer Success card; C: Marketing (declined) | approved | Owner chose A, 2026-12-17: the job goes in Customer Support's Work style in every pack. |
| D2 when (owner) | "Always look": at good moments, on a schedule, or both. | Both: at good moments, plus a weekly look (Friday morning, a pack starter schedule the owner can change) | B: moments only; C: weekly only (declined) | approved | Owner chose A, 2026-12-17. |
| E1 hand off (owner) | A testimonial reaches Marketing's list. | Support tells Michael the exact words, where and when, and the agreed uses; Michael hands them to the list keeper | defer; skip (declined) | approved | Owner chose Add, 2026-12-17. |
| E2 permission (owner) | Ask for uses in the same email. | One email asks for a few words and which uses are fine: name, logo, the quote on the website or social posts | words only (declined) | approved | Owner chose Ask both at once, 2026-12-17. |
| E3 record (owner) | Where the cadence state lives. | Support keeps `Testimonial asks.csv` in its own folder | memory only (declined) | approved | Owner chose Keep a file, 2026-12-17. |
| E4 mood news (owner) | Complaints other members see pause the ask. | Support's routing line in five packs names the asks, and Michael's hand off rule gains one line: feeling news also goes to any member whose role acts on customer feeling | Support asks teammates first; own log only (declined). Asked twice: first on a wrong premise ("never built"), then on a mechanism the spec review showed would not work (summary is not what Michael routes by, and he hands each report to one keeper) | approved | Owner chose Route mood news to Support, 2026-12-17; then Change Michael's rule, 2026-12-17. |
| D4 pro services (owner) | Licensed professions may limit testimonials. | Same ask in pro services; using a testimonial still goes through Michael, as that pack's confidentiality rule already says | Michael approves each ask; leave pro services out (declined) | approved | Owner chose Same, publishing stays gated, 2026-12-17. |
| D5 first run (owner) | The existing customer base on the first weekly look. | The Testimonial asks job adds past customers, most recent first, and asks at most 10 never asked customers a week; good moment asks don't count | ask everyone at once; new customers only (declined) | approved | Owner chose Spread out, 10 a week, 2026-12-17. |
| D6 no keeper (owner) | A testimonial in an office with no reference list keeper. | Michael's existing When no one fits rule asks the owner once who keeps it; Support holds the words in its asks file until a teammate keeps the list | Support keeps it by pack text (declined) | approved | Owner chose Ask me once, 2026-12-17. |
| D7 silent customers (owner) | Monthly re-asks to customers who never answer. | After 3 asks with no reply the row stops (why: no answer); a later thank you or praise reopens it once | monthly forever; every 6 months after 3 (declined) | approved | Owner chose Stop after 3 unanswered, 2026-12-17, after the outside voice showed re-ask volume had no ceiling. |
| D3 how often per customer (owner) | Asking the same customer again. | Ask once, then again every month while the customer is not frustrated and has no open issue. Paused while they are unhappy or running into issues. Stopped for good when they say they do not want to, or when they give a testimonial (done). | A once plus one retry; B once ever; C every 6 months (declined) | approved | Owner's own answer, 2026-12-17 (custom, replaces all three options). |


## Mode

SELECTIVE EXPANSION (owner, 2026-12-17). Base: D1 to D7. Accepted: E1 to E4.

## Accepted spec

### Who and when

- Customer Support (pack card `kelly`) in all five industry packs holds the job (D1). Offices that never hired Support get nothing new.
- Support asks at good moments as they happen (a thank you, praise, an issue that closed well), but only when that customer's row is new or due, and in a weekly job (D2): a new starter job, "Testimonial asks", Friday 10:00, which the owner sees and can change in Schedules.
- First run and backlog (D5): the job adds customers served before with no row, most recent first, and asks at most 10 never asked customers a week. Good moment asks don't count toward the 10.

### Who counts as not unhappy

- Customers the office has served or sold to (from Support's log, where the card keeps one, and its mail). Leads and one time enquiries that never bought do not count.
- The firm rules already in the office (referenceable-customers.md decision 4, `src/main/hive.ts:564`): a customer is unhappy while they have an open issue or escalation, or after a complaint, refund, dispute, angry review or threat to leave, until they are content again. Anyone else counts, including customers with no clear feeling yet (the owner said "not unhappy", not "happy").

### The ask (E2)

- One email asks for a few words in the customer's own voice and which uses are fine: their name, their logo, and the quote on the website or in social posts.
- It leaves the same way as that card's other replies: as the Sending setting allows in saas consulting, as a draft in the other four packs. No change to sending.

### Cadence (D3, E3)

- Support keeps `Testimonial asks.csv` in its own folder: one row per customer with last asked, next due, status (asking, paused, stopped, done), why, and source.
- Ask once, then again each month while the customer is not unhappy.
- No answer is not a no: the ask repeats next month while the customer is not unhappy, up to 3 asks with no reply; then the row stops (why: no answer), and a later thank you or praise from them reopens it once (D7).
- An ask counts only once it is sent. Where the card drafts replies, the row is "drafted" until Support sees the ask in sent mail; while a draft or an ask awaiting approval waits, Support writes no other ask to that customer.
- Rows added by the backlog but not yet asked are "new"; the weekly job picks the most recent new rows, up to 10.
- Paused while the customer is unhappy or has an open issue. The weekly job checks paused rows against Support's log and mail and resumes a customer who is no longer unhappy, so a pause never depends on someone remembering to report good news. When another teammate's report paused the row, Support asks that teammate each month whether it is settled (the one check rule) and resumes on their answer.
- Stopped when the customer says they do not want to give one, asks not to be named (until they or the owner say otherwise), or leaves. Done when they give one. Neither is asked again.
- A history file sits beside the record, one entry per row change, as the office rule for kept records already requires (`src/main/hive.ts:570`).
- Home services: the card already drafts a review request after each job. The review request goes first; a customer is not asked for a testimonial in the same week as a review request.
- Pro services (D4): asked the same way; the ask and the record never mention the client's matter, because confidentiality is a professional duty.

### Hand off (E1, E4)

- When a customer gives a testimonial, Support tells Michael the exact words, where and when they came, and the uses they agreed to; Michael hands them to whoever keeps the list of customers the office may reference (Marketing). This is the existing outside feedback route. Most offices have no Marketing member (it is a default pick only in restaurant food). There, Michael's existing When no one fits rule (`src/main/hive.ts:473`, `:479`) asks the owner once who should keep the list (D6); Support holds the words and agreed uses in its asks file until a teammate keeps the list. When the owner names a keeper, Michael tells Support, which sends that teammate copies of the held rows and keeps its own file, since the file also holds the cadence; this is not a record move. If the owner says to drop it, Support keeps holding the words and Michael asks nothing more.
- One card per office rests on Michael remembering the owner's answer in his memory notes, as his rules already allow (`src/main/hive.ts` When no one fits). If that memory is lost, the owner may be asked again; accepted as a known limit.
- Michael routes by each member's routing line (`src/shared/teamPlan.ts:150`) and hands a feeling report to the one member who keeps that record (`src/main/hive.ts:473`). So E4 needs two edits: Support's routing line names the asks, and Michael's rule gains one sentence (below). Then a complaint Sales saw reaches Support, which pauses that customer. Michael never hands Support's own report back to it.
- Using a testimonial in public stays as today: Marketing's cards, and in pro services Michael's approval, decide that. Support never publishes.

### Changes

| Where | Change |
|---|---|
| `resources/packs/{home-services,pro-services,restaurant-food,retail-shop,saas-consulting}.json`, agent `kelly` | `routing`: the sentence below, inserted right after the first sentence; `does`: one line at the end; `workStyle`: the paragraph as a new line at the end of "How to work", and in home and pro services their extra sentence as the line after it. `summary` unchanged |
| same packs, top level `starterMissions` | `{ "agentId": "kelly", "title": "Testimonial asks", "schedule": "fri 10:00", "focus": <below> }` |
| `src/main/hive.ts:473` (Michael's rules) | one sentence after "and skip one you already handed on." |
| (each of the four entries) | `routing`: the routing sentence, with "customer feeling news" unswapped |
| `src/shared/workStyleUpdates.ts`, `src/renderer/src/components/WorkStyleUpdateCards.tsx` | `WorkStyleUpdate` gains an optional `routing` line and `WorkStyleOffer` carries the pending updates' lines. A pure shared function `withUpdateRouting(result, ownRoleLine, lines)` sets `handles` to `appendOnce(result.handles ?? ownRoleLine, line)` for each line; the card applies it to the result `analyze` returns, so the kept result, the preview and "Use it" all use one value and the owner sees it as a marked role line change (eng review F1, O2). A rewrite that leaves the role line alone (`handles` null, `src/shared/jobChange.ts:73`) still gets the line. The member's own role line otherwise stays, as today. Then four newest first entries for card `kelly`, all `whyKey: askMe.workStyleWhy.testimonialAsks`, because one entry carries one fixed duty string and only the name is swapped: `kelly-testimonial-asks-pro-2026-12` (`packs: ['pro-services']`, the client paragraph plus the pro services line), `kelly-testimonial-asks-home-2026-12` (`packs: ['home-services']`, the paragraph plus the home services line), `kelly-testimonial-asks-food-2026-12` (`packs: ['restaurant-food']`, the guest paragraph), `kelly-testimonial-asks-2026-12` (`packs: ['retail-shop','saas-consulting']`, the customer paragraph) |
| `src/renderer/src/i18n/locales/en.json` | `askMe.workStyleWhy.testimonialAsks` |
| tests | each pack's Support card carries the paragraph, the routing sentence and the starter job, and the pack still validates; the update entry exists, matches `kelly` in every pack and is newest first; Michael's prompt has the sentence; no dash or agent name (other than Michael) in any new text |
| `docs/designs/referenceable-customers.md` | decision 3's open proposal points here as decided |
| `CHANGELOG.md`, `docs/FEATURES.md` | one line each |

### Exact text

Word swap: pro services uses client(s) and restaurant food uses guest(s) wherever the text below says customer(s); home services, retail shop and saas consulting keep customer(s). Two phrases are never swapped: "customer feeling news" (Michael matches on it) and "the list of customers the office may reference" (Marketing's cards say customers in every pack).

Work style paragraph (and the update `duty`):

> Ask customers who are not unhappy for a testimonial: when a thank you, praise or an issue that closed well comes in and their row is new or due, and in the Testimonial asks job. Ask only customers the office has served, never leads. Ask for a few words in their own voice and which uses are fine: their name, their logo, the quote on the website or in social posts. Keep Testimonial asks.csv in your folder (status new, drafted, asking, paused, stopped or done; times asked; last asked; next due; why; source, naming the teammate when their report paused it) with a history file beside it. An ask counts once sent; while one waits as a draft or for approval, write no other. Ask monthly while they are not unhappy; after 3 asks with no reply, stop, and reopen once if they later thank or praise the office. Pause while they are unhappy or have an open issue; a pause from a teammate's report ends only when that teammate says it is settled, so ask them monthly. Stop when they say no, leave, or ask not to be named, until they or the owner say otherwise. Mark the row done when they give one. Send Michael their exact words, where and when they came, the uses they agreed to and the file's path, and keep them in your file until a teammate keeps the list of customers the office may reference; then send that teammate copies.

Home services, the line after it (also in its update duty):

> After a job, the review request goes first: do not ask the same customer for a testimonial in the same week.

Pro services, the line after it (also in its update duty):

> Never mention the client's matter in the ask or the record, because confidentiality is a professional duty.

`does` line:

> Ask customers who are not unhappy for a testimonial each month until they give one or say no

Routing sentence, after the first sentence:

> Acts on customer feeling news: asks customers who are not unhappy for testimonials and keeps who was asked.

Starter job focus (title "Testimonial asks", schedule "fri 10:00"):

> Go through Testimonial asks.csv, your mail and sent mail, and your log if you keep one, and ask the teammate who keeps the customer list who was served lately. Ask each customer whose row is due and who is not unhappy. Resume rows you paused from your own mail when that is settled, and ask the teammate behind any other pause. Add served customers who have no row as new, most recent first, and ask at most 10 new rows this week; asks at a good moment do not count toward the 10.

Michael's sentence, after "and skip one you already handed on." at `src/main/hive.ts:473`:

> Also hand a customer's feeling news to any member, other than the one who reported it, whose role description says it acts on customer feeling news; that does not make them the keeper of any record.

Locale line `askMe.workStyleWhy.testimonialAsks`:

> Content customers were rarely asked for a testimonial, so the office had few in their own words. Customer Support now asks customers who are not unhappy for one each month.

(Build, 2026-12-17: a cause sentence first, as every update reason has; `test/work-style-update-card.test.cjs:137`.)

### Known limits (decided, small mechanics)

- An office that picks "Keep mine" on the update card can still see "Testimonial asks" offered as a paused suggestion in Schedules, as every card's starter jobs are; it only runs if the owner turns it on.
- A customer feeling report reaches Support only after this ships; customers already unhappy before then are known only from Support's log and mail.
- The overlap check for a later hire reads only the first 1200 characters of a Work style (`src/shared/hireTemplates.ts:546`), so it will not see this paragraph. That limit already cuts the saas Support card today; not changed here.

### Agent behavior changes (listed for the owner at ship)

| Who | Rule today | Proposed | What the owner sees |
|---|---|---|---|
| Customer Support | Answers customers who write in; in home services also drafts quote reminders and review requests | Also writes to customers who are not unhappy, asking for a testimonial, at good moments and weekly, monthly per customer until done, declined, asked not to be named, or gone | Ask emails under the Sending setting; a new Friday job in Schedules |
| Customer Support | No record of asks | Keeps `Testimonial asks.csv` and its history file; asks at most 10 never asked customers a week | Files in Support's folder |
| Michael | Hands each customer feeling report to the one member who keeps that record (Marketing's list) | Also hands it to any other member whose role acts on customer feeling news (Support, after this change), in every office | Nothing new on screen |
| Michael | Unchanged rule, newly triggered | In an office with no reference list keeper, the first testimonial meets his existing When no one fits rule | A Needs you card at the first testimonial: who keeps them (D6); not repeated while Michael remembers the answer |

## Review sections (CEO review, 2026-12-17)

Current scope: SELECTIVE EXPANSION. Accepted: D1 to D6, E1 to E4 (ledger above). Deferred: none. Rejected: the declined options in each ledger row. Pending: none.

### 1. Architecture

```
  customer mail ──> Customer Support ──(good moment, row new or due)──> ask email
        │                │  ▲                                (Sending setting / draft)
        │                │  │ weekly "Testimonial asks" job (fri 10:00, starter job)
        │                ▼  │
        │        Testimonial asks.csv + history file (Support's folder)
        │                │
        │     testimonial given ──> Michael ──> reference list keeper (Marketing)
        │                                  └─> none: When no one fits, owner once (D6)
        ▼
  other member sees a complaint ──> Michael ──> record keeper (today)
                                            └─> any OTHER member that "acts on customer feeling news" (new sentence) ──> Support pauses the row
```

Asks record, one row per customer:

```
  (no row) ──add──> new ──ask written──> drafted ──seen in sent mail──> asking ──no answer, 1 month, under 3──> asking (ask again)
  asking ──3 asks, no reply──> stopped (no answer; reopens once on later praise)
                     │  ▲
        unhappy /    │  │ no longer unhappy (weekly job rechecks)
        open issue   ▼  │
                    paused
  asking|paused ──says no / leaves / do not name us──> stopped   (no further asks; "do not name us" lifts only if customer or owner says so)
  asking ──gives a testimonial──> done                            (no further asks)
  stopped|done ──> asking : impossible unless the customer brings it up or the owner says so
```

- New coupling: Michael's sentence matches a phrase ("acts on customer feeling news") in a routing line, not a role name, so a later Customer Success card or any role can opt in by its routing line. Justified; it is the one generic hook in the change.
- Single point of failure: Michael's memory of the D6 answer (known limit, stated). Support's CSV (if lost, Support rebuilds rows from its mail; the worst case is one repeat ask).
- Scale: first asks are capped at 10 new rows a week plus good moments; re-asks stop after 3 unanswered (D7), so each customer gets at most 3 asks without a reply. The CSV grows one row per customer served (hundreds, not millions).
- Rollback: remove the four update entries and revert the pack text and Michael's sentence; offices that already accepted the update keep the duty until the owner edits that member's job. Reversibility 3 of 5.
- Value test: the CSV is consumed by the weekly job (cadence) and by the owner; the history file is the existing office rule for kept records. No artifact about the work is added.

No issues found beyond those already decided.

### 2. Error and rescue map

| Codepath or step | What can go wrong | Handled | Owner sees |
|---|---|---|---|
| Pack load (`officePack.ts`) | New starter job or text fails validation (cap, schedule string) | Test: every pack still validates, caps checked | Nothing (caught before ship) |
| Work style update match | An entry does not match its packs, or two entries match one card | Test: each pack's `kelly` gets exactly its entry | Nothing |
| Ask email | Send fails or mailbox disconnected | Existing reply path and mail errors; no new path | Same as any reply |
| Testimonial hand off | No keeper | D6: When no one fits card once | One Needs you card |
| Michael forgets the D6 answer | Asked again | Known limit | A repeat card |
| CSV missing or unreadable | Lost cadence state | Support rebuilds rows from mail; at worst one repeat ask | Nothing, or one extra ask |
| Customer reply unclear ("maybe later", "stop emailing me") | Misread as yes or no | Plan text: no answer is not a no; "stop emailing" is a no (Support judges unclear replies, as the outside feedback rule already says) | Nothing |

No silent failure introduced: every new step is agent text whose outcome is a visible email, draft, file row or Needs you card.

### 3. Security and threat model

| Threat | Likelihood | Impact | Mitigated |
|---|---|---|---|
| Mass unsolicited email hurts the sender's reputation | Med | Med | Yes: at most 10 new rows asked a week, at most 3 unanswered asks per customer (D7), stop on no; four packs draft, saas follows the owner's Sending setting |
| Customer text steers Support (prompt injection in a reply) | Low | Low | Existing outside text screening flags to Michael; Support only records words and agreed uses |
| A quote is invented or reworded | Low | Med | Paragraph says "their exact words"; Marketing's existing rule quotes only exact words |
| Confidential client matter leaks in pro services | Low | High | Pro services line: never mention the matter in the ask or the record; publishing gated by Michael |
| Naming a customer who said "do not name us" | Low | Med | Stop rule plus Marketing's existing list rule |

Customer names and emails in the CSV stay in Support's local folder, like its log. No new endpoint, credential or outside service.

### 4. Data flow and interaction edge cases

| Interaction | Edge case | Handled | How |
|---|---|---|---|
| Good moment ask | Customer asked last week | Yes | Only when the row is new or due |
| Weekly job and a good moment in the same week | Double ask | Yes | Row's next due set by whichever asked first |
| Home services review request | Two asks after one job | Yes | Review first; no testimonial ask that week |
| First run | Hundreds of past customers | Yes | D5 cap, most recent first |
| Customer gives a testimonial but limits uses | Partial consent | Yes | Record the uses they agreed to |
| Customer later withdraws ("do not name us") after done | Testimonial already with Marketing | Yes | Existing outside feedback rule routes it to the list keeper |
| Two Support members in one office | Each keeps its own CSV and may ask the same customer | No | Known limit: rare (a second Support hire); each member only asks customers in its own mail |
| No mail connected | Nothing to read | Yes | Job finds no customers; nothing is asked |
| Ask left as an unsent draft | Counted as asked, drafts pile up | Yes | Row stays drafted; no second draft until it is sent |
| Customer paused by a teammate's report, no later message | Pause never ends | Yes | Support asks that teammate monthly |
| Customer silent for months | Asked forever | Yes | Stops after 3 unanswered (D7) |
| Backlog rows not yet asked | No status | Yes | Status new; job picks the most recent 10 |

Async ordering: the only shared state is the CSV, written by one member; Support's turns run one at a time, so no ordering hazard.

### 5. Code quality

- Text only plus four update entries, one prompt sentence and one locale line. Fits the existing pack and update patterns (`workStyleUpdates.ts` entries, `starterMissions`).
- Duplication: the paragraph appears in five packs and four update entries. Guard: a test asserts each update entry's duty equals that pack card's added text exactly, so they cannot drift.
- No new branches in code.

### 6. Tests

| New thing | Test (unit) | Happy | Failure or edge | no_claim |
|---|---|---|---|---|
| Support card text, five packs | `test/packs.test.cjs` (extend) | Each `kelly` has the paragraph with its word, the routing sentence after the first sentence, the does line, the extra line in home and pro services | Pack still validates; routing under 500, Work style under 3000; no dash; no agent name but Michael; "customer feeling news" and "list of customers the office may reference" unswapped | That agents follow the text (agent behavior, unit only) |
| Starter job | same | One "Testimonial asks", `fri 10:00`, `agentId: kelly`, focus under 600, in each of the five packs | Schedule parses with each pack's office hours | none beyond protects |
| Routing on the card | `test/work-style-update-card.test.cjs` (extend, `withUpdateRouting` loaded with `loadTs`) | null `handles` gets the line on the member's own role line; a rewritten line gets it appended; a line already holding it is unchanged; a `kelly` offer carries its routing line | The three cases, plus the card calls `withUpdateRouting` on the analyze result | That Michael then routes to Support (agent behavior); a rewrite that says the same in other words still gets the sentence once more (O2, accepted limit) |
| Duty length | `test/work-style-update-card.test.cjs` (extend) | Every `WORK_STYLE_UPDATES` duty, after the name swap, is at most 1500 characters (`CHANGE_MAX`, `src/main/workStyleConvert.ts:190`) | Fails when a duty would be cut before the rewrite | That the rewrite keeps every line (agent behavior) |
| Update entries | `test/work-style-update-card.test.cjs` (extend) | Four entries, newest first, each matching only its packs | A `kelly` from each pack gets exactly one offer whose duty equals the pack text; a non `kelly` card gets none | Owner's choice on the card |
| Michael's sentence | `test/ask-teammates-first.test.cjs` or a new prompt test | Sentence present right after "and skip one you already handed on." | Says "other than the one who reported it" | That Michael routes correctly (agent behavior) |
| Locale | locale key test (existing pattern) | Key exists in en.json | No dash | none beyond protects |

Agent behavior (cadence, pauses, hand off) is checked by hand in the dev office after build: hire Support from a pack, give it a mailbox with a thank you, confirm a draft ask and a CSV row. Flakiness: none (no time or network in unit tests).

### 7. Performance

The weekly job reads Support's mail and one CSV; bounded by the mailbox size Support already reads. No new calls, caches or connections.

### 8. Observability

- Working: rows in `Testimonial asks.csv`, ask drafts or sent mail, testimonials arriving on Marketing's list, the Friday job's run in Schedules.
- Broken: the job's run shows no change for weeks while customers write thanks; the owner can open the CSV. No new app telemetry, because the work is agent behavior, not app code paths.

### 9. Deployment and rollout

No migration and no flag. New offices get it from the pack at hire; existing offices see one Work style update card per Support member and choose. Old and new versions can run side by side (text only). Rollback as in section 1. After ship: in the dev office, accept the card for a Support member and check the routing line, the Work style and the new schedule.

### 10. Long term trajectory

- Debt: four update entries join the registry (existing pattern). Path dependency is low.
- Next: a Customer Success card could take this duty over by carrying the routing phrase; Michael's sentence already supports it.
- Retrospective on cherry picks: E3 (the record) is load bearing for D3's monthly cadence; E4 is what makes other members' complaints count. Both right.

### 11. Design and UX

SKIPPED (no UI scope): the only visible change is a new update card reason line and a new schedule, both in existing UI.

### Outside voice

Codex was ready, but by the owner's standing rule Codex runs only the adversarial pass, so the outside challenge ran as a native Claude reviewer (native fallback; no completed external review). It found 9 issues:

| # | Finding | Disposition |
|---|---|---|
| 1 | High: "Use it" keeps the member's own role line, so the routing sentence never reaches existing offices and E4 fails silently (`src/renderer/src/shell/workStyleOffers.ts:60-62`, verified) | Fixed under E4: update entries carry a `routing` line that "Use it" appends once; test added |
| 2 | High: re-asks to silent customers had no ceiling | D7, owner: stop after 3 unanswered |
| 3 | High: an unsent draft counted as an ask | Fixed: status drafted until seen in sent mail; one draft at a time |
| 4 | Medium: the record hand over would rename Support's file and lose the cadence | Fixed: send copies, keep the file |
| 5 | Medium: customers judged only from inbound mail | Fixed: the job also asks the customer list keeper who was served (one check rule) |
| 6 | Medium: no status for added but not asked rows | Fixed: status new |
| 7 | Medium: a pause from another member's report may never end | Fixed: Support asks that teammate monthly |
| 8 | Low: the routing sentence may make Michael treat Support as the reference list keeper | Fixed: Michael's sentence adds "that does not make them the keeper of any record" |
| 9 | Low: home services keeps no log | Rejected: its Work style says "Log each request and where it stands." (`resources/packs/home-services.json`, agent `kelly`) |

Approval readiness: PASS. Checked rows and answers: D1 (Customer Support), D2 (Both), D3 (owner's own rule), D4 (Same, publishing stays gated), D5 (Spread out, 10 a week), D6 (Ask me once), D7 (Stop after 3 unanswered), E1 (Add), E2 (Ask both at once), E3 (Keep a file), E4 (Route mood news to Support; Change Michael's rule); scope documents approved 2026-12-17. Fixes applied without a new question are mechanisms required by those answers (E4's routing on Use it, D3's "asked" meaning sent, D6's copies) or corrections of plan claims. Eng review (2026-12-17): no new owner decision; F1, F2, O1 to O6 are mechanics under D1, E4, D6 and the pack update rule, decided under the owner's rule on small mechanics. Approval readiness: PASS.

## Reality

REALITY: premise-table pass 9 audit claims each carry a file receipt, unverified=0; two corrected after review (log only in two packs, "Use it" keeps the role line) src/renderer/src/shell/workStyleOffers.ts:60
REALITY: already-done pass no testimonial work on origin/main or the running branch since 2026-11-06 (git log --grep testimonial empty); last pack change 07f92743 is prospect routing docs/designs/referenceable-customers.md:1
REALITY: surface-check pass schedule "fri 10:00" parses with the fixed day form src/shared/starterJobs.ts:26
REALITY: binding-decisions pass decision search has no testimonial rows; plan keeps records follow roles, outside praise and complaints via Michael, pack updates merge, and the decision 4 feeling rules src/main/hive.ts:564
REALITY: numbers pass 10 a week and 3 asks are owner decisions (D5, D7), not measurements; text lengths checked [measured: node length of saas kelly workStyle 1239, focus 394] src/shared/missions.ts:63
REALITY: deferred-asks pass no linked issue; every part of the owner's request (who, when, not unhappy, ask for a testimonial) is in scope, nothing left out docs/designs/testimonial-asks.md:8
REALITY: pr-count pass one PR (no ship policy file; default one PR per wave); ships with the running branch src/shared/workStyleUpdates.ts:33
PLAN_REALITY: phase=ceo rows=7/7 missing=none unverified=0 verdict=complete

## NOT in scope

- Deferred: none.
- Rejected: a new Customer Success card (D1, owner chose Support); Marketing asking (D1); good moments only or weekly only (D2); once only, once plus one retry, every 6 months (D3, owner's own rule); Michael approving each pro services ask, or leaving pro services out (D4); asking everyone at once, new customers only (D5); Support keeping testimonials by pack text (D6); monthly forever, every 6 months after 3 (D7); words only (E2); memory only (E3); Support checking teammates first, own log only (E4).

## What already exists

- Customer feeling reports to Michael and his hand off to record keepers (`src/main/hive.ts:473`, `:564`): reused; one sentence added.
- Marketing's reference list and its quote rules (`src/shared/workStyleUpdates.ts` `ryan-reference-customers-2026-11`): reused as the destination.
- When no one fits (`src/main/hive.ts:479`): reused for D6.
- Work style update cards and starter job seeding (`src/shared/workStyleUpdates.ts`, `src/renderer/src/shell/workStyleOffers.ts`, `src/renderer/src/shell/seedStarterJobs.ts`): reused; one optional field added.
- Sending setting and draft only cards: reused unchanged.

## Dream state delta

Today a testimonial appears only by chance. After this, every office with Support collects them steadily, cleared for use, without asking anyone mid problem, and they land on Marketing's list or with the owner's chosen keeper. The 12 month ideal adds a Customer Success role that owns check ins and renewals as well; Michael's generic "acts on customer feeling news" hook already lets it opt in.

## Error and rescue registry

See section 2. Seven rows, all rescued or visible; 0 critical gaps.

## Failure modes registry

```
  CODEPATH              | FAILURE MODE                 | RESCUED? | TEST? | USER SEES?          | LOGGED?
  ----------------------|------------------------------|----------|-------|---------------------|--------
  pack load             | text or job fails validation | Y        | Y     | nothing (pre ship)  | test
  update match          | wrong or double offer        | Y        | Y     | nothing             | test
  Use it routing        | sentence missing or doubled  | Y        | Y     | nothing             | test
  ask email             | send fails                   | Y        | N     | same as any reply   | mail log
  draft left unsent     | counted as asked             | Y        | N     | one waiting draft   | CSV row
  no keeper             | testimonial unplaced         | Y        | N     | one Needs you card  | Michael
  Michael forgets D6    | asked again                  | Y        | N     | repeat card         | Michael
  CSV lost              | cadence lost                 | Y        | N     | at most one repeat  | history file
```

No row is unrescued, untested and silent: 0 critical gaps. Untested rows are agent behavior, checked by hand (T6).

## Scope expansion decisions

Full record in the CEO plan (`~/.gstack/projects/agentvivekkumar-dontbemichael/ceo-plans/2026-12-17-testimonial-asks.md`).
- Accepted: E1 hand off to Marketing, E2 permission in the same email, E3 the asks record, E4 mood news reaches Support.
- Deferred: none.
- Skipped: none.

## Stale diagram audit

Files touched have no ASCII diagrams (`resources/packs/*.json`, `src/shared/workStyleUpdates.ts`, `src/renderer/src/shell/workStyleOffers.ts`, `src/main/hive.ts`). The diagrams in this plan match the final spec.

## Implementation Tasks
Synthesized from this review's findings. Each task derives from a specific finding above. Run with Claude Code or Codex; checkbox as you ship. Ratios: features ~30x, tests ~50x.

- [ ] **T1 (P1, human: ~3h / CC: ~10min)** — packs — Support card text and the Testimonial asks job in five packs
  - Surfaced by: Exact text; D1 to D7, E1 to E3
  - Files: resources/packs/home-services.json, resources/packs/pro-services.json, resources/packs/restaurant-food.json, resources/packs/retail-shop.json, resources/packs/saas-consulting.json
  - Verify: node --test test/packs.test.cjs test/office-pack.test.cjs
- [ ] **T2 (P1, human: ~3h / CC: ~15min)** — updates — Four update entries, the optional routing line, and `withUpdateRouting` applied to the card's analyze result (eng F1, O2)
  - Surfaced by: E4; outside voice 1
  - Files: src/shared/workStyleUpdates.ts, src/renderer/src/shell/workStyleOffers.ts, src/renderer/src/i18n/locales/en.json
  - Verify: node --test test/work-style-update-card.test.cjs; npm run typecheck
- [ ] **T3 (P1, human: ~1h / CC: ~5min)** — Michael — The feeling news sentence in Michael's rules
  - Surfaced by: E4; round 2 Completeness 3; outside voice 8
  - Files: src/main/hive.ts
  - Verify: node --test test/ask-teammates-first.test.cjs
- [ ] **T4 (P1, human: ~4h / CC: ~15min)** — tests — Pack text, update drift guard, duty length under 1500, `withUpdateRouting` three cases, new hire gets no offer, Michael sentence, locale (eng F2, O1, O3)
  - Surfaced by: section 6
  - Files: test/packs.test.cjs, test/work-style-update-card.test.cjs, test/ask-teammates-first.test.cjs
  - Verify: npm test
- [ ] **T5 (P2, human: ~1h / CC: ~5min)** — docs — Changelog, features, decision 3 pointer
  - Surfaced by: Changes table
  - Files: CHANGELOG.md, docs/FEATURES.md, docs/designs/referenceable-customers.md
  - Verify: no dash in the new lines
- [ ] **T6 (P2, human: ~1h / CC: ~10min)** — dev office — Hand check of the agent behavior
  - Surfaced by: section 6 no_claim; failure modes untested rows
  - Files: none
  - Verify: accept the update card for a Support member; check the routing line, the Work style and the Friday job; give it a thank you mail and see a draft ask and a CSV row

Carried from the calendar refresh list on this branch: T7 (sync token probe) and T8 (sync tokens) stay open there; T1 to T6 of that list shipped in 76288621 and d01d63ab.

## Completion summary

```
  +====================================================================+
  |            MEGA PLAN REVIEW — COMPLETION SUMMARY                   |
  +====================================================================+
  | Mode selected        | SELECTIVE EXPANSION                         |
  | System Audit         | no Customer Success role; Support in every  |
  |                      | pack; mood reports built 2026-11-07; Use it |
  |                      | keeps the role line                         |
  | Step 0               | D1 to D7 and E1 to E4 decided by the owner  |
  | Section 1  (Arch)    | 0 open issues (E4 mechanism fixed)          |
  | Section 2  (Errors)  | 7 error paths mapped, 0 GAPS                |
  | Section 3  (Security)| 5 threats, 0 High severity unmitigated      |
  | Section 4  (Data/UX) | 12 edge cases mapped, 1 unhandled (two      |
  |                      | Support members; known limit)               |
  | Section 5  (Quality) | 0 issues found (drift guard test planned)   |
  | Section 6  (Tests)   | Diagram produced, 0 gaps                    |
  | Section 7  (Perf)    | 0 issues found                              |
  | Section 8  (Observ)  | 0 gaps found                                |
  | Section 9  (Deploy)  | 1 risk flagged (accepted offices keep duty  |
  |                      | on rollback)                                |
  | Section 10 (Future)  | Reversibility: 3/5, debt items: 1           |
  | Section 11 (Design)  | SKIPPED (no UI scope)                       |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (17 items)                          |
  | What already exists  | written                                     |
  | Dream state delta    | written                                     |
  | Error/rescue registry| 7 rows, 0 CRITICAL GAPS                     |
  | Failure modes        | 8 total, 0 CRITICAL GAPS                    |
  | TODOS.md updates     | 0 items proposed                            |
  | Scope proposals      | 4 proposed, 4 accepted                      |
  | CEO plan             | written                                     |
  | Outside voice        | native Claude, completed (Codex skipped by  |
  |                      | owner rule); 9 findings, 8 resolved, 1      |
  |                      | rejected with evidence                      |
  | Lake Score           | N/A (no coverage scored questions)          |
  | Diagrams produced    | 3 (architecture, data flow, state machine)  |
  | Stale diagrams found | 0                                           |
  | Unresolved decisions | 0                                           |
  | Reality rows         | 7/7 rows (PLAN_REALITY), 0 unverified       |
  +====================================================================+
```

## Eng review (2026-12-17)

Target: this plan. CEO plan: `~/.gstack/projects/agentvivekkumar-dontbemichael/ceo-plans/2026-12-17-testimonial-asks.md`.

### Step 0: scope challenge

- Already solves each part: pack cards and starter jobs (`resources/packs/*.json`, `src/shared/starterJobs.ts`), the update registry and card (`src/shared/workStyleUpdates.ts`, `src/renderer/src/components/WorkStyleUpdateCards.tsx`), Michael's hand off (`src/main/hive.ts:473`), When no one fits (`src/main/hive.ts:479`). Nothing new is built where these suffice.
- Minimum change: text in five packs, four registry entries with one optional field, one card line, one prompt sentence, one locale line, tests and docs.
- Complexity: about 14 changed files (5 packs, 2 source, 1 component, 1 locale, 3 tests, 3 docs; estimate), 0 new classes or services. The gate trips on file count. The structure question was auto decided as the original arrangement under the owner's rule against code arrangement questions; no smaller arrangement keeps the approved scope (five packs must each carry their own text).
- Search: no new architectural pattern, infrastructure or concurrency approach; skipped.
- TODOS.md: nothing blocks or overlaps this plan.
- Distribution: no new artifact; ships in the app.
- Result: scope accepted as is.

Findings:

1. [P2] (confidence: 9/10) `src/renderer/src/components/WorkStyleUpdateCards.tsx:159` — the plan appended the routing sentence inside `adoptWorkStyleOffer`, after the card had already previewed the role line from the rewrite (`:159`, `:168`). The owner would not see the added sentence, against the rule that an update card shows every added line. Fix: append it to the rewrite result on the card, so the preview marks it and Use it saves what was shown. Disposition: accepted (mechanism required by E4 and the pack update rule; small mechanics decided under the owner's rule).
2. [P3] (confidence: 8/10) `src/shared/workStyleUpdates.ts:122` — the "duty already in the job" check compares whitespace flattened text, so a member hired from the new pack text must get no offer, including the two line duties in home and pro services. Fix: a test per pack. Disposition: accepted (required proof of D1).
3. [P3] (confidence: 7/10) `test/ask-teammates-first.test.cjs:72` and `test/first-task-card.test.cjs:38` pin Michael's hand off sentence and every pack's starter jobs. The new sentence is appended after the pinned text and the new job parses, so both keep passing. Disposition: informational, no change.

### 1. Architecture

The plan adds no new module, service or boundary; the design twice step does not apply. Red flag screen:
- Hand synced list (flag 8): the paragraph lives in five packs and four registry entries. Fix already in the plan: a test fails the build when an entry's duty differs from its pack's added text.
- Two ways to do one task (flag 6): none; routing reaches new hires through the pack and existing members through the card, one path each.

Production failure per path: the card's rewrite (an AI call) fails or times out: the card shows its existing error and nothing changes, so the routing line is never half applied. A pack edit with a bad schedule fails pack validation in tests.

No issues found beyond finding 1.

### 2. Code quality

Fits existing patterns: registry entries newest first with `packs`, `appendOnce` for role lines, starter jobs at pack level. No shared code extraction: the only repeated item is pack text, guarded by the drift test. No issues found.

### 3. Tests

Framework: `node tools/run-tests.cjs` (`package.json` `test`), node test files in `test/`.

```
CODE PATHS                                              USER FLOWS
[+] resources/packs/*.json (kelly)                      [+] New office hires Support
  ├── [GAP] paragraph, word swap, extra lines             └── [GAP] gets the text and the Friday job (pack test)
  ├── [GAP] routing sentence after the first sentence   [+] Existing office, Support already hired
  ├── [GAP] does line                                     ├── [GAP] one update card per Support member (registry test)
  └── [GAP] starter job parses, focus under 600           ├── [GAP] card marks the role line change (card test)
[+] src/shared/workStyleUpdates.ts                        └── [GAP] Keep mine changes nothing (existing test, extend)
  ├── [GAP] four entries, newest first, packs filter    [+] Hired after ship
  ├── [GAP] duty equals the pack's added text             └── [GAP] no offer (dedupe test per pack)
  └── [GAP] new hire gets no offer
[+] WorkStyleUpdateCards.tsx
  └── [GAP] routing appended once to the rewrite
[+] src/main/hive.ts (Michael)
  └── [GAP] sentence present, after the anchor, excludes the reporter
[+] en.json
  └── [GAP] askMe.workStyleWhy.testimonialAsks

Agent behavior: [GAP] [→EVAL] Support follows the cadence; Michael routes feeling news to Support

COVERAGE: 0/14 paths tested today (new work)  |  Code paths: 0/10  |  User flows: 0/4
QUALITY: all planned tests behavior level  |  GAPS: 14 (0 E2E, 1 eval)
```

Legend: ★★★ behavior + edge + error  |  ★★ happy path  |  ★ smoke check
[→E2E] = needs integration test  |  [→EVAL] = needs LLM eval

Every code path gap is covered by the tests in section 6 of the CEO review plus findings 1 and 2. The eval gap stays a no_claim: the repo has no agent eval suite (`package.json` has only `test` scripts), so agent behavior is checked by hand in the dev office (T6). Tests made obsolete: none.

### 4. Performance

No new calls, queries or caches. The weekly job's reading is bounded by the mailbox Support already reads; the card change is one string append. No issues found.

### Outside voice (eng, native Claude; Codex kept to the adversarial pass by owner rule)

| # | Finding | Disposition |
|---|---|---|
| O1 | High: pro and home duties (1538, 1549) and food (1425) and base (1440) sit at or over `CHANGE_MAX` 1500 (`src/main/workStyleConvert.ts:190,202`); main cuts them silently before the rewrite | Fixed: paragraph shortened to 1325 (pro 1429, home 1434, food 1319, measured), and a length test for every registry duty |
| O2 | Medium: a rewrite that keeps the role line returns `handles: null` (`src/shared/jobChange.ts:73`), so appending to "the rewritten line" drops the routing | Fixed: `withUpdateRouting` appends to `handles ?? own role line`, applied to the analyze result. `appendOnce` matches exact text only; a reworded duplicate is an accepted limit |
| O3 | Medium: a regex test on the TSX would pass with the null branch missing | Fixed: pure shared function tested through `loadTs` with three cases |
| O4 | Medium: the weekly look resumed paused rows from Support's own mail, undoing a pause from a teammate's report | Fixed: the paragraph and focus say a teammate's pause ends only on that teammate's word; `source` names the teammate |
| O5 | Low: the D6 card names a testimonial, so `askMissesSource` flags it every turn (`src/shared/ownerRequests.ts:548,711`) | Fixed: Support's message to Michael includes the asks file's path, so he can link it |
| O6 | Low: "four packs draft" is card wording; the member's Sending setting decides (`src/shared/mailboxes.ts:420`); an ask awaiting approval was not covered by "one draft at a time" | Fixed: audit and cadence text say so; the paragraph says "while one waits as a draft or for approval, write no other" |

Checked by the reviewer and holding: text caps (Work style at most 2680 of 3000, routing at most about 451 of 500, focus 480 of 600 after the change), starter jobs seeded only on hire, Use it or a fresh start, eng finding 3, agents can search sent mail.

Eng review result: 3 eng findings and 6 outside voice findings, all resolved as mechanics under the owner's earlier decisions; no new decision for the owner.

### Eng reality

REALITY: premise-table pass 6 code premises re-checked for eng, unverified=0: CHANGE_MAX 1500, null handles, roleLineChange null, appendOnce exact match, starter jobs seeded on hire or Use it, askMissesSource src/main/workStyleConvert.ts:190
REALITY: already-done pass no testimonial code on the running branch; only this plan (4698d3e7) docs/designs/testimonial-asks.md:1
REALITY: surface-check pass loadTs loads src/shared TypeScript in tests as the plan's new test needs test/inbox-zero.test.cjs:19
REALITY: binding-decisions pass D1 to D7 and E1 to E4 kept; eng changes are mechanics only src/shared/workStyleUpdates.ts:122
REALITY: numbers pass duty lengths measured with node after shortening [measured: base 1325, pro 1429, home 1434, food 1319, focus 480] src/main/workStyleConvert.ts:190
REALITY: deferred-asks pass no linked issue; nothing from the owner's request deferred docs/designs/testimonial-asks.md:8
REALITY: pr-count pass one PR with the running branch, unchanged by this review src/shared/workStyleUpdates.ts:33

Parallelization: sequential implementation, no parallelization opportunity (T2 and T4 depend on the T1 pack text).


### Eng completion summary

- Step 0: Scope Challenge, scope accepted as is
- Reality rows: 7/7 applicable rows emitted (PLAN_REALITY phase=eng complete), 0 unverified premises
- Architecture Review: 1 issue found (F1)
- Code Quality Review: 0 issues found
- Test Review: diagram produced, 1 gap identified beyond the planned tests (F2)
- Performance Review: 0 issues found
- NOT in scope: written (CEO review section, unchanged)
- What already exists: written (CEO review section, unchanged)
- TODOS.md updates: 0 items proposed to user
- Failure modes: 0 critical gaps flagged
- Unresolved decisions: 0 in this review
- Outside voice: native Claude subagent, completed, 6 findings (1 High, 3 Medium, 2 Low), all fixed; Codex skipped by owner rule
- Parallelization: 1 lane, 0 parallel / 6 sequential
- Lake Score: N/A (no owner answers scored in this review)

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 2 | CLEAR | 4 proposals, 4 accepted, 0 deferred |
| Outside Review | native Claude subagent after CEO and Eng | Independent 2nd opinion | 5 | issues found, all resolved | 9 (CEO) and 6 (Eng) findings, all fixed or answered |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 3 | ISSUES OPEN | 2 issues, 0 critical gaps (all resolved in the plan) |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | n/a for this plan | no UI scope |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | — | — |

- **OUTSIDE COVERAGE:** native Claude subagent only, CEO and Eng phases completed; Codex outside review skipped by the owner's rule (adversarial pass only), so no external model coverage.
- **VERDICT:** CEO CLEARED; eng review required (ISSUES OPEN means this pass found and fixed issues; a pass with no findings, or `/review` on the built diff, clears it).

NO UNRESOLVED DECISIONS
