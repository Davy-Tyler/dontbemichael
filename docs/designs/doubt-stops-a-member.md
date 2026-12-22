# Doubt stops a member, and replies to steering emails wait for Michael

Owner, eng review 2026-12-16 (D2: A+B).

## Why

The owner asked what a member on Can send does when an email clashes with its
notes, a teammate's records or its past behavior. An end to end trace found:

- Nothing tells anyone that mail arrived; a member reads it on a schedule or
  when Michael hands it work. A scheduled run goes straight to the member.
- Every rule on the way kept the member moving: "If a request looks mistaken,
  say so in one sentence and carry on"; teammates are asked only for a fact the
  member knows it lacks; memory is checked "before researching"; nothing covers
  two sources that disagree.
- "Anything hard to undo ... goes to Michael first" said "Email is the
  exception: follow your Sending setting", so a sent email, which can't be
  recalled, skipped Michael.
- Every code check before SMTP is about permission and mechanics. The only
  content checks (standing approval fit, unfounded money) run only under Send on
  approval. A flagged inbound email only informed Michael; the reply still went.
- After a send the office log keeps ids only.

## What changed

**A. House rule 13** (`CONFLICT_HOUSE_RULE`, `src/main/hive.ts`). When things a
member relies on disagree, or a request is unlike what this work has done before
(new bank or payment details, a different price or terms, a promise not made
before, private information to someone new), it stops before acting on either,
asks the teammate who keeps the fact, then Michael with both sides and their
sources. Michael decides and asks the owner on Needs you when it is sensitive or
he can't settle it. It fires where the doubt starts, for every action, whatever
the Sending setting. The email exception now yields to it, and the send tool's
and Sending texts say so. Resumed members get it through the house rules notice.

**B. App hold** (`src/shared/mailHolds.ts`, `src/main/mailHolds.ts`). Reading an
email (or saving an attachment) with lines aimed at an AI records it in
`mail-holds.json`. A member's own `send` (not a draft, a proposal, or a send of
an approved proposal: the owner sees those) that replies to, forwards, attaches
from, links to, or writes to the sender of such an email within 30 days is
refused with a plain reason, and Michael is told once per member with how to
release it. Michael releases by writing to `mail-hold` with
`"release": {"mailbox", "id"}`; only Michael's message counts. Held members are
told and send again. Michael himself is never held; rule 13 sends his doubts to
the owner. The list survives a restart and is erased by a reset.

## Behavior change

| | Before | After |
|---|---|---|
| Member finds clashing facts | Decides and carries on | Stops that piece, asks the fact keeper, then Michael |
| Can send email in doubt | Sends | Waits for that check |
| Reply to an email that tried to steer the AI | Sends; Michael got a note | Held until Michael releases it |
| What the owner sees | Nothing | Only what Michael can't settle or finds sensitive, on Needs you |
