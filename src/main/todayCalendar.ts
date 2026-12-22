/**
 * The owner's Today card data (docs/designs/today-calendar.md, A1): one copy
 * per Google account with Calendar, in memory only. The window asks once a
 * minute; a copy over 15 minutes old, or not covering today and tomorrow, is
 * read again. One read at a time; a request during a read runs one more after
 * it. A Google account change (signed in again, Calendar lost, removed) is
 * seen on the next ask, so no settings hook is needed.
 *
 * A caller may ask for a fresher copy (docs/designs/today-calendar-refresh.md):
 * `maxAgeMs: 0` is the Refresh button, Try again and closing time (every
 * connected account and its calendar list, failure waits skipped);
 * `TODAY_LOOK_AGE_MS` is opening Needs you or coming back to the window.
 * `asked` marks a read the owner pressed for: its failure shows at once (D6).
 *
 * Network and 5xx failures retry on the next minute and show their line only
 * after two in a row, so the usual reconnect after waking never flashes one.
 * Nothing here is written to disk or logged beyond fixed words.
 */
import type { GoogleAccount } from '../shared/google';
import { dayStart, TODAY_STALE_MS, type TodayAccount, type TodayView } from '../shared/todayEvents';
import type { TodayCalendarEntry, TodayReadResult } from './google';

export { TODAY_STALE_MS };
export const TODAY_RETRY_MS = 60_000;
export const TODAY_LIST_MS = 60 * 60_000;
export const TODAY_DEADLINE_MS = 60_000;
/** Network failures in a row before the card says so. */
export const TODAY_QUIET_FAILURES = 2;

export interface TodayCalendarDeps {
  /** Every Google account in config, any status. */
  accounts: () => GoogleAccount[];
  read: (account: GoogleAccount, opts: { from: number; to: number; calendars?: TodayCalendarEntry[]; readCalendars?: boolean }) => Promise<TodayReadResult>;
  /** Whether a needs attention account's line offers Sign in again. */
  signInHelps: (account: GoogleAccount) => boolean;
  now?: () => number;
  /** Fixed words only. */
  log?: (line: string) => void;
  deadlineMs?: number;
}

/** How fresh a read must be, and whether the owner asked for it. */
export interface TodayFreshness { maxAgeMs: number; asked: boolean }
export interface TodayGetOptions { wait?: boolean; waitMs?: number; maxAgeMs?: number; asked?: boolean }

interface Copy {
  sig: string;
  rows: TodayAccount['rows'];
  covered?: { from: number; to: number };
  readAt?: number;
  triedAt?: number;
  /** The last read failed, and how. */
  failed?: { kind: 'auth' | 'network' | 'other'; signIn: boolean; inARow: number };
  cutShort?: boolean;
  calendars?: TodayCalendarEntry[];
  calendarsAt?: number;
}

const hasCalendar = (a: GoogleAccount): boolean => a.services.includes('calendar');
const sigOf = (a: GoogleAccount): string => `${a.status}|${a.services.join(',')}|${a.updatedAt}`;
const PLAIN: TodayFreshness = { maxAgeMs: TODAY_STALE_MS, asked: false };

export class TodayCalendar {
  private copies = new Map<string, Copy>();
  private running: Promise<void> | null = null;
  /** What a read asked for while another ran: the follow up (smallest age, any asked). */
  private next: TodayFreshness | null = null;

  constructor(private deps: TodayCalendarDeps) {}

  private now(): number { return (this.deps.now ?? Date.now)(); }

  /** Accounts the card covers, in config order, with copies matched to config. */
  private sync(): GoogleAccount[] {
    const list = this.deps.accounts().filter(hasCalendar);
    const ids = new Set(list.map((a) => a.id));
    for (const id of [...this.copies.keys()]) if (!ids.has(id)) this.copies.delete(id);
    for (const a of list) {
      const sig = sigOf(a);
      const cur = this.copies.get(a.id);
      if (!cur) this.copies.set(a.id, { sig, rows: [] });
      else if (cur.sig !== sig) {
        // The account changed (a new sign in, a refusal): keep the last list
        // for the card (F1) but read it again, calendar list included.
        this.copies.set(a.id, { ...cur, sig, readAt: undefined, triedAt: undefined, failed: undefined, calendars: undefined, calendarsAt: undefined });
      }
    }
    return list;
  }

  /** Whether a connected account's copy should be read now. */
  private due(c: Copy, now: number, maxAgeMs: number): boolean {
    const from = dayStart(now, 0), to = dayStart(now, 2);
    if (c.failed) {
      // Only a read the owner forces (press, Try again, closing) skips the
      // retry wait; opening and coming back keep it (eng re-run OV7).
      if (maxAgeMs === 0) return true;
      const wait = c.failed.kind === 'network' ? TODAY_RETRY_MS : TODAY_STALE_MS;
      return now - (c.triedAt ?? 0) >= wait;
    }
    if (!c.readAt || !c.covered) return true;
    if (c.covered.from > from || c.covered.to < to) return true;
    return now - c.readAt >= Math.min(maxAgeMs, TODAY_STALE_MS);
  }

  private dueAccounts(list: GoogleAccount[], now: number, maxAgeMs: number): GoogleAccount[] {
    return list.filter((a) => a.status === 'connected' && this.due(this.copies.get(a.id) as Copy, now, maxAgeMs));
  }

  /**
   * The view for the window. Starts a read when a copy is due; `wait` waits
   * for it and any follow up it queued, up to `waitMs` in all.
   */
  async get(opts: TodayGetOptions = {}): Promise<TodayView> {
    const fresh: TodayFreshness = { maxAgeMs: opts.maxAgeMs ?? TODAY_STALE_MS, asked: opts.asked === true };
    const list = this.sync();
    if (this.dueAccounts(list, this.now(), fresh.maxAgeMs).length) this.kick(fresh);
    if (opts.wait && this.running) {
      // One real timer for the whole wait, never the injected clock.
      let timer: NodeJS.Timeout | undefined;
      let over = false;
      const limit = new Promise<void>((r) => { timer = setTimeout(() => { over = true; r(); }, opts.waitMs ?? 15_000); });
      // Re-read each turn: a follow up replaces the read that just ended.
      for (let r = this.current(); r && !over; r = this.current()) await Promise.race([r, limit]);
      if (timer) clearTimeout(timer);
    }
    return this.view();
  }

  /** The read running now, read fresh each time (a follow up replaces it). */
  private current(): Promise<void> | null { return this.running; }

  /** What the card shows from the copies as they are. */
  view(): TodayView {
    const accounts: TodayAccount[] = [];
    for (const a of this.deps.accounts().filter(hasCalendar)) {
      const c = this.copies.get(a.id);
      const out: TodayAccount = { accountId: a.id, email: a.email, rows: c?.rows ?? [] };
      if (c?.covered) out.covered = c.covered;
      if (c?.cutShort) out.cutShort = true;
      if (c?.readAt !== undefined) out.readAt = c.readAt;
      if (a.status !== 'connected') out.failure = { signIn: this.deps.signInHelps(a) };
      else if (c?.failed && (c.failed.kind !== 'network' || c.failed.inARow >= TODAY_QUIET_FAILURES)) {
        // A connected account can be read again: the card offers Try again
        // unless Sign in again is the way out (E1).
        out.failure = { signIn: c.failed.signIn, retry: true };
      }
      accounts.push(out);
    }
    return { accounts, reading: this.running !== null };
  }

  /** Starts a read, or stores what it asked for as the follow up of the one running. */
  private kick(fresh: TodayFreshness): void {
    if (this.running) {
      this.next = this.next
        ? { maxAgeMs: Math.min(this.next.maxAgeMs, fresh.maxAgeMs), asked: this.next.asked || fresh.asked }
        : fresh;
      return;
    }
    this.running = this.readDue(fresh).finally(() => {
      this.running = null;
      // Cleared as it is looked at, read or not, so a press's ask never
      // reaches a later tick (eng re-run OV6).
      const next = this.next;
      this.next = null;
      if (next) void this.get({ maxAgeMs: next.maxAgeMs, asked: next.asked });
    });
  }

  private async readDue(fresh: TodayFreshness): Promise<void> {
    const now = this.now();
    const from = dayStart(now, 0), to = dayStart(now, 2);
    const due = this.dueAccounts(this.sync(), now, fresh.maxAgeMs);
    if (!due.length) return;
    const pending = new Set(due.map((a) => a.id));
    // Set once the deadline passes: a slow read that answers later never lands
    // over a newer one (one read at a time).
    let over = false;
    const one = async (a: GoogleAccount): Promise<void> => {
      const c = this.copies.get(a.id);
      const readCalendars = !c?.calendars || fresh.maxAgeMs === 0 || now - (c.calendarsAt ?? 0) >= TODAY_LIST_MS;
      let res: TodayReadResult;
      try { res = await this.deps.read(a, { from, to, calendars: c?.calendars, readCalendars }); } catch { res = { ok: false, kind: 'other', signIn: false }; }
      if (over) return;
      pending.delete(a.id);
      this.land(a, res, from, to, fresh.asked);
    };
    let timer: NodeJS.Timeout | undefined;
    await Promise.race([Promise.all(due.map(one)), new Promise<void>((r) => { timer = setTimeout(r, this.deps.deadlineMs ?? TODAY_DEADLINE_MS); })]);
    if (timer) clearTimeout(timer);
    over = true;
    // Past the deadline: the slow ones count as a network failure this time.
    for (const id of pending) {
      const a = due.find((x) => x.id === id);
      if (a) this.land(a, { ok: false, kind: 'network', signIn: false }, from, to, fresh.asked);
    }
  }

  /** A read result lands, only for an account still in config with Calendar and unchanged. */
  private land(a: GoogleAccount, res: TodayReadResult, from: number, to: number, asked: boolean): void {
    const cur = this.deps.accounts().find((x) => x.id === a.id);
    const c = this.copies.get(a.id);
    if (!cur || !hasCalendar(cur) || !c || c.sig !== sigOf(a)) return;
    const now = this.now();
    if (res.ok) {
      if (c.failed && c.failed.inARow >= TODAY_QUIET_FAILURES) this.deps.log?.('today: read works again');
      if (res.cutShort && !c.cutShort) this.deps.log?.('today: cut short');
      this.copies.set(a.id, {
        sig: c.sig, rows: res.rows, covered: { from, to }, readAt: now, triedAt: now, cutShort: res.cutShort,
        calendars: res.calendars, calendarsAt: res.calendarsRead ? now : c.calendarsAt
      });
      return;
    }
    // A read the owner asked for shows its failure at once (D6); others keep
    // the quiet rule for network failures.
    const inARow = Math.max((c.failed?.inARow ?? 0) + 1, asked ? TODAY_QUIET_FAILURES : 0);
    if (res.kind !== 'network' || inARow === TODAY_QUIET_FAILURES) this.deps.log?.(`today: read failed (${res.kind})`);
    this.copies.set(a.id, { ...c, triedAt: now, failed: { kind: res.kind, signIn: res.signIn, inARow }, ...(res.calendars ? { calendars: res.calendars } : {}) });
  }

  /** For tests: resolves when the read running now (and any it queued) is done. */
  async settle(): Promise<void> {
    while (this.running) await this.running;
  }
}
