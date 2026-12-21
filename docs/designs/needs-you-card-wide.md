# A long Needs you card opens wide

Owner, 2026-12-20, with a screenshot of Kelly's email draft on the Needs you board: "there are
situations where responses can be really long and the app can make use of ability to expand these
cards taking more app space like in other cases such as talk to michael area expand".

Status: design review complete, 2026-12-20 (`/plan-design-review`). Decisions D1, 1A, 2A, 3A
and 6A were made by the owner; the rest are mechanics decided under the owner's rule that plan
reviews settle small choices. Mockup (option A is the approved one):
[needs-you-card-wide-mockup.html](needs-you-card-wide-mockup.html).

## The problem

The Needs you column is 320 to 1200 px wide (420 by default, `SidebarSplitter.tsx:21`). Long
cards read through a slot that narrow: Kelly's reply to Brad is about 900 words, and its message
box stops growing at 320 px (`MailProposalCards.tsx:326`, `GrowingTextarea maxHeight={320}`) and
scrolls inside the card. The WhatsApp reply card does the same (`WhatsAppSuggestionCard.tsx:96`).
The owner reads and edits a long email a few lines at a time, with the buttons below it.

A person's panel and the 1:1 with Michael already open wide in the center of the window
(`WideButton`, `PanelChrome.tsx:80`; `wideCenter.ts`). The Needs you board and its cards are the
one place in the column that cannot.

## Reverses an earlier rule

`branding/DESIGN.md` §7.6, wide panel (design review 2026-10-16): "The Needs you board and Ask me
cards never go wide." The owner's request reverses this for one card at a time (D1). The board
itself still never goes wide. §7.6 changes with the build, and §7.8 gains the wide card (T6).

## What already exists (reuse, do not rebuild)

| Need | Reuse |
|---|---|
| The button, icon, labels, pressed state | `WideButton` (`PanelChrome.tsx:80`) with `on` and `onToggle`: `expand` / `minimize`, "Open wide" / "Back to the side", `aria-pressed`; the card passes its own state, never `panelWide` |
| The frame beside the column | the wide 1:1's frame: 12 px under the top bar and above the bottom edge, 24 px in from the start, ending 28 px before the column (`App.tsx`, `DOCK_CENTER_ID`) |
| The frame without a column | the wide panel's: 10% in from each side (used with 6A, when the column folds to its strip) |
| One thing in the center | `wideCenter.ts` rule 8A: what the owner opened last holds the center; `CenterClaim` gains `'card'` |
| Dimming and inert | `cth-wide-scrim` with `--cth-backdrop` over the office only; the stage goes `inert` (`App.tsx:342`); the column stays live, as beside the wide 1:1 |
| Reading type | `t-read` 14 / 22, text at most 720 px across (§4.2, §7.6) |
| Motion | `dur-slow` 320 ms transform, scrim fades in over 200 ms, reduced motion switches at once (§7.6) |
| Esc order | a field with text is left first, then back to the side (§7.6) |
| The column folded | the minimize strip (`NeedsYouRail`, `needs-you-minimize.md`) with the coral count |
| Files while wide | `fileShownPatch` / `fileClosedPatch` (`wideCenter.ts`) |
| Card fold, kept drafts | `AskCardFold.tsx`; cards stay mounted while hidden (§7.8) |

## Decisions

| ID | Decision | Status | Approval |
|---|---|---|---|
| D1 what goes wide | One card. Its own Open wide button moves just that card to the center, beside the Needs you column, which keeps every other ask in sight (D12 of `needs-you-empty-state.md`). Where the card was, the column shows one indigo row: "Open wide: {card title}" with Back to the side | approved | Owner chose "A. One card (recommended)" from the mockup, 2026-12-20 |
| 1A which cards | The button is on long kinds only, always, folded or open: email drafts (mail proposals), WhatsApp replies, Work style updates and Report cards. Never on short kinds: schedule requests, engine, update, case study and notice cards, plain questions, calendar and GitHub holds, job change, ontology and foundation cards. A folded card opens as it goes wide | approved | Owner chose "1A. Long kinds (recommended)", 2026-12-20 |
| 2A card leaves while wide | If the card leaves the board without the owner deciding it (Michael withdraws or replaces it, it is answered from the 1:1) and the owner has unsent edits, it stays in the center with its buttons disabled, one coral line ("{name} took this back" for a withdrawal, "Answered in your chat with {godName}" for an answer elsewhere), and Copy text and Close. With no edits it closes and a polite live region says why | approved | Owner chose "2A. Keep edits visible (recommended)", 2026-12-20 |
| 3A remembered | Never. A card goes wide only when the owner clicks; wide clears when the card is decided, folded or hidden. A new ask never takes the center by itself | approved | Owner chose "3A. Never remembered (recommended)", 2026-12-20 |
| 6A small windows | When the room beside the column (window width minus column width minus 52) is under 560 px, the column folds to its slim strip with the coral count while the card is wide, and the card takes the wide panel's frame (10% in). The column comes back at its width when the card returns. The strip is not the owner's minimize: it never sticks | approved | Owner chose "6A. Column shrinks to strip (recommended)", 2026-12-20 |
| M1 header | Wide header, left to right: avatar (22 px), title (`t-panel`), the department person chip, the time asked; Back to the side at the end. Nothing else | decided (mechanic) | Owner rule: plan reviews decide small choices |
| M2 order and scroll | From, To (more than two people fold to "{first} and N others" with Show all), Cc, their last email; Subject; Message; the sender's asks, then promises; files and people; the standing checkbox. The page scrolls as one: the message box grows with its text with no cap and no inner scroll. Only the header and the button row are pinned | decided (mechanic) | same |
| M3 buttons | The card's own buttons and labels, unchanged and in the same order, end aligned in the pinned row: Don't send, Ask for changes, Approve (Approve N for group mail). Ask for changes opens its note box above the pinned row. No footer hints | decided (mechanic) | same |
| M4 states | Success: the card goes back with the normal motion, shown answered where the indigo row was, and focus follows. Failure: `mailFailed` as a coral `role="alert"` line just above the pinned row; the card stays wide, text kept. Busy: buttons disabled, Back to the side still works | decided (mechanic) | same |
| M5 the board around it | A new ask lands folded and never moves or folds the wide card (the wide card counts as the board's open card, §7.8). Opening another card in the column is allowed. Opening a second card wide swaps them: the first goes back folded, its draft kept. A department pick never hides the wide card or its indigo row | decided (mechanic) | same |
| M6 leaving the board | Minimize is off while a card is wide (as E4 for panels). A person's panel, a view switch or a business switch sends the card back folded and mounted. A file tab follows `fileShownPatch`: the card goes to the side for now and returns when the file closes. The wide 1:1 and a wide panel follow rule 8A | decided (mechanic) | same |
| M7 keyboard and readers | Focus stays on the button, now Back to the side; Tab reaches the message next. The center is a labelled region ("{title}, open wide"), not modal: Tab goes through the card, then the column. The indigo row is one button that brings the card back and focuses it. Back to the side returns focus to the card's header in the column. Esc: a field with text is left first, then back to the side. Cmd or Ctrl+Enter never approves an email from the wide view | decided (mechanic) | same |
| M8 motion | The card moves from its place in the column to the center over 320 ms (transform only); the row it leaves keeps the card's height during the move, then eases to the indigo row's height, so the cards below do not jump. Reduced motion switches at once | decided (mechanic) | same |
| M9 direction and words | Positions use inline start and end, so in Arabic the column, the frame and the icons mirror. New strings interpolate the title and names (no possessives built in code); no dashes | decided (mechanic) | same |

## Interaction states

```
  FEATURE            | LOADING              | EMPTY            | ERROR                      | SUCCESS                    | PARTIAL
  -------------------|----------------------|------------------|----------------------------|----------------------------|---------------------------
  Open wide button   | n/a (instant)        | not on short     | n/a                        | aria-pressed, label flips  | folded card opens as it
                     |                      | kinds (1A)       |                            | to Back to the side        | goes wide
  Wide card          | busy: buttons off,   | n/a              | coral alert line above the | goes back, answered, focus | withdrawn or answered
                     | Back still works (M4)|                  | buttons, stays wide (M4)   | follows (M4)               | elsewhere: 2A
  Indigo row         | n/a                  | n/a              | n/a                        | one button, brings it back | n/a
  Column beside it   | new asks land folded | n/a              | n/a                        | count updates              | small window: strip (6A)
```

## Journey

```
  STEP | OWNER DOES                            | FEELS              | PLAN SPECIFIES?
  1    | Sees Kelly's long draft in the column | squeezed, wary     | Open wide on long kinds (1A)
  2    | Clicks Open wide                      | relief, room       | 320 ms move, focus on Back (M7, M8)
  3    | Reads and edits at 14/22, 720 px      | in control         | page scrolls as one (M2)
  4    | Glances right: other asks still there | calm, nothing lost | column live, indigo row (D1), strip (6A)
  5    | Approves                              | done               | goes back answered, focus follows (M4)
  6    | Next long card arrives                | undisturbed        | never opens wide by itself (3A)
```

## NOT in scope

- The whole board wide (option B): one card is enough and keeps the asks beside it.
- A side column for the sender's asks and promises at very wide windows (outside voice): the
  single 720 px reading column holds them; revisit if owners ask.
- A taller message box in the column (option C): the wide view replaces the need.
- Opening wide from the keyboard with a new shortcut: the button is reachable by Tab.

## TODOS.md updates

None: every finding was settled in this review; nothing is deferred.

## Implementation Tasks

Synthesized from this review's findings. Each task derives from a specific finding above.

- [ ] **T1 (P1, human: ~1d / CC: ~1h)** Store and center rule: wide card state
  - Surfaced by: D1, 3A, M6 (`CenterClaim` gains `'card'`; not remembered; cleared on decide, fold, hide, view or business switch; minimize off)
  - Files: `src/renderer/src/store/store.ts`, `src/renderer/src/shell/wideCenter.ts`, `src/renderer/src/hooks/useCenter.ts`
  - Verify: pure tests for the claim and clear rules in `test/` (wideCenter style)
- [ ] **T2 (P1, human: ~1.5d / CC: ~1.5h)** The wide frame and the indigo row
  - Surfaced by: D1, 6A, M7, M8 (frame beside the column or 10% in with the strip; row as one button; focus; motion; scrim over the office only)
  - Files: `src/renderer/src/App.tsx`, `src/renderer/src/components/AskMeTab.tsx`, `src/renderer/src/shell/NeedsYouRail.tsx`
  - Verify: Electron screen test with a long mail card: opens wide, column stays, row shows, Esc and the row bring it back
- [ ] **T3 (P1, human: ~1d / CC: ~1h)** Long kinds get the button; wide layout
  - Surfaced by: 1A, M1, M2, M3 (button on mail, WhatsApp, Work style update, Report cards; header; order; no inner scroll; pinned buttons)
  - Files: `src/renderer/src/components/AskCardFold.tsx`, `MailProposalCards.tsx`, `WhatsAppSuggestionCard.tsx`, `WorkStyleUpdateCards.tsx`, `AskMeTab.tsx`
  - Verify: source test that only the four kinds render the button; screen test that the message box has no max height when wide
- [ ] **T4 (P1, human: ~1d / CC: ~1h)** States while wide
  - Surfaced by: 2A, M4, M5 (withdrawn with edits, failure line, busy, success return, new asks folded, swap)
  - Files: `MailProposalCards.tsx`, `WhatsAppSuggestionCard.tsx`, `AskMeTab.tsx`
  - Verify: screen test: failure keeps it wide with the alert; withdrawal with edits shows Copy text and Close
- [ ] **T5 (P2, human: ~2h / CC: ~15min)** Strings
  - Surfaced by: M9, 2A (row label, region label, took back and answered elsewhere lines, Copy text)
  - Files: `src/renderer/src/i18n/locales/en.json`
  - Verify: i18n tests (no dashes, no hard coded god name)
- [ ] **T6 (P2, human: ~1h / CC: ~10min)** Spec and features
  - Surfaced by: the reversal of §7.6
  - Files: `branding/DESIGN.md` (§7.6 line, §7.8 wide card), `docs/FEATURES.md`
  - Verify: read through

## Design Review Completion Summary

```
  +====================================================================+
  |         DESIGN PLAN REVIEW — COMPLETION SUMMARY                    |
  +====================================================================+
  | System Audit         | branding/DESIGN.md present; UI: Needs you   |
  |                      | cards, the wide frame, the column           |
  | Step 0               | 2/10; all 7 passes                          |
  | Pass 1  (Info Arch)  | 3/10 → 9/10 after fixes                     |
  | Pass 2  (States)     | 2/10 → 9/10 after fixes                     |
  | Pass 3  (Journey)    | 4/10 → 9/10 after fixes                     |
  | Pass 4  (AI Slop)    | 8/10 → 9/10 after fixes                     |
  | Pass 5  (Design Sys) | 6/10 → 9/10 after fixes                     |
  | Pass 6  (Responsive) | 3/10 → 9/10 after fixes                     |
  | Pass 7  (Decisions)  | 5 resolved by the owner, 0 deferred         |
  +--------------------------------------------------------------------+
  | NOT in scope         | written (4 items)                           |
  | What already exists  | written                                     |
  | TODOS.md updates     | 0 items proposed                            |
  | Approved Mockups     | 1 file, option A approved and updated       |
  | Decisions made       | 5 owner decisions, 9 mechanics              |
  | Decisions deferred   | 0                                           |
  | Overall design score | 2/10 → 9/10                                 |
  +====================================================================+
```

Outside voice: one independent Claude subagent (the owner chose no Codex). Its 12 findings are all
in the decisions above; its litmus NOs (brand, scannable, one job) were met by M1 and M3.

Unresolved decisions: none.

## Approved Mockups

| Screen/Section | Mockup Path | Direction | Notes |
|----------------|-------------|-----------|-------|
| A long card wide beside the board | /Users/moblizeit/Documents/GitHub/personal/dontbemichael/.claude/worktrees/ceo-review-mixed-topics-57ab9a/docs/designs/needs-you-card-wide-mockup.html (option A) | one card in the center, column beside it with the indigo row | HTML/CSS with the app tokens (owner rule: no image generator); updated after the review with M1 to M3 |

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | — | not run for this plan |
| Outside Review | Claude subagent (design voices) | Independent 2nd opinion | 1 | issues_found | 12 findings, all folded into the decisions |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 0 | — | not run |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | clean | score: 2/10 → 9/10, 5 decisions |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | — | not run |

- **OUTSIDE COVERAGE:** design phase: native Claude subagent completed; Codex skipped by the owner's choice (no external provider ran).
- **VERDICT:** DESIGN CLEARED. Eng review required before building.

NO UNRESOLVED DECISIONS
