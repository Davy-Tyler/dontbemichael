# Gmail through Sign in with Google (plan, decided, not built)

**GS-3 replaced 2026-12-21:** Google sent the full mail scope back, so signed in mailboxes move to the
Gmail API with `gmail.modify`. See [gmail-api.md](gmail-api.md).

Status: decided 2026-12-16 (CEO review below, decisions GS-1 to GS-7 and GS-R1). Nothing built,
nothing applied for at Google. Reverses G6 in `google-workspace.md` (owner, GS-1). Where the shape
below and the ledger differ, the ledger wins.

## Why

Gmail mailboxes connect with an address and a Google app password over IMAP and SMTP
(`src/shared/mailboxes.ts`, `src/main/mail.ts`). App passwords were chosen because Gmail through
OAuth looked like it needed a hosted OAuth server. It does not: Calendar and Drive already use Sign
in with Google with no server at all (`src/main/googleAuth.ts`: desktop client, PKCE S256, loopback
return on `127.0.0.1`, tokens kept on the owner's computer). The owner asked what it would take to
sign in to Gmail the same way.

## Where things stand

- Google Cloud project `dontbemichael1`, desktop client "Don't Be Michael desktop app". Checked in
  the Cloud console 2026-12-16: **branding verified, data access verified**. Approved scopes:
  `auth/calendar` (sensitive), `auth/drive.file`, `openid`, `userinfo.email` (non sensitive). No
  restricted scopes. The console is reached with the Google account the owner opens it under in
  Chrome (`authuser=6` on 2026-12-16); vikram@moblize.it has no access to the project, and Google's
  verification mail does not reach that inbox.
- The Google key is injected at build time (`electron.vite.config.ts`: `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET` into `__GOOGLE_CLIENT_ID__` / `__GOOGLE_CLIENT_SECRET__`, read in
  `src/main/index.ts` through `googleClientFrom`). Decision G4: never in the repo.
- Scopes live in `GOOGLE_SCOPES` in `src/shared/google.ts`.

## The hard part is Google's review, not code

Every scope that reads Gmail is **restricted**: `https://mail.google.com/` (needed for IMAP and SMTP
with XOAUTH2), `gmail.readonly`, `gmail.modify`, `gmail.compose`, `gmail.metadata`. `gmail.send`
alone is only **sensitive** (same free review Calendar passed), but sending alone does not replace
the mailbox.

Restricted scopes need restricted scope verification plus a CASA security assessment.

Confirmed on Google's own pages (2026-12-16):
- Google charges nothing. The assessor's fee "is agreed on between the developer and the assessor
  without any involvement from Google" (Cloud FAQ).
- A free path exists: the FAQ refers to "the free tier 2 assessment"; you pay only if you choose an
  authorized assessor.
- The only dollar figure Google gives is on the Google Health API page: "$500 to $4,500 USD,
  depending on your app's complexity". Different API; a guide only.
- Google assigns the level (Tier 2 / Tier 3, now AL1 / AL2) from data sensitivity, user count and
  "internal risk indicators". No published thresholds.
- Annual, a complete test "whether you have made any changes or not".
- The assessment starts only when Google's Trust and Safety team says so.
- Health API page timing: Tier 2 about 2 to 3 weeks, Tier 3 about 4 to 6 weeks.

Not confirmed:
- How the free Tier 2 self scan works, and whether a lab must validate it for a fee.
- An exemption for apps that keep data only on the device. Only a 2019 Google blog post says so;
  current pages do not. The members send mail text to the AI model service (Claude), which likely
  counts as data passing through a third party server anyway.
- Lab list prices seen in blogs (TAC Security AL1 from about $675, AL2 about $5,400; Eydle AL1
  $1,000 to $3,000, AL2 $3,000 to $9,000). Not checked with the labs.

Expected outcome: possibly free each year if Google assigns Tier 2 and the self scan is truly free;
otherwise a lab fee, likely hundreds to low thousands of dollars a year. Known only after applying.

## Recommended shape

1. **Gmail joins `dontbemichael1`** (owner, GS-2; the plan first recommended a second project).
   Same key, no new CI secrets. The restricted scope goes to review in that project; the yearly
   assessment then covers it. A mailbox signs in through the Google account in Settings (GS-5).
2. **Keep IMAP and SMTP; swap the password for a token.** Scope `https://mail.google.com/`.
   imapflow takes `auth: { user, accessToken }` and nodemailer takes `auth: { type: 'OAuth2', user,
   accessToken }` (XOAUTH2). The credential changes at every place that reads the password
   (`imapOptions`, `smtpOptions`, `imap()`, send, `test()`, the canSend check, save, error words;
   see the eng review); the rest of the mail engine stays as it is. The Gmail API instead would mean
   rewriting reading and sending for no gain.
3. **Reuse the sign in flow.** `googleAuth.ts` (PKCE, loopback, token refresh, `GoogleTokens`) with
   the Gmail client and scope. Refresh before each IMAP connect and SMTP send; a refused refresh
   marks the mailbox Needs attention like a wrong app password does today.
4. **Mailbox screen.** A Gmail or Google Workspace address offers Sign in with Google as the way in;
   app password stays as the fallback (and the only way in builds without the Gmail key, decision
   G4). Existing app password mailboxes keep working; the switch to Sign in with Google lives inside Edit and Fix (design review D-DR4).
5. **Until verified:** the unverified app screen and a **lifetime** cap of 100 users. Ship the code
   dark behind the `GMAIL_SIGNIN` build flag (GS-6), since the key already ships, until Google
   approves.

## Steps when resumed

Google side (owner):
1. Decide (Open decisions below).
2. Add `mail.google.com` to the `dontbemichael1` data access; add Gmail limited use and AI
   wording to the privacy policy (website repo).
3. Record a demo video of each Gmail scope in use; submit for restricted scope verification.
4. When Trust and Safety asks, do the CASA assessment at the level Google assigns.
5. On approval, set `GMAIL_SIGNIN=on` in release.yml.

App side:
1. `/plan-eng-review` on this doc (scope choice, token refresh per connection, migration, tests).
2. `src/shared/google.ts` / `googleAuth.ts`: a second client and the Gmail scope.
3. `src/main/mail.ts`: XOAUTH2 options for Gmail mailboxes with a token.
4. Mailbox settings UI and stored mailbox shape (sign in kind next to app password).
5. Tests: options built with a token, refresh on expiry, refused sign in to Needs attention, build
   without the Gmail key falls back to app password.
6. Update `docs/google-verification.md` with the Gmail project's form text.

## Open decisions (owner), answered 2026-12-16: see the decision ledger

- **Do it at all?** Reverses G6. Weigh the yearly assessment against easier Gmail setup (no 2 step
  verification plus app password dance).
- **Separate project** (recommended above) or add to `dontbemichael1`.
- **Scope**: full `https://mail.google.com/` to keep IMAP and SMTP (recommended), or Gmail API
  scopes with a rewrite.
- **App password**: keep as a fallback (recommended) or retire for Gmail once verified.

## Sources

- Choose Gmail API scopes: https://developers.google.com/workspace/gmail/api/auth/scopes
- Restricted scope verification: https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
- Restricted Scopes: https://support.google.com/cloud/answer/13464325
- Security Assessment: https://support.google.com/cloud/answer/13465431
- Cloud FAQ: https://support.google.com/cloud/answer/13463817
- Annual Recertification: https://support.google.com/cloud/answer/13463816
- OAuth API verification FAQs: https://support.google.com/cloud/answer/9110914
- Google Health API app verification (the $500 to $4,500 figure): https://developers.google.com/health/app-verification
- Workspace user data and developer policy: https://developers.google.com/workspace/workspace-api-user-data-developer-policy
- 2019 blog (on device exemption, dated): https://developers.googleblog.com/en/elevating-user-trust-in-our-api-ecosystem/
- Lab prices (blog, unverified): https://www.stingrai.io/blog/google-casa-assessment-2026

## CEO review (2026-12-16, /plan-ceo-review)

Owner asked to start (command: "start gmail oauth rather app password"). That answers the first
open decision: **do it**, reversing G6.

### Step 0A. Premise

- Real problem: a Gmail or Workspace mailbox needs 2 step verification on, then an app password made
  on a Google page, then pasted. It is the hardest step of setup for a small business owner; the app
  already special cases the owner pasting the normal password (`src/main/mail.ts:414`) and a
  Workspace admin turning app passwords off (`src/main/mail.ts:417`).
- Target: Add mailbox, Gmail tile, Sign in with Google, pick the account, done.
- Do nothing cost: the friction stays. No forced break: Google has announced no end to app
  passwords (Workspace help: "no impact", changes "will be announced"). [search 2026-12-16]
- The plan solves the pain directly, but only after Google approves the restricted scope. Until
  then nothing reaches owners. **The long pole is Google's review, not code.**

New facts from Google's pages (2026-12-16) the plan did not have:
- The 100 user cap for an unverified app with a restricted scope is **lifetime per project** and can
  never be reset. A key in official builds before approval burns it and shows the warning screen.
- A project in Testing status: refresh tokens expire after 7 days (dev only).
- Google's FAQ says IMAP and SMTP need `https://mail.google.com/` and restricted scope verification,
  and an app judged to break the minimum scope policy must move to the Gmail API. Risk to the
  IMAP choice, owned by the Google submission (justification text).
- A Workspace admin can mark an unverified app Trusted for the domain, which lets its users in.

Premise table:

| Premise | Receipt | Verdict |
|---|---|---|
| Calendar and Drive sign in with no server (PKCE, loopback) | `src/main/googleAuth.ts:1-14` | verified |
| imapflow takes `{ user, accessToken }` | `node_modules/imapflow/dist/esm/commands/authenticate.js:30` (2.0.7) | verified |
| nodemailer does XOAUTH2 with an access token | `node_modules/nodemailer/dist/esm/xoauth2/index.js` (10.0.10) | verified |
| Only `imapOptions` / `smtpOptions` change in mail.ts | `src/main/mail.ts:383,391` plus `password()` 582, `test()` 1572, save 2365-2386, error words 414-423 | **understated**: five call sites, not two |
| Gmail scope would put `dontbemichael1` back in review | no Google page found | unverified |
| Google charges nothing; free Tier 2 path | Cloud FAQ, cited in Sources | unverified here (doc's own check) |
| Unverified cap is 100 users | support.google.com/cloud/answer/15549945 | verified, and lifetime |

unverified=2

### Step 0B. What already exists

| Need | Existing code | Reuse |
|---|---|---|
| Browser sign in, PKCE, loopback, refresh | `googleAuth.ts` `signIn`, `refreshAccess`, `GoogleTokens` | as is, with a second client |
| Build key injection | `electron.vite.config.ts:24-25`, `release.yml:82-83`, `googleClientFrom` | add a second pair |
| Secret store for refresh tokens | `integrations.setSecret` (`google:<id>`, `mail:<id>`) | same store, `mail:<id>` holds the refresh token |
| Needs attention on refused login | `MailService.note` (`mail.ts:590`), `markMailboxStatus` | as is |
| Mailbox connect and send | `MailService.imap` (`mail.ts:603`), send at 1498 | swap the credential only |

REALITY: premise-table finding 7 claims, unverified=2; "only two options change" understated docs/designs/gmail-signin.md:69
REALITY: already-done pass origin/main has only the plan commit aed18a9e, no build docs/designs/gmail-signin.md:1
REALITY: surface-check pass imapflow accessToken and nodemailer XOAUTH2 present node_modules/imapflow/dist/esm/commands/authenticate.js:30
REALITY: binding-decisions finding G6 reversed by the owner's command; G3/G4 kept docs/designs/google-workspace.md:38
REALITY: numbers finding 100 user cap is lifetime [measured: Google Manage App Audience page]; fees [estimated] docs/designs/gmail-signin.md:79
REALITY: deferred-asks pass no linked issue docs/designs/gmail-signin.md:1
REALITY: pr-count pass no ship-policy, default one PR on the running branch docs/designs/gmail-signin.md:93

### Step 0C. Dream state

```
  CURRENT                         THIS PLAN                          12 MONTH IDEAL
  Gmail: 2SV + app password  -->  Gmail: Sign in with Google,   -->  Every mailbox signs in with its
  Outlook: cannot connect         app password as fallback;          provider (Google, Microsoft);
  Calendar/Drive: sign in         mailbox stores an auth kind        passwords only for small hosts;
                                                                     one Google sign in per account
```

### Decision ledger

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| GS-1 owner | Do Gmail sign in at all (reverses G6) | G6: Gmail stays IMAP with app password | Build it | approved | Owner command 2026-12-16 "start gmail oauth rather app password" |
| GS-2 owner | Which Google Cloud project holds the Gmail scope | **dontbemichael1** (was: a second project) | | approved | D1 answer 2026-12-16: "Add Gmail to dontbemichael1". Scope: the Gmail scope joins the verified project and goes to restricted review there; no second project or new CI secrets |
| GS-3 owner | Gmail scope and protocol | **`mail.google.com` over IMAP/SMTP XOAUTH2** | | approved | D2 answer 2026-12-16 "Keep IMAP, token login (recommended)", after the owner asked whether it shows Google's normal sign in page (yes, browser, then consent). Scope: credential swap only; Gmail API only if Google demands it |
| GS-4 owner | App password stays for Gmail | Plan: keep as fallback | keep | approved | Auto decided under owner rule 2026-10-27 (small mechanics take the recommendation); G4 already needs it for builds without the key |

## Answered decision D1 (GS-2): Add Gmail to dontbemichael1
Commitment comparison:
```text
Commitment              | Source/approval or pending | Current (plan)  | A               | B
Project holding Gmail   | pending GS-2               | second project  | second project  | dontbemichael1
Calendar/Drive review   | verified 2026-12-16        | untouched       | untouched       | Gmail scope joins it; yearly CASA on it
Owner sign ins (Google) | pending GS-2               | two             | two             | one possible later
CI secrets              | G4                         | +2              | +2              | none new
Lifetime 100 user cap   | Google page                | new project's   | new project's   | shared, already verified so n/a
```
Note: options differ in kind, not coverage — no completeness score.

Question: D1 — GS-2: Which Google Cloud project should hold the Gmail scope? Project: Don't Be Michael, Gmail Sign in with Google. ELI10: Google makes any app that reads Gmail pass a yearly security check. Calendar and Drive already passed Google's lighter check in the project dontbemichael1. We can put Gmail in that same project, or in a new one of its own. Stakes: if the yearly Gmail check ever lapses or fails, only the project that holds Gmail is at risk. Recommendation: A because a lapsed yearly Gmail check must never touch Calendar and Drive, which owners already use; the cost is a second Google sign in for owners who use both.
Header: GCP project
A) Separate Gmail project (recommended)
A second Cloud project, desktop client and consent screen just for Gmail, keys added by CI like today. Effort S, risk low, reuses googleAuth.ts as is. ✅ Calendar and Drive stay outside the yearly Gmail check ✅ its own 100 user cap and review clock. ❌ An owner using Calendar and Gmail signs in to Google twice.
B) Add Gmail to dontbemichael1
Add the Gmail scope to the verified project and submit it for restricted review. Effort S, risk medium. ✅ One project and one consent screen ✅ one sign in could later cover mail, calendar and drive. ❌ The yearly Gmail check then covers the project Calendar and Drive run on, and whether the added scope reopens review is unconfirmed.

## Answered decision D2 (GS-3): Keep IMAP, token login
Commitment comparison:
```text
Commitment            | Source/approval or pending | Current (plan)          | A                         | B
Scope                 | pending GS-3               | mail.google.com         | mail.google.com           | gmail.modify + gmail.send
Protocol              | pending GS-3               | IMAP/SMTP XOAUTH2       | IMAP/SMTP XOAUTH2         | Gmail REST API
Mail engine change    | mail.ts 2556 lines         | credential only         | credential only           | rewrite read/search/archive/send for Gmail
Restricted + CASA     | Google pages               | yes                     | yes                       | yes (both restricted)
Minimum scope risk    | Cloud FAQ                  | Google may ask for API  | Google may ask for API    | lower
Other providers       | MailService                | one engine              | one engine                | two engines
```
Note: options differ in kind, not coverage — no completeness score.

Question: D2 — GS-3: How should Gmail be read and sent once signed in? Project: Don't Be Michael, Gmail Sign in with Google. ELI10: Today the app talks to Gmail the old way (IMAP to read, SMTP to send) with a password. With Google sign in we can keep that same way and just hand Google a sign in token instead of the password, or switch to Google's own Gmail API. Both need the same yearly security check. Google's FAQ warns an app asking for full mail access may be told to use the narrower Gmail API instead. Stakes: the old way changes a few call sites; the API means rewriting how the team reads, searches, archives and sends Gmail. Both open Google's own sign in page in the browser; only the consent line differs. Recommendation: A because it reuses the whole tested mail engine and every other provider keeps sharing it; if Google pushes back on the scope, we move then, with Google's reason in hand.
Header: Gmail path
A) Keep IMAP, token login (recommended)
Ask for mail.google.com and log in to IMAP and SMTP with the token (XOAUTH2); only the credential changes. Effort M, risk medium, reuses the full mail engine. ✅ Every tested mail feature works unchanged for Gmail ✅ one engine for all providers. ❌ Google's consent screen says "Read, compose, send, and permanently delete all your email", and Google may judge the scope too broad and ask for the Gmail API, a rewrite then.
B) Rewrite on the Gmail API
Ask for gmail.modify and gmail.send and call Google's Gmail API for Gmail mailboxes. Effort XL, risk high, little reuse. ✅ Softer consent line ("Read, compose, and send emails"), likelier to pass the minimum scope rule ✅ no long lived mail sockets. ❌ Rewrites reading, search, labels, archive, keep in inbox and send for Gmail only, two engines to keep.

### Step 0E. Mode

HOLD SCOPE, owner's answer 2026-12-16 (recommended was SCOPE REDUCTION at about 17 files
[estimated]). Logged as `plan-ceo-review-mode`, auto_decided false.

### Step 0G. Hold scope checks

1. Complexity: about 17 files [estimated] (shared/mailboxes.ts, shared/google.ts, main/mail.ts,
   main/google.ts, main/index.ts, preload/index.ts, AddMailboxDialog.tsx, MailboxesSettings.tsx,
   en.json, electron.vite.config.ts, release.yml, 3 tests, google-verification.md, FEATURES.md, this
   doc). No new service or class: the sign in, token cache and needs attention code all exist.
   The fewer moving parts question is where the token lives (GS-5, Section 1).
2. Deferrable without blocking: the "Switch to Sign in with Google" offer on existing app password
   mailboxes. Flagged only; kept, since the owner chose HOLD over the reduction.
3. Invariants kept: dark until Google approves (plan step 5); a refused sign in marks the mailbox
   Needs attention like a wrong app password (plan step 3); app password works in builds without
   Google (G4); existing app password mailboxes keep working (plan step 4).

**GS-2 consequence (repair, in scope by HOLD rule 3):** the plan kept Gmail dark by leaving the key
out of builds. The `dontbemichael1` key already ships in official builds, so that gate no longer
exists. Gmail sign in needs its own build flag, off until Google approves (GS-6).

### Step 0I. Temporal interrogation

```
HOUR 1 (foundations)   Where the refresh token lives: the mailbox (mail:<id>) or the signed in
                       Google account (google:<id>) (GS-5). The build flag that keeps it dark (GS-6).
                       Testing status tokens die after 7 days: develop with the project published,
                       Gmail scope added but unverified, own accounts only (lifetime cap 100).
HOUR 2-3 (core)        Every place that reads the password: imap(), send, test(), save, error words.
                       The scope can be unticked on Google's screen: check the granted scope.
                       The account picked at Google may not be the mailbox address.
HOUR 4-5 (integration) XOAUTH2 failures look different from a bad password (Gmail answers
                       "Invalid credentials" with a base64 JSON status); classifyMailError words say
                       "app password". Does a Gmail IMAP session survive its token's hour? (verify)
HOUR 6+ (polish/tests) Demo video for Google; privacy policy Gmail limited use and AI wording
                       (website repo, separate deploy); google-verification.md form text; tests with
                       a fake token endpoint and fake IMAP.
```
Effort: human team about 4 to 5 days of code; CC plus gstack about 2 to 3 hours. Google review:
weeks, owner side, outside both.

| ID and owner | Contract and evidence | Current | Proposed | Status | Exact approval and scope |
|---|---|---|---|---|---|
| GS-6 Section 9 | Gmail sign in stays dark until Google approves (plan step 5) | Gate was "Gmail key absent"; GS-2 removed it | Build flag `GMAIL_SIGNIN` (CI env, off by default, like `WINDOWS_RELEASE`); off: the Gmail scope is never requested and the dialog shows app password only | approved | Owner rule 2026-10-27, flags and rollout are small mechanics (take the recommendation); repairs the plan's own invariant |

## Review sections

### Section 1. Architecture

```
 Renderer                          Main process                                  Google
 AddMailboxDialog ──IPC──> mail:googleSignIn ──> googleAuth.signIn(scope mail) ──> accounts.google.com
  (Gmail tile:                    │                 (PKCE, 127.0.0.1 loopback)  <── code
   Sign in with Google            │               exchangeCode ───────────────────> oauth2 token
   | app password link)           ▼
                           token home (GS-5) ── secret store (safeStorage)
                                  │
 md-mail tools ──broker──> MailService.imap()/send()
                                  │ credential(id): app password  OR  GoogleTokens.get() ──> oauth2 token
                                  ▼
                     imapflow {user, accessToken} / nodemailer {type:'OAuth2'} ──> imap/smtp.gmail.com
                                  │ auth refused
                                  ▼
                     note() -> markMailboxStatus(needs-attention)  -> Settings, Needs you
```

Mailbox credential state (new):
```
            sign in ok + scope has mail + email == address
 [none] ─────────────────────────────────────────────────> [token connected]
   │ app password saved                                        │ refresh invalid_grant / XOAUTH2 refused
   ▼                                                           ▼
 [password connected] <── owner uses app password ── [token needs attention] ── sign in again ──┐
   │ (switch offer) sign in ok ──> [token connected]             ▲                               │
   └──────────────────────────────────────────────────────────── └───────────────────────────────┘
 Invalid: token mailbox whose address != the signed in email (refused at save, never stored).
 Invalid: token mailbox in a build without the key or with the flag off: keeps working if a token
          exists and the key is present; with no key it shows needs attention "needs an official
          download" (KEY_REFUSED words), never a raw Google error.
```

Findings:
1. **WARNING, coupling from GS-2.** Calendar, Drive and now Gmail share one client. At Google a
   grant is per account and client: revoking any refresh token for that pair removes the app's
   access for the account, so removing a Gmail mailbox would sign Calendar and Drive out for that
   account, and removing the Google account in Settings would cut the mailbox. The plan is silent.
   Owner of the choice: GS-5. (Revocation scope: Google's revoke docs, verify on a test account.)
2. Scaling: per mailbox, one refresh per hour at most (GoogleTokens caches, one in flight). No
   concern at 10x or 100x.
3. Single points of failure: Google's token endpoint (network kind, not needs attention; already
   handled by GoogleTokens); the build key (refused key marks every Google account and token
   mailbox; KEY_REFUSED words exist).
4. Rollback: turning `GMAIL_SIGNIN` off hides the sign in choice only; mailboxes already signed in
   keep working, since the key and token are still there. A broken release rolls back by the
   previous build; token mailboxes in an older build without token support must not crash (GS-7,
   Section 9).
5. Value test: no report or audit artifact added. n/a.

| GS-R1 owner | Requirement: one business signs in several Gmail accounts, each a mailbox, each granted to different members ("a key advantage to manage our own connector") | Holds today: `mailboxes[]`, `google[]`, per mailbox email grants | Keep in every option and test | approved | Owner, D3 reply 2026-12-16 |
| GS-5 Section 1 | Where a Gmail mailbox's sign in lives | **Linked to the Google account** (`google:<accountId>`); the mailbox stores `auth: 'google'` and `googleAccountId` | | approved | D3 answer 2026-12-16 "Link to the Google account (recommended)", asked twice; the first reply set GS-R1. Scope: one sign in per account; removing a mailbox never revokes; removing the account warns, then linked mailboxes need attention |

## Answered decision D3 (GS-5): Link to the Google account
Commitment comparison:
```text
Commitment                 | Source/approval or pending | Current (plan) | A (linked account)                 | B (own token)
Token home                 | pending GS-5               | unstated       | google:<accountId>                 | mail:<mailboxId>
Sign ins per Google account| GS-2 one client            | unstated       | one: Gmail, Calendar, Drive         | two (mailbox, Settings)
Remove mailbox             | Google grant per client     | unstated       | keeps the account; no revoke        | revoke only if no account or mailbox uses the email
Remove Google account      | removeGoogleAccount        | unstated       | warns, then the mailbox needs attention | must not revoke while a mailbox uses the email
Needs attention            | MB-7, GoogleAccount.status | unstated       | one status, shown on both rows      | two statuses that fail together
Member grants              | G8, email capability       | unchanged      | unchanged (mail grants stay email)  | unchanged
Code                       | google.ts, mail.ts         | n/a            | M: account gains a mail flag        | S: mail.ts token store + guards
```
Note: options differ in kind, not coverage — no completeness score.

Question: D3 — GS-5: Where should a Gmail mailbox's Google sign in live? Project: Don't Be Michael, Gmail Sign in with Google. ELI10: Because Gmail now shares the Calendar and Drive key (your D1 answer), Google treats them as one permission per Google account: signing out one signs out all of them. We can model that honestly, with the mailbox pointing at the Google account in Settings, or give the mailbox its own copy of the sign in and add guards so removing one never silently breaks the other. Stakes: with own copies, an owner can remove a mailbox and find Calendar signed out, unless every remove path checks the other. Both keep your requirement GS-R1: several Gmail accounts in one business, each mailbox granted to different members, as today. Recommendation: A because it matches how Google really works, so there is one sign in, one status and one remove rule instead of two copies that must be kept from breaking each other.
Header: Token home
A) Link to the Google account (recommended)
Signing in a Gmail mailbox signs in (or reuses) that Google account in Settings, now also holding Gmail; the mailbox points at it. Effort M, risk low, reuses saveGoogleSignIn, GoogleTokens and removal. ✅ One sign in per account covers Gmail, Calendar and Drive; each Gmail mailbox still granted to its own members ✅ one status and one remove rule, matching Google. ❌ Removing that Google account in Settings also disconnects the mailbox (after a warning).
B) Mailbox keeps its own token
The mailbox stores its own refresh token like it stores the app password today. Effort S, risk medium, reuses googleAuth.ts only. ✅ Mail code stays separate from Google Settings ✅ smaller change. ❌ Two copies of one Google permission: every remove path needs a guard, or signing out one silently breaks the other.

GS-5 applied: the mailbox stores `auth: 'google'` and `googleAccountId`; the Google account gains a
`mail: true` flag (from the granted scope), kept **outside** `GOOGLE_SERVICES`, so Capabilities never
shows a Google "Gmail" grant and mail grants stay per mailbox (GS-R1). Finding 1 is resolved by GS-5.

### Section 2. Error and rescue map

```
CODEPATH                          | WHAT CAN GO WRONG                              | KIND
----------------------------------|------------------------------------------------|---------------------------
mail:googleSignIn (IPC, new)      | flag off / no key                              | refused before the browser
                                  | another Google sign in open                    | googleSigningIn (index.ts:5469)
                                  | cancelled, timeout, admin_policy_enforced      | SignInResult (googleAuth.ts)
                                  | Gmail unticked on Google's screen              | scope lacks mail.google.com (NEW)
                                  | signed in as another address                   | email != mailbox address (NEW)
                                  | IMAP off for the Workspace domain              | test login text (NEW words)
                                  | secret store refuses                           | setSecret !ok (existing words)
MailService credential(id) (new)  | refresh invalid_grant                          | GoogleAuthError invalid_grant
                                  | key refused                                    | GoogleAuthError invalid_client
                                  | Google unreachable                             | GoogleAuthError network
                                  | account removed, mailbox still linked          | no account (NEW)
                                  | account no longer has mail                     | mail flag false (NEW)
imap()/send with token            | XOAUTH2 refused (stale cached token)           | authenticationFailed / 535
classifyMailError                 | token mailbox gets "app password" words        | wording GAP
saveGoogleSignIn (Settings path)  | Gmail unticked on a later Calendar sign in     | mail flag drops (NEW)
```
```
FAILURE                    | RESCUED | ACTION                                         | OWNER SEES
---------------------------|---------|------------------------------------------------|------------------------------------------
Gmail unticked             | Y (new) | nothing stored                                 | "Google did not give access to Gmail. Sign in again and leave Gmail ticked."
Other address              | Y (new) | nothing stored                                 | "You signed in as X. Sign in as <address>, or add X as its own mailbox."
IMAP off for domain        | Y (new) | provider-blocked                                | "IMAP is off for this Google Workspace account. The admin turns it on in the Google Admin console."
invalid_grant              | Y       | account and linked mailboxes needs attention   | "Google no longer accepts this sign in. Sign in again."
invalid_client             | Y       | KEY_REFUSED_REASON                             | existing words
network                    | Y       | MailError network, no status change            | "Couldn't reach Google..." on the call
account removed            | Y (new) | mailbox needs attention                        | "Its Google account was removed in Settings. Sign in again."
mail flag false            | Y (new) | mailbox needs attention                        | "Gmail access was turned off at Google. Sign in again."
XOAUTH2 refused            | Y (new) | forget cached token, one retry with a fresh one, then auth | needs attention, Google words
app password words         | GAP->Y  | classifyMailError takes the auth kind          | token mailboxes never told about app passwords
```
No catch all added. Every new rescue sets a status or returns plain words; none swallows.

### Section 3. Security and threat model

| Threat | Likelihood | Impact | Mitigated |
|---|---|---|---|
| Refresh token with full mail power leaks | Low | High | Same as the app password today: safeStorage, main process only, never in the window (googleAuth.ts:12). Equal power, not more. |
| Gmail becomes a Google grant in Capabilities, bypassing per mailbox email grants | Med | High | GS-5 applied: `mail` stays out of `GOOGLE_SERVICES`; `googleAccess` unchanged; test asserts no md-google tool reaches mail. |
| Mailbox named sales@ runs on personal@ (wrong sender) | Med | Med | Email must equal the mailbox address; refused otherwise (XOAUTH2 needs it anyway). |
| Removing in one business revokes another business's sign in | Low | High | Existing `usedElsewhere` rule (google.ts:657) covers linked mailboxes; removing a mailbox never revokes (GS-5). |
| Google limited use: mail text goes to the member's AI engine; a consumer AI plan may train on chats | Med | High (verification refused or access pulled) | Not code. Owner must state in the privacy policy and Google's form that Gmail data only serves the owner's own team, is never used to train models by the app, and goes to the AI service the owner chose. **Owner verifies before submitting.** |
| Loopback hijack, code interception | Low | High | Existing PKCE S256 and one use listener. |
Secrets: no new secret (GS-2). Logs carry mailbox id, account id and failure kind; never tokens.

### Section 4. Data flow and interaction edge cases

```
address ──> VALIDATE (gmail or workspace, GMAIL_SIGNIN on, key present, no sign in open)
   │           └ fail: dialog shows app password only, or the open sign in words
   ▼
signIn(login_hint=address, scopes = identity + mail.google.com)
   │           └ cancelled / timeout / admin policy: existing words, nothing stored
   ▼
CHECK granted scope has mail.google.com ── no ──> "leave Gmail ticked", nothing stored
CHECK email == address ──────────────────── no ──> "signed in as X", nothing stored
   ▼
TEST IMAP + SMTP with the fresh access token ── fail ──> classified words, nothing stored
   ▼
PERSIST saveGoogleSignIn (account + mail flag + secret) THEN mailbox {auth:'google', googleAccountId}
   │           └ secret store refuses: nothing saved, existing words
   ▼
connected (mailbox and account rows)
```
Test before persist, so a failed test leaves no half mailbox. Encoding: addresses compared
lowercased and trimmed.

Async ordering (invariant: a mailbox marked connected has an account whose stored token grants mail):
```
op A: mailbox sign in (Gmail)        op B: Settings sign in (Calendar)     state: account.mail
 start, browser                       start blocked: googleSigningIn         -
 save mail=true                                                              true
                                      start, consent, Gmail unticked
                                      save: scope lacks mail -> mail=false    false -> linked mailbox
                                                                             needs attention (rescue)
Other order: B saves first (mail=false, no mailbox yet), A saves mail=true.   true
```
One sign in at a time (shared `googleSigningIn`) prevents overlap; saves run on the main thread.
Regression proof: both orders with a fake token endpoint returning chosen scopes.

| Interaction | Edge case | Handled | How |
|---|---|---|---|
| Sign in with Google | double click | Y | shared `googleSigningIn` guard (index.ts:5479) |
| Sign in with Google | dialog closed mid sign in | GAP->Y | late success discarded unless the dialog is still waiting; Cancel stops the listener |
| Sign in with Google | browser tab closed | Y | existing reopen (`google:reopen`) |
| Sign in | address already a mailbox | Y | existing duplicate rule; a token mailbox in needs attention offers Sign in again |
| Switch existing mailbox | switch fails | Y | app password kept until the token test passes, then deleted |
| Remove Google account | linked mailboxes | Y | warning names them; they go needs attention (GS-5) |
| Several Gmail accounts | five mailboxes, five accounts | Y | GS-R1, one account row each, grants per mailbox |

### Section 5. Code quality

- `MailDeps.getPassword` becomes `getCredential(id)` returning a password or an access token;
  `imapOptions` / `smtpOptions` take that credential. One seam, no second engine.
- Reuse `saveGoogleSignIn`, `GoogleTokens`, `removeGoogleAccount`; no new token cache.
- `servicesFromScopes` stays services only; a separate `hasMailScope(scope)` sets the flag.
- No generic provider OAuth framework for Microsoft now (HOLD).
No other issues.

### Section 6. Tests

```
NEW THING                              | TYPE        | HAPPY                    | FAILURE                         | EDGE
---------------------------------------|-------------|--------------------------|---------------------------------|------------------------
imapOptions/smtpOptions with token     | unit        | accessToken / OAuth2 set | password path unchanged         | no pass key leaks into token options
mail:googleSignIn flow                 | integration | mailbox + account saved  | unticked, other address, test fail: nothing saved | flag off, no key: refused
credential(id) refresh                 | unit        | token from GoogleTokens  | invalid_grant: both rows marked | network: no status change
XOAUTH2 stale token                    | unit        | one retry succeeds       | second refusal: needs attention | no retry loop
classifyMailError by auth kind         | unit        | token words              | app password words unchanged    | IMAP off text
remove account with linked mailbox     | unit        | mailbox needs attention  | usedElsewhere: no revoke        | mailbox removal never revokes
scope ordering (Section 4)             | unit        | both orders              |                                  |
GS-R1 several accounts                 | integration | 3 mailboxes, 3 members   | member A cannot reach B's mailbox | same account twice refused
md-google never reaches mail           | unit        | googleAccess refuses     |                                  | "mail" tool name unknown
```
Assertions: `no_claim=Google's real consent and Gmail servers (fake token endpoint and fake IMAP; a
manual sign in on the owner's test account covers them before the flag goes on)`.
2am Friday test: a real sign in on a test account in a dev build, read, archive, send.
Flakiness: none time based beyond the injected clock in GoogleTokens.

### Section 7. Performance

One refresh per account per hour, shared with Calendar (one cache). One extra IMAP and SMTP login
at sign in. No issues found.

### Section 8. Observability

- Main log lines: sign in start, each refusal kind, saved; credential refresh failure kind. Ids
  only, never tokens.
- Auto failure reports (owner rule 2026-12-08): add the mailbox auth kind and the failure kind as
  fixed words, so a Gmail token failure is told apart from an app password one.
- Owner sees status on the mailbox row and the Google account row; Needs you carries it as today.
No dashboards (desktop app).

### Section 9. Deployment and rollout

1. Ship code with `GMAIL_SIGNIN` off (GS-6). Official builds request the Gmail scope nowhere.
2. Website privacy policy: Gmail limited use and AI wording (separate repo; its push is a
   production deploy, owner approves).
3. Add `mail.google.com` to `dontbemichael1` data access; record the demo video from a dev build
   with the flag on (project published, so tokens do not die in 7 days; own accounts only, lifetime
   cap 100).
4. Submit restricted scope verification; CASA when Trust and Safety asks.
5. On approval: set `GMAIL_SIGNIN=on` in release.yml; the next release turns it on.
Rollback: flag off hides new sign ins, existing token mailboxes keep working. An older build that
meets a token mailbox (GS-7): `password()` throws "no saved password", the mailbox shows needs
attention, nothing crashes (mail.ts:582). Verified by reading; a test pins it.
Post release check: one real sign in on the owner's test account, read, send, then Calendar on the
same account still works.

| GS-7 Section 9 | Older build meets a token mailbox | Shows needs attention, no crash | keep; one test | approved | Owner rule 2026-10-27 (small mechanics) |

### Section 10. Long term

- Debt: two auth kinds per Gmail mailbox for good (G4 needs the password path). Yearly CASA
  recertification is owner operations debt: put the date in the owner's calendar.
- Path: the credential seam lets Microsoft XOAUTH2 follow without touching the engine.
- Reversibility 4/5: the flag turns it off; a Google side approval cannot be undone, harmlessly.
- 1 year question: clear if `getCredential` and the auth kind are the only branches.

### Section 11. Design and UX (UI scope: Add mailbox dialog, mailbox row, Google account row)

```
Gmail tile ──> [Sign in with Google]  (InfoTip: no app password needed)
                 │                └─ small link "Use an app password instead" -> today's steps
                 ▼
         Waiting: "Finish in your browser…" + Reopen + Cancel (design review: Cancel and Escape stop the sign in)
                 │ ok                     │ refused
                 ▼                        ▼
         Mailbox row: address, "Signed in with Google"   Same dialog, plain reason, Sign in again
                 │ later refused
                 ▼
         Needs attention on the mailbox row and the Google account row, "Sign in again"
```
| Feature | Loading | Empty | Error | Success | Partial |
|---|---|---|---|---|---|
| Sign in | Finish in your browser | n/a | reason + Sign in again | row added | Gmail unticked: reason |
| Mailbox row | n/a | n/a | needs attention + Sign in again | Signed in with Google | n/a |
| Google account row | n/a | n/a | needs attention | lists Gmail with Calendar, Drive | n/a |
Fields only, explanations behind an InfoTip; no dashes in copy (owner rules). Keyboard: the Sign in
button is the dialog's default. Consider `/plan-design-review` before building.

### Outside voice

Owner chose "Codex, DeepSeek profile" (2026-12-16). `codex exec -p deepseek-review -s read-only`
ran on the plan and **timed out at the five minute limit** with no verdict. Owner rule (Codex
memory): no fallback to another model, so outside coverage is **unavailable**. No findings to
integrate.

### TODO choices

None. HOLD SCOPE: every gap found is a repair inside the accepted scope. Related existing TODO
"Point a Gmail mailbox at Google sign in" (TODOS.md:180) is partly met by GS-5 for signed in
mailboxes; close it when this ships.

Approval readiness: PASS. Rows checked: GS-1 (owner command), GS-2 (D1), GS-3 (D2), GS-4 (owner rule
2026-10-27), GS-5 (D3), GS-6 (owner rule 2026-10-27), GS-7 (owner rule 2026-10-27), GS-R1 (owner D3
reply). Repairs in Sections 2 to 11 apply only these answers and HOLD rule 3.

## Review outputs

### NOT in scope
- Separate Gmail Cloud project: rejected, D1 ("Add Gmail to dontbemichael1").
- Gmail API rewrite: rejected, D2; revisit only if Google demands it.
- Mailbox keeps its own token: rejected, D3.
- Microsoft sign in, Workspace admin early access before approval: not proposed (HOLD SCOPE).
- Deferred to TODOS.md: none.

### What already exists
See Step 0B: `googleAuth.ts` sign in and `GoogleTokens`, `saveGoogleSignIn` / `removeGoogleAccount`
/ `usedElsewhere`, the `googleSigningIn` guard and `google:reopen`, `MailService.note` and
`markMailboxStatus`, the Google needs you card (`raiseGoogleCard`), build key injection. All reused.

### Dream state delta
After this: Gmail signs in with Google behind one account sign in, Calendar and Drive on the same
account; the credential seam is ready for Microsoft. Left for the 12 month ideal: Microsoft sign
in, and app passwords only for small hosts.

### Failure modes registry
```
CODEPATH            | FAILURE MODE           | RESCUED | TEST | USER SEES                   | LOGGED
--------------------|------------------------|---------|------|-----------------------------|-------
mail:googleSignIn   | Gmail unticked         | Y       | Y    | leave Gmail ticked          | Y
mail:googleSignIn   | other address          | Y       | Y    | signed in as X              | Y
mail:googleSignIn   | test login fails       | Y       | Y    | classified words            | Y
mail:googleSignIn   | dialog closed mid way  | Y       | Y    | nothing saved               | Y
credential(id)      | invalid_grant          | Y       | Y    | needs attention, both rows  | Y
credential(id)      | key refused            | Y       | Y    | KEY_REFUSED words           | Y
credential(id)      | Google unreachable     | Y       | Y    | network words, no status    | Y
credential(id)      | account removed        | Y       | Y    | needs attention             | Y
credential(id)      | mail flag dropped      | Y       | Y    | needs attention             | Y
imap()/send         | stale token            | Y       | Y    | one retry, then attention   | Y
classifyMailError   | IMAP off for domain    | Y       | Y    | admin turns IMAP on         | Y
older build         | token mailbox          | Y       | Y    | needs attention, no crash   | Y
Google review       | scope refused / CASA   | n/a     | n/a  | flag stays off; owner told  | owner
```
13 rows, 0 CRITICAL GAPS (all rescues are planned work, not existing code).

### Diagrams
Architecture, sign in data flow with shadow paths, credential state machine, async ordering, error
map, rollout sequence, UI flow. Stale diagram audit: `google-workspace.md:47` sign in flow still
accurate; other matches in touched files are section dividers. 0 stale.

## Implementation Tasks
Synthesized from this review's findings. Each task derives from a specific
finding above. Run with Claude Code or Codex; checkbox as you ship.

- [ ] **T1 (P1, human: ~3h / CC: ~10min)** — shared — Mailbox auth kind and Gmail scope
  - Surfaced by: Section 1 GS-5; Section 3 grant bypass
  - Files: src/shared/mailboxes.ts, src/shared/google.ts
  - Verify: unit tests; `googleAccess` refuses any mail tool; `GOOGLE_SERVICES` unchanged
- [ ] **T2 (P1, human: ~1h / CC: ~5min)** — build — `GMAIL_SIGNIN` flag, off by default
  - Surfaced by: Step 0G GS-6
  - Files: electron.vite.config.ts, .github/workflows/release.yml
  - Verify: a build without the env never asks Google for the Gmail scope (test on scopes)
- [ ] **T3 (P1, human: ~6h / CC: ~20min)** — main/mail — Credential seam and token login
  - Surfaced by: Premise table (five call sites); Section 2 retry and wording gaps
  - Files: src/main/mail.ts
  - Verify: options tests, stale token retry test, classifyMailError by auth kind, IMAP off words
- [ ] **T4 (P1, human: ~8h / CC: ~30min)** — main — Gmail sign in IPC, linking, removal, switch
  - Surfaced by: Sections 1, 2, 4 (scope and address checks, test before persist, cancel, account removal, switch keeps the app password until the test passes)
  - Files: src/main/index.ts, src/main/google.ts, src/preload/index.ts
  - Verify: integration tests for every Section 2 row; both orderings of Section 4
- [ ] **T5 (P1, human: ~6h / CC: ~25min)** — renderer — Add mailbox, mailbox row, Google row
  - Surfaced by: Section 11
  - Files: src/renderer/src/components/AddMailboxDialog.tsx, MailboxesSettings.tsx, GoogleSettings.tsx, src/renderer/src/i18n/locales/en.json
  - Verify: dev build with the flag on, manual sign in on a test account; no dashes in copy
- [ ] **T6 (P1, human: ~6h / CC: ~25min)** — tests — Section 6 matrix including GS-R1
  - Surfaced by: Section 6
  - Files: test/ (new mail and Google sign in tests, names to be determined)
  - Verify: `npm test` green on Mac; platform scoped where needed
- [ ] **T7 (P2, human: ~1h / CC: ~5min)** — telemetry — Auth kind and failure kind in failure reports
  - Surfaced by: Section 8
  - Files: src/shared/failureReport.ts
  - Verify: unit test of the report fields, fixed words only
- [ ] **T8 (P2, human: ~2h / CC: ~15min)** — docs — Google form text, features, privacy wording draft
  - Surfaced by: Section 3 limited use and AI; Section 9 step 2
  - Files: docs/google-verification.md, docs/FEATURES.md (privacy policy lives in the website repo)
  - Verify: owner reads the limited use and AI wording before the website deploy
- [ ] **T9 (P1, owner, Google side)** — Add the scope to dontbemichael1, demo video, submit, CASA, then flip the flag
  - Surfaced by: Section 9
  - Files: none in this repo until the flag flip in release.yml
  - Verify: Google's approval mail; then one real sign in on the release build
- [ ] **T10 (P2, human: ~30min / CC: n/a, manual)** — verify — Google revoke scope and IMAP session past the token hour
  - Surfaced by: Section 1 finding 1; Step 0I hour 4-5
  - Files: none
  - Verify: revoke one token on a test account and check Calendar; keep an IMAP session open over an hour

### Completion summary
```
  +====================================================================+
  |            MEGA PLAN REVIEW — COMPLETION SUMMARY                   |
  +====================================================================+
  | Mode selected        | HOLD SCOPE                                  |
  | System Audit         | plan only, no build on main; 1 related TODO |
  | Step 0               | HOLD; GS-1..GS-7, GS-R1 approved            |
  | Section 1  (Arch)    | 5 issues found (1 warning, resolved by GS-5)|
  | Section 2  (Errors)  | 15 error paths mapped, 1 GAPS (planned fix) |
  | Section 3  (Security)| 6 issues found, 5 High impact, 1 owner check|
  | Section 4  (Data/UX) | 7 edge cases mapped, 1 unhandled (planned)  |
  | Section 5  (Quality) | 0 issues found                              |
  | Section 6  (Tests)   | Diagram produced, 0 gaps                    |
  | Section 7  (Perf)    | 0 issues found                              |
  | Section 8  (Observ)  | 1 gaps found                                |
  | Section 9  (Deploy)  | 3 risks flagged                             |
  | Section 10 (Future)  | Reversibility: 4/5, debt items: 2           |
  | Section 11 (Design)  | 1 issues (cancel and wait state)            |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (5 items)                           |
  | What already exists  | written                                     |
  | Dream state delta    | written                                     |
  | Error/rescue registry| 15 rows, 0 CRITICAL GAPS                    |
  | Failure modes        | 13 total, 0 CRITICAL GAPS                   |
  | TODOS.md updates     | 0 items proposed                            |
  | Scope proposals      | 0 proposed, 0 accepted (HOLD)               |
  | CEO plan             | skipped by mode                             |
  | Outside voice        | codex deepseek-review, unavailable (timeout)|
  | Lake Score           | N/A (all choices differed in kind)          |
  | Diagrams produced    | 7 (arch, data flow, state, async, error, rollout, UI) |
  | Stale diagrams found | 0                                           |
  | Unresolved decisions | 0                                           |
  | Reality rows         | 7/7 rows (PLAN_REALITY), 2 unverified       |
  +====================================================================+
```

### Unresolved decisions
None. Open owner checks (not decisions): limited use and AI wording before submitting; T10.

## Eng review (2026-12-16, /plan-eng-review)

Target: this file, as decided in the CEO review (GS-1 to GS-7, GS-R1). Report file: this file.

### Scope Challenge

- Reuse: as in CEO Step 0B. Every sub-problem has existing code; nothing new is invented.
- Complexity: about 17 files [estimated], 0 new classes or services. Gate tripped (8 or more files).
  Feature cuts: none proposed (owner chose HOLD SCOPE over a reduction the same day). Structure:
  **original arrangement kept**, auto decided under the owner rule "no code arrangement questions"
  (2026-10-27); no smaller arrangement keeps the approved commitments (each file holds one
  required piece). Scope record: feature answers none; structure original (owner rule); accepted
  scope as the CEO review; pending remedies none.
- Search [Layer 2]: Google's IMAP page says a session authenticated with OAuth "is limited to
  about the validity period of the access token" (usually 1 hour), then Gmail closes it; the
  client reconnects with a fresh token. The CEO plan left this as "verify". It is now finding A1.
- TODOS: TODOS.md:180 (point a Gmail mailbox at Google sign in) is partly met; nothing blocks.
- Distribution: no new artifact. `GMAIL_SIGNIN` goes in the same build env block as
  `GOOGLE_CLIENT_ID` (release.yml:82), so Mac, Windows and Linux builds agree.
- Retrospective: no reverts on mail.ts, google.ts, googleAuth.ts, mailboxes.ts.

Findings:
1. [CRITICAL] (confidence: 8/10) src/main/mail.ts:96 — `const IDLE_CLOSE_MS = 5 * 60_000;` keeps a
   busy box open indefinitely, and googleAuth.ts caches a token until a minute before it expires
   (`until: this.now() + Math.max(0, t.expires_in - 60) * 1000`). A token box can open with one
   minute left; Gmail then closes it mid call. See A1.

REALITY: premise-table pass 9 claims, unverified=1 (alias logins) docs/designs/gmail-signin.md:69
REALITY: already-done pass origin/main has only the plan commit aed18a9e docs/designs/gmail-signin.md:1
REALITY: surface-check pass imapflow authOauth, nodemailer xoauth2, release.yml env block present .github/workflows/release.yml:82
REALITY: binding-decisions pass GS-1..GS-7 and GS-R1 kept; owner rules (no arrangement questions, small mechanics) applied docs/designs/gmail-signin.md:193
REALITY: numbers finding 1 hour session [measured: Google IMAP page]; 5 minute idle [measured: src/main/mail.ts:96]; 17 files [estimated] src/main/mail.ts:96
REALITY: deferred-asks pass no linked issue docs/designs/gmail-signin.md:1
REALITY: pr-count pass one PR on the running branch, no ship-policy docs/designs/gmail-signin.md:1

### 1. Architecture

[CRITICAL] (confidence: 8/10) src/main/mail.ts:96 — **A1, token sessions end hourly.** Quote:
`const IDLE_CLOSE_MS = 5 * 60_000;` and googleAuth.ts `until: this.now() + Math.max(0, t.expires_in - 60) * 1000`.
Remedy, carried under GS-3 ("every tested mail feature works unchanged"), no new choice:
`GoogleTokens.get(accountId, { minValidMs })` refreshes early so a new connection's token has at
least 10 minutes left, and returns its expiry; a token box records `retireAt = expiry - 2 min`;
`imap()` treats a box past `retireAt` as unusable and reconnects between calls (calls are bounded by
`CALL_TIMEOUT_MS = 30_000`, so none straddles the cut). A "session expired" close mid call is
classified `network` (no needs attention) and the next call reconnects.

[INFORMATIONAL] (confidence: 8/10) src/main/index.ts:5469 — **A2, design twice.**
`let googleSigningIn = false;` and `let googleSignInUrl: string | null = null;` belong to the one
browser sign in.
```
Shape A (picked)                                  Shape B
main: mail:googleSignIn(address)                  renderer: google:signIn(['mail'], address)
  runBrowserSignIn(scopes, hint)  (shared)                  then mail:save({auth:'google', accountId})
  check scope, check email                         main: test, save mailbox
  test IMAP+SMTP with the fresh token
  saveGoogleSignIn, then save mailbox
```
A hides the whole order (check, test, then persist) behind one call; B leaks it to the renderer
and saves the account before the mailbox test, breaking "test before persist" (CEO Section 4).
Red flags on A, each fixed in the plan (owner rules: no arrangement questions; small mechanics):
- #6 two ways: `google:signIn` and `mail:googleSignIn` both run the browser flow. One helper
  `runBrowserSignIn(scopes, loginHint)` owns `googleSigningIn` and `googleSignInUrl`; both IPCs call it.
- #5 split ownership: mailbox status and Google account status. One function
  `mailboxNeedsAttention(cfg, rec)` (linked account needs attention, or the mailbox's own status)
  feeds `grantPaused` (mailboxes.ts:308) and the rows; the account's status stays owned by google.ts,
  mailbox only failures (IMAP off) by `MailService.note`. Signing the account in again clears linked
  mailboxes with no fan out write.
- #8 hand synced list: the Gmail scope constant sits beside `GOOGLE_SCOPES` (shared/google.ts:26);
  `hasMailScope` lives in the same file.

[INFORMATIONAL] (confidence: 5/10) docs/designs/gmail-signin.md (CEO Section 4) — Medium confidence,
verify: a mailbox saved today under a Gmail alias would fail the email check. Added to T10.

Dispositions: A1 accepted (carried under GS-3); A2 accepted (owner rules 2026-10-27); alias check
pending verification (T10), no behavior change.

### 2. Code quality

[INFORMATIONAL] (confidence: 9/10) src/main/mail.ts:1567 — `if (!this.deps.getPassword(m.id)) return { id: m.id, address: m.address, canSend: false, reason: 'This mailbox has no saved password. Fix it in Settings.' };`
A token mailbox would list as unable to send. The send check branches on the auth kind. Carried
under GS-3.

[INFORMATIONAL] (confidence: 9/10) src/main/index.ts:1266 — `getPassword: (id) => integrations.getSecret(secretRefForMailbox(id)),`
Ten test files inject `getPassword`. Keep it, and add `getAccessToken(id, minValidMs)`; MailService
picks by `rec.auth`. Smaller diff than renaming to `getCredential`; replaces that word in CEO T3.
Owner rule (small mechanics).

Shared code: `runBrowserSignIn` has one existing caller (index.ts:5476) and one proposed (the
mailbox sign in, plan step 3). Moves about 20 lines, adds about 8; net about 12 saved, and the
guard can no longer drift. No other extraction.

Dispositions: both accepted under the rules cited.

### 3. Tests

Framework: `npm test` (`node tools/run-tests.cjs`), files `test/*.test.cjs`.

```
CODE PATHS                                              USER FLOWS
[+] googleAuth.ts GoogleTokens.get(minValidMs)          [+] Add Gmail mailbox with Sign in with Google
  ├── [GAP] refresh early when under minValid             ├── [GAP] happy: browser, consent, row added
  └── [GAP] expiry returned                               ├── [GAP] Gmail unticked: reason, nothing saved
[+] main runBrowserSignIn (moved)                         ├── [GAP] other account: reason, nothing saved
  └── [★★ TESTED via google tests] guard, reopen          ├── [GAP] test login fails: nothing saved
[+] finishGmailSignIn (pure, main)                        └── [GAP] dialog closed: late result dropped
  ├── [GAP] scope lacks mail                            [+] Switch an app password mailbox
  ├── [GAP] email != address                              └── [GAP] password kept until token test passes
  ├── [GAP] test fails, nothing persisted               [+] Later failures
  └── [GAP] persist order account then mailbox            ├── [GAP] refused refresh: both rows attention
[+] mail.ts                                               ├── [GAP] account removed: mailbox attention
  ├── [GAP] imapOptions/smtpOptions with token            └── [GAP] sign in again clears both
  ├── [GAP] box past retireAt reconnects                [+] Several Gmail accounts (GS-R1)
  ├── [GAP] stale token: one retry, then attention        └── [GAP] 3 mailboxes, 3 members, no cross reach
  ├── [GAP] canSend by auth kind (mail.ts:1567)
  ├── [GAP] classifyMailError words by auth kind, IMAP off
  └── [★★★ TESTED] password path (mail-integration, mail-edges, lifecycle tests): regression guard
[+] shared mailboxNeedsAttention / grantPaused
  └── [GAP] account status pauses grants
[+] googleAccess never reaches mail  [GAP]
COVERAGE: 1/24 paths tested (existing password path)  |  GAPS: 23, all planned below
```
Regression contract (carried, CEO plan step 4 and GS-4): app password mailboxes keep the same
options, errors and words; the existing mail tests must pass unchanged.

Planned tests (each fails on a named regression):
- `test/gmail-signin.test.cjs` (new): finishGmailSignIn table: unticked, other address, test fail,
  secret refused, success order. Value: protects=nothing saved unless scope, address and test pass;
  fails_when=a check is dropped or persist moves before the test; why_new=no mailbox sign in exists;
  seam=none (pure function, fake deps); no_claim=Google consent and Gmail servers (fakes; unit only)
- `test/mail-token-auth.test.cjs` (new): options with token, canSend by auth kind, retireAt
  reconnect, one stale token retry, words by auth kind, IMAP off text. Value: protects=token
  mailboxes read and send like password ones; fails_when=pass leaks into token options, a busy box
  outlives its token, retry loops; why_new=all mail tests use passwords; seam=none (createImap fake);
  no_claim=real Gmail session timing (fake clock and IMAP)
- `test/google.test.cjs` (extend): hasMailScope, mail flag kept outside GOOGLE_SERVICES, removal
  marks linked mailboxes, sign in again clears them, refresh early under minValid, googleAccess
  refuses mail. Value: protects=mail never becomes a Google grant and statuses follow the account;
  fails_when=mail added to GOOGLE_SERVICES or status fan out drifts; why_new=Calendar only today;
  seam=none; no_claim=Google revoke behaviour (verified by hand, T10)
- `test/capabilities-mailbox-move.test.cjs` or a new GS-R1 table: three Gmail mailboxes on three
  accounts, each granted to one member; no member reaches another's. Value: protects=GS-R1;
  fails_when=linking keys grants by account instead of mailbox; why_new=no token mailboxes today;
  seam=none; no_claim=none beyond protects
Tests made obsolete: none.
Test plan artifact: saved under ~/.gstack (path in the report).

Dispositions: all tests are required proof of approved behavior (GS-3, GS-5, GS-R1, CEO Section 2);
no new test choice.

### 4. Performance

Refreshing at 10 minutes left instead of 1 means a refresh about every 50 minutes per account
instead of 59; one extra IMAP login an hour per busy Gmail mailbox (A1). Scale: a few accounts per
business. No issues found.

### Outside voice (eng)

Owner's earlier choice reused (Codex, DeepSeek profile, read only, smaller prompt). Completed.

```
CODEX SAYS (plan review — outside voice):
════════════════════════════════════════════════════════════
- High — "Only imapOptions / smtpOptions change" is contradicted by the plan's own test matrix:
  MailService.test(rec, password) (mail.ts:1577), sendOnce calling this.password(id) (mail.ts:1505),
  ownerSenders calling getPassword (mail.ts:1567), defaultImap/defaultSmtp (mail.ts:398, 402).
- Medium — GoogleTokens.get returns Promise<string> (googleAuth.ts:258); making it return the expiry
  breaks Calendar/Drive callers unless a separate method is added.
- Medium — Google Workspace detection is promised but unspecified.
- Medium — Retiring a box needs an explicit close and evict before reconnecting.
- Medium — "session expired is classified network" is assumed, not designed.
Recommendation: Re-scope from "credential swap in two option functions" to "credential-path
refactor plus explicit token lifecycle API and Workspace detection".
VERDICT: FINDINGS
════════════════════════════════════════════════════════════
```

| # | Finding | Evidence | Disposition |
|---|---|---|---|
| O1 | Stale "only two options change" line | Recommended shape item 2; CEO premise table already marked it understated | Factual correction applied to item 2 |
| O2 | `GoogleTokens.get` signature | googleAuth.ts `async get(accountId: string): Promise<string>` | Keep `get()`; add `getFresh(accountId, minValidMs): Promise<{ token, expiresAt }>` sharing the cache and in flight map. Small mechanics (owner rule 2026-10-27), inside A1 |
| O3 | Workspace detection | mailboxes.ts:181 `return p === 'gmail' \|\| p === 'google-workspace';` | Factual: the sign in shows for the Gmail tile the owner picks (`isGoogleProvider`), custom domains included; no MX check needed. Stated here |
| O4 | Retire teardown | mail.ts:651 `private drop(id: string, expected?: ImapLike)` | Retire calls `drop(id, client)`, which closes and evicts, before the new connect. Inside A1 |
| O5 | Session expired classification | Gmail closes with a "session expired" BYE (Google IMAP page) | `classifyMailError`: `/session expired/i` maps to `network` (no needs attention); test row added to mail-token-auth. Inside A1 |

No outside finding reopens an owner decision. Cross model: both reviews flag the credential spread
beyond the two option functions (CEO premise table, eng Q1/Q2) and the token lifetime (A1); DeepSeek
adds O2, O4 and O5 as concrete mechanics, all applied.

## Decision ledger (eng)

No new owner question was needed. Every remedy is carried under an approved CEO answer or an
owner standing rule.

| ID | Remedy | Authority |
|---|---|---|
| E-A1 | Token boxes retire before their token expires; `getFresh` with 10 minutes minimum; `drop` before reconnect; "session expired" is `network` | GS-3 contract (D2) "every tested mail feature works unchanged"; mechanics by owner rule 2026-10-27 |
| E-A2 | Shape A (one `mail:googleSignIn` call), shared `runBrowserSignIn`, derived `mailboxNeedsAttention`, Gmail scope beside `GOOGLE_SCOPES` | Owner rules 2026-10-27 (no arrangement questions; small mechanics); keeps CEO "test before persist" |
| E-Q1 | Keep `getPassword`, add `getAccessToken`; canSend by auth kind | GS-3 (D2); owner rule 2026-10-27 |
| E-T | Tests in Section 3 | Required proof of GS-3, GS-5, GS-R1 and CEO Section 2; regression contract from CEO plan step 4 / GS-4 |
| E-O1..O5 | Outside findings | Factual corrections, or mechanics inside E-A1 |

Approval readiness: PASS. Checked: E-A1, E-A2, E-Q1, E-T, E-O1..O5 against D2 (GS-3), D3 (GS-5),
GS-R1 (owner D3 reply), GS-4 and the owner rule of 2026-10-27.

## Eng review outputs

### NOT in scope
- Gmail API rewrite (D2), second project (D1), mailbox own token (D3): rejected in the CEO review.
- MX based Workspace detection: not needed; the owner's tile choice decides (O3).
- No TODOs proposed.

### What already exists
`GoogleTokens` cache and in flight map (extended with `getFresh`, not rebuilt); `drop()` and the
idle timer in MailService (reused for retire); `google:signIn` guard and reopen (moved into
`runBrowserSignIn`); `grantPaused` (fed by `mailboxNeedsAttention`); the password mail tests
(regression guard, unchanged).

### Failure modes (eng additions)
| Path | Production failure | Test | User sees |
|---|---|---|---|
| Busy token box | Gmail ends the session at token expiry | mail-token-auth retireAt | nothing; reconnect between calls |
| Mid call close | "session expired" BYE | mail-token-auth classification | one network error on that call, no needs attention |
| getFresh | refresh refused | google.test | needs attention on account and mailbox rows |
| Sign in helper | Calendar and Gmail sign in at once | existing guard test | "A Google sign in is already open" |
0 critical gaps.

### Worktree parallelization strategy
| Step | Modules touched | Depends on |
|---|---|---|
| Shared types and status | src/shared | — |
| Token lifetime and mail credential | src/main (googleAuth, mail) | shared |
| Sign in flow and IPC | src/main (index, google), src/preload | shared, token lifetime |
| Screens | src/renderer | sign in flow (IPC contract) |
| Build flag and docs | build config, .github, docs | — |
| Tests | test | each step it covers |
Lane A: shared → token lifetime → sign in flow → screens (shared main modules, sequential).
Lane B: build flag and docs (independent). Launch A + B; merge B any time; tests ride with each A step.
Conflict flags: src/main/index.ts is shared by sign in flow and the existing Google IPC; keep in Lane A.

## Implementation Tasks (eng)
Synthesized from this review's findings. Each task derives from a specific
finding above. Refines CEO tasks T1 to T10; run with Claude Code or Codex; checkbox as you ship.

- [ ] **E1 (P1, human: ~2h / CC: ~10min)** — googleAuth — Add `getFresh(accountId, minValidMs)` returning token and expiry
  - Surfaced by: Architecture A1; outside O2 (googleAuth.ts `get(): Promise<string>`)
  - Files: src/main/googleAuth.ts
  - Verify: google.test refresh early under minValid; Calendar callers unchanged
- [ ] **E2 (P1, human: ~6h / CC: ~25min)** — mail — Token credential, retire before expiry, session expired words, canSend by auth
  - Surfaced by: A1, Q1, Q2, O4, O5 (mail.ts:96, :1567, :651)
  - Files: src/main/mail.ts, src/main/index.ts (MailDeps wiring)
  - Verify: test/mail-token-auth.test.cjs; existing mail tests unchanged and green
- [ ] **E3 (P1, human: ~4h / CC: ~20min)** — main — `runBrowserSignIn` helper and pure `finishGmailSignIn`
  - Surfaced by: A2 red flag 6 (index.ts:5469), CEO Section 4 test before persist
  - Files: src/main/index.ts, src/main/google.ts, src/preload/index.ts
  - Verify: test/gmail-signin.test.cjs table; Google settings sign in still works
- [ ] **E4 (P1, human: ~2h / CC: ~10min)** — shared — `mailboxNeedsAttention` feeding `grantPaused` and rows
  - Surfaced by: A2 red flag 5 (mailboxes.ts:308)
  - Files: src/shared/mailboxes.ts
  - Verify: google.test removal and sign in again cases; grant pauses follow the account
- [ ] **E5 (P1, human: ~8h / CC: ~30min)** — tests — Section 3 files including GS-R1
  - Surfaced by: Test review (23 planned paths)
  - Files: test/gmail-signin.test.cjs, test/mail-token-auth.test.cjs, test/google.test.cjs, test/capabilities-mailbox-move.test.cjs
  - Verify: `npm test`
- [ ] **E6 (P2, human: ~1h / CC: n/a, manual)** — verify — Alias login, revoke scope, hourly session on a test account
  - Surfaced by: A3 (confidence 5), CEO T10
  - Files: none
  - Verify: notes added to this doc before the flag goes on

### Completion summary (eng)
- Step 0: Scope Challenge — scope accepted as-is
- Reality rows: 7/7 applicable rows emitted (PLAN_REALITY: phase=eng rows=7/7 missing=none unverified=2 verdict=complete), 2 unverified premises (alias logins; Google revoke scope)
- Architecture Review: 3 issues found (A1 critical, A2, A3)
- Code Quality Review: 2 issues found
- Test Review: diagram produced, 23 gaps identified (all planned)
- Performance Review: 0 issues found
- NOT in scope: written
- What already exists: written
- TODOS.md updates: 0 items proposed to user
- Failure modes: 0 critical gaps flagged
- Unresolved decisions: 0 in this review
- Outside voice: codex (deepseek-v4-pro profile), completed, 5 findings, all applied
- Parallelization: 2 lanes, 1 parallel / 1 sequential
- Lake Score: N/A (no question scored for completeness)

### Suppressed findings
None below confidence 5.

## Design review (2026-12-17, /plan-design-review)

Scope: the Add mailbox dialog (Gmail tile, waiting, testing, refused, fix mode), the mailbox row in
Settings, Connections, Mailboxes, and the Google account row. DESIGN.md points to
`branding/DESIGN.md` (canonical); tokens `--cth-*` in `src/renderer/src/design/tokens.css`. Mockups
are HTML/CSS with the app's tokens (owner rule, the gstack designer is never used). Initial rating
4/10: the plan had the flow and a state table but not what the Gmail tile shows first, what Edit or
Fix does on a mailbox with no password, or how the Google row shows Gmail. Focus: all 7 passes.

Prior learnings applied: multi-gmail-per-business (10/10, 2026-12-17), mailbox-choice-visible-lines
(10/10, 2026-10-30; not triggered, no new choice here), dbm-connection-ui-pattern (6/10, 2026-09-29).

### Decisions (owner, 2026-12-17)

| ID | Decision | Answer |
|---|---|---|
| D-DR1 | What the Gmail tile shows first | **A**: Email address (prefilled as today), then one primary PixelButton "Sign in with Google" with an InfoTip; footer link "Use an app password instead" swaps in today's panel exactly (three Google steps, App password, Test and save) with "Sign in with Google instead" in the same spot. Focus starts on the tile as today; Tab reaches address, then the button. |
| D-DR2 | Buttons on a signed in mailbox row | **Dialog in fix mode, no Edit**: connected shows Keep in inbox and Remove only; needs you shows "Sign in again" (secondary), which opens the dialog titled "Fix <address>" (existing `mailboxes.dialogFixTitle`), address locked, the same button and states. |
| D-DR3 | Gmail on the Google account row | **Listed, no Allow Gmail**: Gmail is in the services list only while a mailbox uses it; InfoTip "Gmail is added and fixed in Mailboxes."; Calendar and Drive keep Allow buttons. A whole account refusal (invalid_grant) shows needs you on both rows with the same words; Gmail only lost (mail flag false) drops Gmail from the list and only the mailbox row needs you. |
| D-DR4 | Where the switch from app password lives | **Inside Edit and Fix**: on an app password Gmail row, Edit and Fix open the dialog leading with Sign in with Google; "Use an app password instead" retypes the password. The row keeps Edit and Remove. The app password is kept until the token test passes, then deleted (plan Section 4). |

### Decided under the owner rule on small choices (2026-10-27) and the less verbose UI rule

- Button: the plain primary `PixelButton` "Sign in with Google", no Google mark, the same as
  Settings, Google, which passed Google's check for `dontbemichael1`. The round 1 mockup's drawn
  mark is dropped.
- No visible hint lines (less verbose rule). InfoTip beside the button: "Google asks to read, send
  and delete mail. Members only do what you allow on their Access tab." This prepares the owner for
  Google's consent line for `mail.google.com` (both outside voices flagged it).
- Gmail unticked words (Google's checkbox shows the scope text, not "Gmail"): "Google did not give
  access to your email. Sign in again and tick the box for your email."
- Waiting: role=status "Finish in your browser…" (existing `google.signingIn`) plus "Reopen"
  (existing `google.reopen`; the plan's "Open again" is replaced). Cancel and Escape stop the sign
  in: a new cancel hook closes the loopback listener (none exists today). The browser wait keeps
  `SIGN_IN_TIMEOUT_MS` (5 minutes) and its existing words.
- Testing: existing `mailboxes.testing` words; Cancel disabled as today, bounded by
  `CALL_TIMEOUT_MS` (30 seconds), whose failure is a network reason line.
- Refused: coral alert with the reason (Section 2 words); the primary button reads "Sign in again"
  and takes focus; the footer link stays.
- Success: the dialog closes and focus returns to the row, as today. No new hint (an app password
  mailbox is also used by nobody until the Access tab grants it). The app is not brought to the
  front; the browser page already says to go back, the same as Calendar and Drive.
- Removal confirm on the Google row, shortened: "Remove <email>? Mailbox <address> stops until you
  sign in again. <names> lose access." (one clause per linked mailbox).
- Mailbox row hint reads "<service> · Signed in with Google · used by <names>"; app password Gmail
  rows read "<service> · App password · used by <names>". New keys only for "Signed in with Google"
  and "App password".
- Flag off (`GMAIL_SIGNIN`): the tile is today's panel and neither link shows.

### Pass scores

| Pass | Before | After | Why |
|---|---|---|---|
| 1 Information architecture | 4 | 9 | D-DR1 to D-DR3 set first, second, third on every surface |
| 2 Interaction states | 5 | 9 | waiting cancel, timeouts, refused focus, success, switch (D-DR4) |
| 3 Journey | 5 | 8 | storyboard below; consent prepared in the InfoTip; the browser hop stays as Calendar's |
| 4 AI slop (APP UI) | 8 | 9 | no hard rejections; invented Google mark removed |
| 5 Design system | 7 | 9 | every piece is an existing component: PixelButton, Panel, StatePill, InfoTip, MiniButton, coral alert |
| 6 Responsive and accessibility | 5 | 9 | spec below |
| 7 Decisions | 4 resolved, 0 deferred | | |

Remaining point on each: the real consent screen is only seen on a test account (T10, E6), and the
InfoTip and unticked words are checked against it then.

### Journey storyboard (adding a Gmail mailbox, flag on)

```
STEP | OWNER DOES                              | OWNER FEELS                         | PLAN SPECIFIES?
-----|-----------------------------------------|-------------------------------------|------------------------------------------
1    | Settings, Mailboxes, Add a mailbox      | "Here we go, hope it's not hard"    | yes: today's dialog, company email prefilled
2    | Sees Gmail tile picked, address filled  | relief: one button, no 16 letters   | D-DR1 (tile hierarchy)
3    | Clicks Sign in with Google              | slight unease: leaving the app      | waiting state: Finish in your browser…, Reopen, Cancel
4    | Google picks the account (login_hint)   | recognition: "that's my account"    | login_hint = typed address (eng A2)
5    | Consent screen: read, send, delete mail | alarm at "permanently delete"       | InfoTip beside the button prepares it (auto, less verbose rule)
6    | Allow; browser says go back to the app  | done, mild "now what?"              | existing loopback page words (googleAuth.ts:166)
7    | Back in the app: Testing <address>      | waiting, trust building             | mailboxes.testing words reused
8    | Dialog closes, row: Signed in with Google, connected | confidence                 | D-DR2 row words
9    | Months later: Google refuses (password change, revoke) | worry: "did mail stop?"    | needs you row, one click Sign in again (D-DR2)
```
Time horizons: 5 seconds, one dark button replaces three steps and a password; 5 minutes, the owner
comes back to a connected row with no app password made; 5 years, every Gmail mailbox and the Google
row tell one story (one sign in per account, Gmail listed with Calendar and Drive).

### Interaction states (replaces the Section 11 table)

```
FEATURE              | LOADING                         | EMPTY                 | ERROR                                  | SUCCESS                         | PARTIAL
---------------------|---------------------------------|-----------------------|----------------------------------------|---------------------------------|------------------------------
Gmail tile sign in   | Finish in your browser… Reopen; | no address: button    | coral alert + Sign in again (focused); | dialog closes, focus to row     | Gmail unticked: alert words above
                     | then Testing <address>. One sec.| disabled              | link to app password stays             |                                 |
Fix / Edit (dialog)  | same as above                   | n/a (address locked)  | same                                   | row connected; password deleted | switch fails: app password kept
Mailbox row          | n/a                             | n/a                   | needs you + reason + Sign in again     | connected, Signed in with Google| n/a
Google account row   | n/a                             | n/a                   | whole account refusal: needs you       | lists Gmail with Calendar, Drive| Gmail only lost: Gmail leaves list
```

### Responsive and accessibility

- Desktop window; the dialog keeps `width: 460, maxWidth: 100%`. Row actions wrap under the address
  when the row is narrow (flexWrap), as the Google row does today.
- Keyboard: tile radiogroup with arrows as today; Enter in the address field starts sign in; Escape
  cancels the wait (not the 30 second test). Focus: Reopen while waiting, Sign in again after a
  refusal, the row after success or close (existing refocus). The alert is role=alert; waiting is
  role=status inside the existing polite live region.
- The swap link is a button with the link look (existing `linkButton`); after a swap, focus goes to
  the first field of the new panel. Contrast and target sizes follow the existing tokens and button
  sizes.

### NOT in scope (design)

- Renaming "GSuite" to Google Workspace: both outside voices raised it; the owner chose the label on
  2026-10-26 and skipped the TODO on 2026-12-17.
- A button that adds the other signed in address as its own mailbox from the refused alert: a new
  flow under Hold scope.
- Bringing the app window to the front after the browser: kept the same as Calendar and Drive.

### What already exists (design)

`AddMailboxDialog` (tiles, Panel, fix mode, coral alert, polite live region, link button),
`MailboxesSettings` (row, StatePill style badge, Fix and Remove, refocus), `GoogleSettings`
(`google.signingIn`, Reopen, Sign in again, remove confirm naming members), `InfoTip`.

### Outside voices (design)

DeepSeek V4 Pro (`codex exec -p deepseek-review`, read only, owner chose) and an independent Claude
reviewer both completed. Litmus: both NO on brand in the first screen (expected in an app modal),
YES on one anchor, NO on scannable headlines and one job per section (the round 1 mockup's two rows
disagreed), YES on cards and on no decorative shadows. No hard rejections (APP UI). Shared findings
all resolved above: status agreement (D-DR3), sign in again states (D-DR2), switch (D-DR4), browser
return and timeouts, focus, consent wording, Reopen vs Open again. Declined: GSuite rename (owner
label), success hint line (less verbose rule), visible consent line (less verbose rule).

### Approved Mockups

| Screen/Section | Mockup Path | Direction | Notes |
|----------------|-------------|-----------|-------|
| Add mailbox, fix mode, waiting, refused, Mailboxes rows, Google rows | /Users/moblizeit/.gstack/projects/agentvivekkumar-dontbemichael/designs/gmail-signin-20261217/approved.png | D-DR1 A; D-DR2 to D-DR4 | live page /Users/moblizeit/.gstack/projects/agentvivekkumar-dontbemichael/designs/gmail-signin-20261217/mockups.html; round 1 choices in mockups-round1.html |

## Implementation Tasks (design)

- [ ] **D1 (P1, human: ~3h / CC: ~20min)** — renderer — Gmail tile: address plus Sign in with Google, swap link both ways, InfoTip
  - Surfaced by: Pass 1, D-DR1
  - Files: src/renderer/src/components/AddMailboxDialog.tsx, src/renderer/src/i18n/locales/en.json
  - Verify: unit test of which panel shows by flag and swap; manual run with the flag on and off
- [ ] **D2 (P1, human: ~2h / CC: ~15min)** — renderer and main — waiting, cancel and refused states in the dialog
  - Surfaced by: Pass 2, Cancel and Escape stop the sign in; Reopen; refused focus
  - Files: AddMailboxDialog.tsx, src/main/googleAuth.ts (cancel hook), src/main/index.ts, preload
  - Verify: test that cancel closes the loopback listener; Escape during the test does nothing
- [ ] **D3 (P1, human: ~2h / CC: ~15min)** — renderer — mailbox rows: no Edit when signed in, Sign in again opens fix mode, hint words
  - Surfaced by: Pass 1, D-DR2; Pass 2, D-DR4
  - Files: src/renderer/src/components/MailboxesSettings.tsx, AddMailboxDialog.tsx, en.json
  - Verify: row renders by auth kind; Edit on an app password Gmail row leads with sign in
- [ ] **D4 (P1, human: ~2h / CC: ~15min)** — renderer — Google row lists Gmail, no Allow Gmail, InfoTip, shortened remove confirm naming linked mailboxes
  - Surfaced by: Pass 1, D-DR3
  - Files: src/renderer/src/components/GoogleSettings.tsx, en.json
  - Verify: unit test that statuses agree for invalid_grant and that Gmail leaves the list when the mail flag drops
- [ ] **D5 (P2, human: ~30min / CC: ~5min)** — copy — check the InfoTip and Gmail unticked words against the real consent screen on the test account
  - Surfaced by: Pass 3, consent wording
  - Files: en.json
  - Verify: part of T10 and E6 on a test account

## Design Review Completion Summary

```
  +====================================================================+
  |         DESIGN PLAN REVIEW — COMPLETION SUMMARY                    |
  +====================================================================+
  | System Audit         | branding/DESIGN.md canonical; 3 UI surfaces  |
  | Step 0               | 4/10, all 7 passes                           |
  | Pass 1  (Info Arch)  | 4/10 → 9/10 after fixes                      |
  | Pass 2  (States)     | 5/10 → 9/10 after fixes                      |
  | Pass 3  (Journey)    | 5/10 → 8/10 after fixes                      |
  | Pass 4  (AI Slop)    | 8/10 → 9/10 after fixes                      |
  | Pass 5  (Design Sys) | 7/10 → 9/10 after fixes                      |
  | Pass 6  (Responsive) | 5/10 → 9/10 after fixes                      |
  | Pass 7  (Decisions)  | 4 resolved, 0 deferred                       |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (3 items)                            |
  | What already exists  | written                                      |
  | TODOS.md updates     | 1 proposed, skipped by owner (GSuite)        |
  | Approved Mockups     | 2 rounds built (HTML/CSS), 1 approved        |
  | Decisions made       | 4 added to plan                              |
  | Decisions deferred   | 0                                            |
  | Overall design score | 4/10 → 8/10                                  |
  +====================================================================+
```

Plan is design-complete. Run /design-review after implementation for visual QA.

### Unresolved Decisions (design)

None.

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | mode: HOLD_SCOPE, 0 critical gaps |
| Outside Review | `codex exec -p deepseek-review` (owner chose) | Independent 2nd opinion | 3 | completed (CEO pass unavailable: timeout) | eng: 5 findings, 5 resolved; design: 14 findings, all resolved or declined with reason |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 1 | ISSUES OPEN | 28 issues, 0 critical gaps (all mapped to tasks E1 to E6; 0 undecided) |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | CLEAR | score: 4/10 → 8/10, 4 decisions |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | — | — |

- **OUTSIDE COVERAGE:** codex (deepseek-v4-pro profile): CEO plan-review unavailable (five minute timeout); eng plan-review completed, 5 findings, all applied; design plan-review completed, 14 findings, resolved by D-DR1 to D-DR4 and the small choices or declined with reason. Native Claude design reviewer also completed (not outside coverage).
- **CROSS-MODEL:** Claude reviewer and DeepSeek V4 Pro agreed on status disagreement between the two rows, missing browser return and timeout states, focus after the browser, consent wording and Reopen vs Open again; both picked dialog A. DeepSeek alone flagged scary removal words; Claude alone flagged the fix mode states gap.
- **VERDICT:** CEO and DESIGN CLEARED. Eng review is ISSUES OPEN as planned work, not open questions: eng review required.

NO UNRESOLVED DECISIONS
