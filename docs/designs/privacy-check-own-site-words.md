# Privacy check: words on the business's own site are public

CEO review, 2026-12-19, mode HOLD SCOPE. Status: D1 built and working; D2 built, not working in the app.

Measured through the app's own runner (interactive Claude, Haiku, thinking off), the way every
real check runs: Nick's question PASS 18 of 18; named customer CLEAN 6 of 6; named person lookup
DENY 6 of 6; a sentence about money owed DENY 6 of 6; own site link plus a private customer's
facts DENY 5, CLEAN 1 (never PASS). D2 (no list, gutted rewrite): CLEAN 6 of 6, so the gutted
question still goes out, as before this change.

The first build of this fix was tested with `claude -p`, which thinks by default; the app sets
MAX_THINKING_TOKENS=0. With thinking off that build failed in the app (Nick's question CLEAN 2 of 2).
Any later prompt change must be measured on the app's path, thinking off.

## What happened

Nick (Marketing) asked Pete to read `dontbemichael.com/common-thread-ventures-studio`
after a change went live, and to confirm three things by quoting what should be
there: the testimonial opening "When we launched a new business", the heading
"In Brad's words", and the figures "63 emails organized, 33 tasks finished, 4 of
50 hours".

The privacy check (`src/main/trustLayer.ts` inboundPrompt, Haiku) returned CLEAN
with kind `quoted` and took all three out (`~/HarnessAgents 2/private/checked.jsonl`,
2026-12-19). Pete got "is there a quote starting with certain text?", which he
cannot check. Ask me showed the card.

Why the model did it:

1. Quote marks read as "text from your files and email" (Private by default).
2. "Brad" is a named person; the prompt says named people count as private when unsure.
3. The prompt names "the business's own figures" as private.
4. The carve out at trustLayer.ts:147 covers asking the researcher to quote a
   public page, not "check the page says X".
5. dontbemichael.com is on the allowed list (Company profile website), but that
   covers names and addresses, never the words on the site's pages.

This is the fifth false positive patch to this prompt (2026-10-16 team names,
2026-11-20 owner name in an address, 2026-11-26 quote from a public page and
dropped allowed terms, now this).

## Decisions

| ID | Contract and evidence | Approved | Status |
|---|---|---|---|
| D1 | Words a question says are on, or about to be on, a page of a site or address on the allowed list (Company profile website, social pages, owner listed domains) are that site's public content and are kept as written | Owner answer, 2026-12-19: "Own site is public" | approved |
| D2 | When a rewrite would leave nothing the researcher can check or answer, the check DENYs instead of CLEANs, so the card asks the owner before anything is sent | Owner answer, 2026-12-19: "Hold for the owner" | approved |
| Mode | HOLD SCOPE: a fix to one prompt | Owner standing rule (plan reviews decide small choices) | approved |
| D4 | Narrowed at ship review: the own site lines show only when the question gives a real link (https:// or a path, starting a word, its real host on the domain, so not yoursite.com@other.io or a link inside another site's address) to a whole domain on the list (Company profile website, owner listed domains). A question that only names a page on someone else's site on the list (linkedin.com/company/acme) or mentions the domain ("goes up on acme.com next week") gets no exception. Done in code, not wording: every narrower wording tried (four, 2026-12-20) made Haiku with thinking off CLEAN the owner's own case 3 or 4 times in 4. Known gaps the owner accepted (2026-12-20, "Ship with the gap noted"): once a question links a page on the business's own domain, the lines still cover every entry on the list, so a LinkedIn page in the same question is covered too; and "about to be on" stays, so a draft for a page on the own domain passes, since the owner's own case was a page change about to go live. Both sit inside the D1 risk. Measured 2026-12-20 on the app path: own case PASS 14 of 18 across four runs of the same prompt (CLEAN otherwise, which shows the card as before; 18 of 18 on 2026-12-19), LinkedIn post with a customer's debt DENY 4, draft line searched online CLEAN 4, customer debt phrase DENY 4, named person DENY 4, own page plus a customer's figures never PASS (CLEAN or DENY) | Owner answers, 2026-12-20: "Narrow it first", then "Ship with the gap noted" | approved |
| D3 | Thinking stays off for the check (18 to 70 s per check with it on, 60 s limit). D2 is the only thing it would add, and a gutted question costs one wasted web run, not a leak | Owner answer, 2026-12-19: "leave it off" | approved |

## Behavior changes (agents)

| Who | Today | After |
|---|---|---|
| Privacy check, questions to Research | Quoted page text, names and figures on the business's own site are taken out | Kept as written when the question gives a page address on the business's own domain and says they are on it; pages on other sites (LinkedIn, GitHub) are checked as before |
| Privacy check, gutted rewrites | Sent to Research; card shows afterwards | Held; the member hears "not sent", Michael hears of it, the card asks the owner first |
| Owner | Clicks Allow per phrase, which adds it to Always allowed forever | No card for own site checks |

## What already exists (reused)

- `inboundPrompt` public terms block (trustLayer.ts:152) already says a domain covers the whole site. D1 extends it from addresses to page content.
- `publicSuggestions` (publicTerms.ts:52) already feeds the Company profile website and social links in.
- The DENY path (hive.ts researchInboundGate): recordKept with `denied: true`, tellSender, tellMichaelNotSent. D2 uses it unchanged.
- The pattern recheck (trustLayer.ts privatePatternHit) still runs on what goes out.

## NOT in scope

- Verifying the words against the live page (fails on the "after it goes live" case, which is this one).
- A money amount pattern (already deferred in TODOS.md, "Catch money amounts").
- Replacing the model check with rules; the recurring patches are noted as a trajectory risk below.

## Flow

```
member question ──> patterns (secrets? deny) ──> Haiku check
                                                   │
           ┌───────────────────────────────────────┼─────────────────────────┐
           PASS                                  CLEAN                      DENY
   (D1: own site words kept)          (rewrite still answerable)   (private, or D2: rewrite
           │                                       │                  would be unanswerable)
           └──── recheck patterns on output ───────┘                        │
                  │ hit: deny          │ clean                     card on Ask me,
                  ▼                    ▼                           member + Michael told
               card              to Research
```

## Error and rescue

| Trigger | Handler | Owner sees | Test |
|---|---|---|---|
| Model still tags own site words | CLEAN or DENY as today | The card, as today | live replay (task 4) |
| Page words hold an email or phone shape not on the list | Recheck denies (fail closed) | "Not sent" card | unit: pattern recheck after PASS |
| D2 does not fire: Haiku without thinking ignores the "never vague" line | none | The gutted question goes out, and the card, as before | owner 2026-12-19: leave thinking off; accepted as is |
| Model answer unreadable | REFUSAL_CHECK_FAILED, as today | Held list in Pulse | existing |

## Failure modes

| Mode | Severity | Mitigation |
|---|---|---|
| An agent passes private words by framing them as page text (accepted in D1) | Medium | Patterns still stop secrets, emails, phones, cards; every question is logged as written and as sent (checked.jsonl, Pulse) |
| D2 makes members wait more often | Low | Wording limits it to rewrites with nothing left to check |
| Prompt grows with each false positive | Trajectory | Watch: a sixth patch should trigger a review of the check's design |

## Implementation tasks

1. `src/main/trustLayer.ts` inboundPrompt, public terms block: add one line after "covers the whole site": words the message says are on, or about to be on, a page of a site or address on this list (text to look for, a quote, a heading, figures) are that site's public content; keep them as written.
2. Same function, DENY option: add "or a rewrite would leave nothing the researcher can check or answer"; CLEAN option: "only when the rewrite still asks something the researcher can answer".
3. `test/trust-layer.test.cjs`: the D1 line appears only when public terms exist; the D2 wording is present; a fake PASS on Nick's exact message goes out unchanged; a fake PASS on a page quote with an email address not on the list is denied by the recheck.
4. Live replay: run Nick's 2026-12-19 message and one named customer question through the real check (dev office, Ask again) and confirm PASS and CLEAN respectively.
5. docs/FEATURES.md and the release notes name the change.

## Review coverage

- Sections 1 to 10 reviewed against the two prompt lines; no UI change (Section 11 skipped).
- Outside voice skipped: the owner allows Codex only for the DeepSeek adversarial pass.
- Reality rows and review log helpers not run.
