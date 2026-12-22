/**
 * Members the owner moved to a newer model, waiting to restart on it
 * (docs/designs/opus-5-6.md, item 11). Their own list, not a reason in
 * `pendingRestart`: that queue restarts a busy member after 10 minutes and
 * keeps one entry per member, so a connector change would have made a waiting
 * move interrupt at once. A move never interrupts, however long it waits.
 *
 *   Upgrade ─► waiting ─ idle on two checks, prompt untouched ─► restart ─ ok ─► gone
 *                 │                                                 └ failed ─► tried again, card back
 *                 └ closed, or given another model ─► gone (its next start applies it)
 */
export interface ModelMove {
  to: string;
  /** What the card and the floor call it ("Opus 5.6"). */
  label: string;
  /** The last restart failed; it is tried again after `retryAt`. */
  failed?: boolean;
  retryAt?: number;
}

export interface MoveMember { id: string; ptyId?: string; model?: string; status: string }

/** After a failed restart, and between two members, so they never all start at once. */
export const MOVE_RETRY_MS = 30_000;
export const MOVE_GAP_MS = 15_000;

export interface MoveTick {
  /** Moves with nothing left to do. */
  drop: string[];
  /** The one member to restart now. */
  go: string | null;
  /** Who was free this time, for the next check. */
  free: ReadonlySet<string>;
}

export function modelMoveTick(i: {
  moves: Readonly<Record<string, ModelMove>>;
  members: readonly MoveMember[];
  /** Members another restart waits for: that one applies the model too. */
  otherRestart: (id: string) => boolean;
  /** Its prompt holds no draft or open menu, and nothing was just typed in. */
  untouched: (m: MoveMember) => boolean;
  /** A restart runs or just ran, or the office is opening or closing. */
  hold: boolean;
  freeBefore: ReadonlySet<string>;
  now: number;
}): MoveTick {
  const drop: string[] = [];
  const free = new Set<string>();
  let go: string | null = null;
  for (const [id, move] of Object.entries(i.moves)) {
    const m = i.members.find((x) => x.id === id);
    if (!m?.ptyId || m.model !== move.to) { drop.push(id); continue; }
    // A failed restart already ended its terminal: there is no work to wait for.
    if (!move.failed && (m.status !== 'idle' || !i.untouched(m))) continue;
    free.add(id);
    if (go || i.hold || i.otherRestart(id) || (move.retryAt ?? 0) > i.now) continue;
    if (move.failed || i.freeBefore.has(id)) go = id;
  }
  return { drop, go, free };
}
