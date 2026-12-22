import {
  boardOpened, pressResult, TODAY_LOOK_AGE_MS,
  type BoardState, type PressResult, type TodayGetArgs, type TodayView
} from '@shared/todayEvents';

/**
 * The owner's day in the window, shared by the Today card, the next event
 * chip and the closing bar (docs/designs/today-calendar.md, A1). One minute
 * tick: it moves the countdowns and asks main for the view; main reads Google
 * only when its copy is over 15 minutes old or does not cover today and
 * tomorrow. Shared so the chip keeps working while Needs you is closed.
 *
 * Manual refresh (docs/designs/today-calendar-refresh.md): a press reads every
 * connected calendar now and keeps asking while main says it is reading (O1);
 * opening Needs you and coming back to the window read a copy over a minute
 * old (D1, O2). Built by a factory with no DOM access at load, so tests drive
 * it with stubs; useToday.ts makes the real one.
 */
export interface TodaySnapshot {
  view: TodayView | null;
  now: number;
  /** A press or Try again is reading (DR1: the icon and Try again dim). */
  pressing: boolean;
  /** How the last press ended, for the column's status line (DR2). */
  pressResult: PressResult;
}

export interface TodayStoreDeps {
  /** Main's `today:get`; missing outside the app page. */
  todayGet?: (opts: TodayGetArgs) => Promise<TodayView>;
  /** The document, for `visibilitychange`. */
  doc: {
    visibilityState: string;
    addEventListener(type: 'visibilitychange', l: () => void): void;
    removeEventListener(type: 'visibilitychange', l: () => void): void;
  };
  /** Main's window focus (today:windowFocus); returns an unsubscribe. */
  onWindowFocus?: (cb: () => void) => () => void;
  /** Where the Needs you column stands now, and a subscription to its changes. */
  board?: { state: () => BoardState; subscribe: (cb: () => void) => () => void };
  now?: () => number;
  timers?: {
    setTimeout: (fn: () => void, ms: number) => unknown;
    clearTimeout: (h: unknown) => void;
    setInterval: (fn: () => void, ms: number) => unknown;
    clearInterval: (h: unknown) => void;
  };
}

export interface TodayStore {
  subscribe(l: () => void): () => void;
  snapshot(): TodaySnapshot;
  /** Asks main for the view now and publishes the answer. */
  refresh(opts?: TodayGetArgs): Promise<TodayView | null>;
  /** The Refresh button and Try again. Ignored while a press reads. */
  press(): Promise<PressResult>;
}

export const TODAY_TICK_MS = 60_000;
/** While an account has not been read yet, ask again soon (2A). */
export const TODAY_FIRST_READ_POLL_MS = 3_000;
/** Each waited call of a press; the press asks again while main is reading. */
export const TODAY_PRESS_WAIT_MS = 15_000;
/** Opening, coming back and closing wait this long for a read. */
export const TODAY_LOOK_WAIT_MS = 5_000;
/** A safety bound on one press; main's 60 s deadline ends it far sooner. */
const PRESS_TURNS = 10;

const waitingFirstRead = (v: TodayView | null): boolean => !!v && v.accounts.some((a) => !a.covered && !a.failure);
const valid = (v: unknown): TodayView => (v && typeof v === 'object' && Array.isArray((v as TodayView).accounts) ? v as TodayView : { accounts: [] });

export function createTodayStore(deps: TodayStoreDeps): TodayStore {
  const now = deps.now ?? Date.now;
  const t = deps.timers ?? {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>),
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
    clearInterval: (h: unknown) => clearInterval(h as ReturnType<typeof setInterval>)
  };
  let snap: TodaySnapshot = { view: null, now: now(), pressing: false, pressResult: null };
  const listeners = new Set<() => void>();
  let tick: unknown = null;
  let soon: unknown = null;
  let offFocus: (() => void) | null = null;
  let offBoard: (() => void) | null = null;
  let lastBoard: BoardState | null = null;

  function publish(next: Partial<TodaySnapshot>): void {
    snap = { ...snap, ...next };
    for (const l of listeners) l();
  }

  function pollSoon(): void {
    if (soon !== null) { t.clearTimeout(soon); soon = null; }
    if (!listeners.size) return;
    soon = t.setTimeout(() => { soon = null; void refresh(); }, TODAY_FIRST_READ_POLL_MS);
  }

  /** One call to main. Every answer is published in arrival order: main
   *  builds each view when its call resolves, so the last to arrive is the
   *  newest (eng outside voice 2). */
  async function ask(opts: TodayGetArgs): Promise<{ view: TodayView | null; ok: boolean }> {
    if (!deps.todayGet) return { view: snap.view, ok: false };
    try {
      const view = valid(await deps.todayGet(opts));
      publish({ view, now: now() });
      if (waitingFirstRead(view)) pollSoon();
      else if (soon !== null) { t.clearTimeout(soon); soon = null; }
      return { view, ok: true };
    } catch {
      // Keep the list; ask again soon, as a first read would (spec: poll after a failed call).
      if (waitingFirstRead(snap.view)) pollSoon();
      return { view: snap.view, ok: false };
    }
  }

  async function refresh(opts: TodayGetArgs = {}): Promise<TodayView | null> {
    return (await ask(opts)).view;
  }

  async function press(): Promise<PressResult> {
    if (snap.pressing || !deps.todayGet) return null;
    publish({ pressing: true, pressResult: null });
    let r = await ask({ maxAgeMs: 0, asked: true, wait: true, waitMs: TODAY_PRESS_WAIT_MS });
    for (let turn = 1; r.ok && r.view?.reading && turn < PRESS_TURNS; turn++) {
      r = await ask({ wait: true, waitMs: TODAY_PRESS_WAIT_MS });
    }
    const result = pressResult(r.view, !r.ok);
    publish({ pressing: false, pressResult: result });
    return result;
  }

  /** Opening Needs you or coming back to the window: a copy over a minute old (D1, O2). */
  function look(): void {
    publish({ now: now() });
    void refresh({ maxAgeMs: TODAY_LOOK_AGE_MS, wait: true, waitMs: TODAY_LOOK_WAIT_MS });
  }

  function onVisible(): void {
    if (deps.doc.visibilityState === 'visible') look();
  }

  function onBoardChange(): void {
    if (!deps.board) return;
    const next = deps.board.state();
    const opened = boardOpened(lastBoard, next);
    lastBoard = next;
    if (opened) look();
  }

  function start(): void {
    if (tick !== null) return;
    void refresh({ wait: true });
    tick = t.setInterval(() => { publish({ now: now() }); void refresh(); }, TODAY_TICK_MS);
    deps.doc.addEventListener('visibilitychange', onVisible);
    offFocus = deps.onWindowFocus?.(look) ?? null;
    if (deps.board) {
      // The first evaluation never counts: start() already reads.
      lastBoard = deps.board.state();
      offBoard = deps.board.subscribe(onBoardChange);
    }
  }

  function stop(): void {
    if (tick !== null) { t.clearInterval(tick); tick = null; }
    if (soon !== null) { t.clearTimeout(soon); soon = null; }
    deps.doc.removeEventListener('visibilitychange', onVisible);
    offFocus?.(); offFocus = null;
    offBoard?.(); offBoard = null;
    lastBoard = null;
  }

  return {
    subscribe(l) {
      listeners.add(l);
      start();
      return () => { listeners.delete(l); if (!listeners.size) stop(); };
    },
    snapshot: () => snap,
    refresh,
    press
  };
}
