# The first mailbox's holder sits in the mail corner

Status: design approved by the owner 2026-12-16 (plan design review, behavior first). Built 2026-12-16.

## Problem

Pam (front desk) was given hello@, but on the floor Toby (HR) sits next to the mailbox
post, and Pam sits two pods away. Seats come from the department alone (branding/DESIGN.md
8.9): every department has its own spot on the ring every day (front desk near left, HR far
left), and the channel row always starts at the far left corner, in Settings order
(8.7). Who holds a mailbox never changes where anyone sits.

Measured from the floor code (`scene/studio/layout.ts`), distance in grid units from each
pod spot to the channel row:

| Spot | Department today | To the row |
|---|---|---|
| 6 far left | people (HR) | 2.45, behind the row's first spot |
| 7 front left | operations | 1.78, but past the row's end (x 0.8) |
| 8 front | team | 3.92, past the row's end |
| 0 near left | front desk | 4.75, behind spot 6 seen from the row |

Only spot 6 sits by the mail corner. The front desk spot sits behind it, so moving the
posts alone can never put Pam nearest.

## Decision (owner, 2026-12-16)

D2: **the holder of the first spot in the channel row gets the corner pod (spot 6).** When
that holder's department is not already there, it swaps spots with the department in the
corner. Nobody else moves. D3: **the two pods slide to each other's spots** over about a
second, their cards following; reduced motion redraws at once.

Rejected: moving every mailbox holder to the front edge (D2 option C). Rendered from the real
floor code, it crowds the front edge (Dwight's and Oscar's pods sit on billing@'s tag) and
still leaves Dwight and Oscar far from their own posts. Rejected: front desk always in the
corner with no moves (D2 option B): wrong whenever someone other than front desk holds the
main inbox.

Renders, from the studio lab with a prototype switch (`prototype.diff`), in
`~/.gstack/projects/agentvivekkumar-dontbemichael/designs/mailbox-seating-20261216/`:
`full-now.png` (today), `full-a.png` (every holder moves, rejected), `full-c.png` (the
approved outcome for the demo office: Pam holds ceo@, front desk in the corner, HR at near
left).

```
 today                                  approved (Pam holds the first mailbox)
   [HR Toby]   [Front desk Pam]           [Front desk Pam]   [HR Toby]
  [ceo@ Pam] ...                          [ceo@ Pam] ...
```

## Rules (small mechanics, decided under the owner's 2026-10-27 rule)

1. **First holder:** the holder of the first spot `channelSpots` returns, that is the first
   mailbox in Settings order, or the first other channel when there is no mailbox.
2. **Derived, never stored:** worked out from Settings on every layout, so a restart, a
   second window or the lab shows the same floor. No seat state is saved.
3. **The swap:** the holder's pod takes spot 6; the department whose preferred spot is 6
   (people) takes the holder department's preferred spot. Every other department keeps its
   spot. With HR absent, the holder's pod simply moves into the empty corner.
4. **No swap:** nobody holds the first spot, Michael holds it, the holder's pod is already in
   the corner, or the office is in the compact grid (more than 9 pods or 28 people).
5. **A department with two pods:** the pod with the holder in it takes the corner.
6. **Onboarding studio:** no channels exist yet, so the default spots; nothing changes there.
7. **When it slides:** only when the corner's department changes while the floor is showing
   (access given or taken, mailboxes reordered, a holder leaving). The first draw, the
   opening and a business switch draw the result at once, with no slide.

## Design review passes (behavior first, owner D1)

### Pass 1: Information architecture, 3 to 9

What the owner reads first on the floor is still the pods and their people; the change only
makes "who watches this mailbox" readable by position as well as by the tag. The tag keeps
the holder's name (8.7), so nothing is lost where the corner rule does not apply (second and
later mailboxes).

### Pass 2: States, 2 to 9

| Case | What the owner sees |
|---|---|
| No channels | Default spots (today) |
| First mailbox held by front desk | Front desk in the corner, HR at near left |
| First mailbox held by HR | Default spots, HR already in the corner |
| First mailbox held by nobody or Michael | Default spots |
| Holder changes while watching | The two pods slide to each other's spots, cards follow |
| Reduced motion | Same result, redrawn at once |
| Compact grid | No change: the grid has no corner |
| A broken mailbox | Unchanged: coral post and Fix (8.7); seats do not depend on it working |

### Pass 3: Journey, 4 to 8

| Step | Owner does | Owner feels | Plan covers |
|---|---|---|---|
| 1 | Gives Pam hello@ in her Access tab | "Pam handles the mail now" | Access tab unchanged |
| 2 | Comes back to the floor | Expects Pam by the mailbox | Front desk slides into the corner |
| 3 | Notices Toby elsewhere | Could read it as a glitch | The slide shows the two trading places |
| 4 | Days later | Same floor every day | Derived from Settings, stable |

### Passes 4 to 6

Light pass (D1): no new visual element; pods, posts and tags are drawn as today (8.7, 8.9).
The slide reuses the stage's existing transform ease (as the panel width change does in
`StudioStage.tsx`) and respects reduced motion like every other effect (11.3).

### Pass 7: Unresolved

None. Behavior choices were asked (D2, D3); mechanics above were decided.

## What already exists

- `planStudio` and the spot table in `scene/studio/layout.ts`; `channelSpots` for the row
  order.
- `StudioStage.tsx` already eases a layout change with a transform and skips it under
  reduced motion.
- The studio lab (8.13) and the reference shots (`npm run shoot`), whose demo office has Pam
  holding ceo@, so the home shots will show front desk in the corner.

## NOT in scope

- Seating the second and later mailbox holders near their posts: the edge has no room for
  more pods (render `full-a.png`).
- Moving the posts toward their holders: the row's order and footprint stay as decided on
  2026-12-06.
- Any notice to the owner about the swap: the slide is the notice (less verbose UI).

## Implementation Tasks

- [x] **T1 (P1, human: ~3h / CC: ~20min)** — layout — `planStudio` takes the first spot's holder id and applies rules 3 to 5
  - Surfaced by: Decision D2
  - Files: `src/renderer/src/scene/studio/layout.ts`, `src/renderer/src/scene/studio/StudioStage.tsx` (compute the channels before the plan and pass the holder)
  - Verify: unit tests for every row in the Pass 2 table, and that every other department keeps its spot
- [x] **T2 (P1, human: ~3h / CC: ~25min)** — stage — slide the two pods when the corner's department changes, at once under reduced motion and on the first draw
  - Surfaced by: Decision D3, rule 7
  - Files: `src/renderer/src/scene/studio/StudioStage.tsx`
  - Verify: studio lab with a holder change; reduced motion check; no slide on opening or business switch
- [x] **T3 (P2, human: ~1h / CC: ~10min)** — docs and shots — DESIGN.md 8.9 and 8.7 say who sits in the corner; rebuild the lab and reshoot the reference screens
  - Surfaced by: What already exists (demo office)
  - Files: `branding/DESIGN.md`, `docs/demo/studio-lab.html`, `branding/reference/studio/*.png`
  - Verify: `npm run lab`, `npm run shoot`, the lab test stays green

## Design Review Completion Summary

| Item | Value |
|---|---|
| Step 0 initial impression | 2/10: the idea named the outcome, not who moves, when, or how it looks |
| Overall design score | 3/10 before, 8/10 after (lowest of passes 1 to 3; passes 4 to 6 light pass by D1) |
| Decisions made | 3 (D1 focus, D2 who moves, D3 swap motion) |
| Mockups | Rendered from the real floor code (owner rule: HTML/CSS and the studio lab, never the image designer) |
| Outside voices | Skipped: the owner's rule limits Codex to adversarial passes |

Unresolved decisions: none.

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | not run | |
| Outside Review | Codex | Independent 2nd opinion | 0 | skipped | owner rule: Codex adversarial only |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 0 | not run | |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | clean | score: 2/10 → 8/10, 3 decisions |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | not run | |

- **OUTSIDE COVERAGE:** design outside voices skipped (owner rule, Codex limited to adversarial passes); no external coverage.
- **VERDICT:** DESIGN CLEARED. eng review required.

NO UNRESOLVED DECISIONS
