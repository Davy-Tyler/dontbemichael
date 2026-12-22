/**
 * Members gone quiet (owner, 2026-12-15, eng review D1 B, D2 A): a team member
 * whose engine is healthy and idle but still owes work. On 15 Dec Nick opened
 * Michael's request at 6:45 pm, the Mac slept at 6:51 pm and cut his turn off,
 * and the request sat in his inbox for over an hour: each message wakes its
 * member once, the roster told Michael "Nick busy" because of his Doing card,
 * and neither the stuck on a prompt nor the not reporting watch covers an idle
 * member. Michael is the orchestrator, so the app only notices and tells him:
 * one note when a member goes quiet, a list in every turn while it lasts, and
 * a second note after two of his messages brought no work. The app never
 * sends the member's mail again by itself (D2 A).
 *
 * Plain TypeScript with no imports from either side, so the tests can run it.
 */

/** Mail this old, with no work from the member this long: gone quiet. Longer
 *  than one long tool call (silentEngine LONG_TOOL_MS, 15 min), so a member
 *  inside a long build is never flagged. */
export const QUIET_MAIL_MS = 20 * 60_000;
/** A Doing card, nothing in the inbox, and no work this long: gone quiet. */
export const QUIET_DOING_MS = 2 * 60 * 60_000;
/** Ticks run every 8 s; a longer gap means the Mac slept or the app stalled,
 *  and that time is not silence (silentEngine BEAT_GAP_MS, 2026-10-17: a
 *  closed lid flagged eight idle members). */
export const PAUSE_GAP_MS = 60_000;
/** Michael's messages to a quiet member before he is told to ask the owner. */
export const WAKES_BEFORE_OWNER = 2;
/** Paused spans older than this are dropped: no clock looks that far back. */
const PAUSE_KEEP_MS = 3 * 24 * 60 * 60_000;

/** A stretch when silence does not count: the Mac asleep, the office stopped
 *  or closing. Epoch ms. */
export interface PausedSpan { from: number; to: number }

/** Adds a paused span, merged with any it touches, dropping old ones. */
export function notePause(spans: readonly PausedSpan[], from: number, to: number): PausedSpan[] {
  if (!(to > from)) return [...spans];
  const all = [...spans, { from, to }].filter((s) => s.to > to - PAUSE_KEEP_MS).sort((a, b) => a.from - b.from);
  const out: PausedSpan[] = [];
  for (const s of all) {
    const last = out[out.length - 1];
    if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
    else out.push({ ...s });
  }
  return out;
}

/** Time from `from` to `to` that was not paused. */
export function awakeMs(from: number, to: number, spans: readonly PausedSpan[]): number {
  if (!(to > from)) return 0;
  let paused = 0;
  for (const s of spans) paused += Math.max(0, Math.min(to, s.to) - Math.max(from, s.from));
  return Math.max(0, to - from - paused);
}

/** One member as the tick sees it. Times are epoch ms. */
export interface QuietInput {
  id: string;
  name: string;
  /** Last sign of work: a prompt, a tool, a finished turn, a new session. */
  lastActiveAt: number;
  /** Messages still in the inbox: when each was sent, who sent it as Michael
   *  reads it ("you" for his own, "the owner"), and its subject. */
  unread: Array<{ at: number; from?: string; subject?: string }>;
  /** Doing cards assigned to the member. */
  doing: Array<{ id: string; title: string }>;
}

/** An open quiet episode, kept by the app while the member stays quiet. */
export interface QuietEpisode {
  /** When the app first saw the member quiet. */
  since: number;
  /** When Michael was told the member went quiet. */
  toldAt?: number;
  /** When Michael was told to ask the owner. */
  ownerToldAt?: number;
}

/** A member on Michael's gone quiet list. */
export interface QuietMember {
  id: string;
  name: string;
  /** Minutes with no work, sleep and stopped time left out. */
  silentMin: number;
  unread: number;
  /** The oldest waiting message, for Michael's note. */
  oldest?: { from?: string; subject?: string };
  /** The member's Doing card, if any. */
  card?: { id: string; title: string };
  /** Michael's messages to the member since the episode began. */
  wakes: number;
}

export interface QuietTick {
  quiet: QuietMember[];
  /** Episodes to keep for the next tick; members not quiet any more are gone. */
  episodes: Record<string, QuietEpisode>;
  /** Notes for Michael this tick: a member just went quiet, or his messages
   *  did not bring them back. */
  notes: Array<{ kind: 'quiet' | 'owner'; member: QuietMember }>;
}

/**
 * One tick. `wakesOf` gives the times of Michael's messages to a member since
 * a time. A member is quiet when it has done no work for QUIET_MAIL_MS while
 * mail at least that old waits, or for QUIET_DOING_MS on a Doing card with
 * nothing in its inbox. Work after the episode began ends it.
 */
export function quietTick(
  members: readonly QuietInput[],
  episodes: Readonly<Record<string, QuietEpisode>>,
  wakesOf: (id: string, since: number) => number[],
  spans: readonly PausedSpan[],
  now: number
): QuietTick {
  const out: QuietTick = { quiet: [], episodes: {}, notes: [] };
  for (const m of members) {
    const silent = awakeMs(m.lastActiveAt, now, spans);
    const oldestAt = m.unread.length ? Math.min(...m.unread.map((u) => u.at)) : null;
    const mailQuiet = oldestAt !== null && silent >= QUIET_MAIL_MS && awakeMs(Math.max(oldestAt, m.lastActiveAt), now, spans) >= QUIET_MAIL_MS;
    const doingQuiet = !m.unread.length && m.doing.length > 0 && silent >= QUIET_DOING_MS;
    const prev = episodes[m.id];
    // No work since the episode began, and work still owed: it goes on. So a
    // message from Michael, too new to count yet, never starts a new episode.
    const goesOn = !!prev && prev.since >= m.lastActiveAt && (m.unread.length > 0 || m.doing.length > 0);
    if (!mailQuiet && !doingQuiet && !goesOn) continue;
    const ep: QuietEpisode = goesOn ? { ...prev } : { since: now };
    const wakes = wakesOf(m.id, ep.since).filter((t) => t >= ep.since).sort((a, b) => a - b);
    const oldest = oldestAt === null ? undefined : m.unread.find((u) => u.at === oldestAt);
    const member: QuietMember = {
      id: m.id, name: m.name, silentMin: Math.floor(silent / 60_000), unread: m.unread.length, wakes: wakes.length,
      ...(oldest ? { oldest: { ...(oldest.from ? { from: oldest.from } : {}), ...(oldest.subject ? { subject: oldest.subject } : {}) } } : {}),
      ...(m.doing.length ? { card: m.doing[0] } : {})
    };
    out.quiet.push(member);
    if (ep.toldAt === undefined) {
      ep.toldAt = now;
      out.notes.push({ kind: 'quiet', member });
    } else if (ep.ownerToldAt === undefined && wakes.length >= WAKES_BEFORE_OWNER && awakeMs(wakes[wakes.length - 1], now, spans) >= QUIET_MAIL_MS) {
      ep.ownerToldAt = now;
      out.notes.push({ kind: 'owner', member });
    }
    out.episodes[m.id] = ep;
  }
  out.quiet.sort((a, b) => b.silentMin - a.silentMin);
  return out;
}

const clip = (s: string, n: number): string => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

const minutes = (n: number): string => (n >= 120 ? `${Math.floor(n / 60)} hours` : `${n} minute${n === 1 ? '' : 's'}`);

/** What a quiet member owes, in a few words, for the notes and the list. */
export function quietWhat(m: QuietMember): string {
  const parts: string[] = [];
  if (m.unread) {
    const about = m.oldest?.subject ? ` "${clip(m.oldest.subject, 100)}"` : '';
    parts.push(`${m.unread} message${m.unread === 1 ? '' : 's'} waiting in their inbox, the oldest${m.oldest?.from ? ` from ${m.oldest.from}` : ''}${about}`);
  }
  if (m.card) parts.push(`Doing card ${clip(m.card.id, 60)} "${clip(m.card.title, 100)}"`);
  return parts.join('; ');
}

/** The note that tells Michael a member went quiet, or that his messages did
 *  not bring them back. */
export function quietNote(kind: 'quiet' | 'owner', m: QuietMember): { subject: string; body: string } {
  const what = quietWhat(m);
  if (kind === 'owner') {
    return {
      subject: `${m.name} still quiet`,
      body: `You sent ${m.name} ${m.wakes} messages since they went quiet, and ${m.name} has still done no work for ${minutes(m.silentMin)} (${what}). ${m.name} may not be able to run. Hand what they owe to a teammate who can do it; if only ${m.name} can, ask the owner on Needs you what to do, naming what waits on ${m.name}.`
    };
  }
  const why = m.unread
    ? 'Their last turn may have stopped part way, for example when the Mac slept, and a message wakes a member only once.'
    : 'Doing means someone is working on it now.';
  return {
    subject: `${m.name} has gone quiet`,
    body: `${m.name} has done no work for ${minutes(m.silentMin)} and has ${what}. ${why} Send ${m.name} a short message naming what they owe; a new message wakes them.${m.unread ? '' : ' If the card is finished or waits on someone, move it to match.'} If ${WAKES_BEFORE_OWNER} messages from you bring no work, the app tells you.`
  };
}
