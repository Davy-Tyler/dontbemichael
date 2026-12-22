/* The window's Today store (docs/designs/today-calendar-refresh.md): the
 * Refresh press and its result, answers in arrival order, the first read poll,
 * and the reads when Needs you opens or the owner comes back to the window. */
const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');

const { createTodayStore, TODAY_FIRST_READ_POLL_MS } = loadTs('src/renderer/src/shell/todayStore.ts');
const { TODAY_LOOK_AGE_MS } = loadTs('src/shared/todayEvents.ts');

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
const ok = (over = {}) => ({ accountId: 'g1', email: 'a@x.example', rows: [], covered: { from: 0, to: 1 }, readAt: 1, ...over });

function fakeTimers() {
  const items = new Map();
  let id = 0;
  return {
    items,
    setTimeout: (fn, ms) => { items.set(++id, { fn, ms, kind: 't' }); return id; },
    clearTimeout: (h) => { items.delete(h); },
    setInterval: (fn, ms) => { items.set(++id, { fn, ms, kind: 'i' }); return id; },
    clearInterval: (h) => { items.delete(h); },
    fire(kind, ms) { for (const [k, v] of [...items]) if (v.kind === kind && v.ms === ms) { if (kind === 't') items.delete(k); v.fn(); } }
  };
}

function rig({ answers, board, focus = true } = {}) {
  const calls = [];
  const queue = [...(answers ?? [])];
  const doc = { visibilityState: 'visible', ls: new Set(), addEventListener: (_t, l) => doc.ls.add(l), removeEventListener: (_t, l) => doc.ls.delete(l) };
  const focusLs = new Set();
  const boardLs = new Set();
  let boardNow = board ?? null;
  const timers = fakeTimers();
  const store = createTodayStore({
    todayGet: async (opts) => {
      calls.push(opts);
      const next = queue.length ? queue.shift() : { accounts: [ok()], reading: false };
      if (typeof next === 'function') return next(opts);
      if (next instanceof Error) throw next;
      return next;
    },
    doc,
    onWindowFocus: focus ? (cb) => { focusLs.add(cb); return () => focusLs.delete(cb); } : undefined,
    board: boardNow ? { state: () => boardNow, subscribe: (cb) => { boardLs.add(cb); return () => boardLs.delete(cb); } } : undefined,
    timers,
    now: () => 1000
  });
  return {
    store, calls, doc, focusLs, boardLs, timers,
    setBoard: (b) => { boardNow = b; for (const l of [...boardLs]) l(); },
    push: (...a) => queue.push(...a)
  };
}

const BOARD_CLOSED = { open: false, minimized: false, floorView: 'office', rightColumn: 'closed', personPicked: false };
const BOARD_OPEN = { ...BOARD_CLOSED, open: true, rightColumn: 'board' };

test('store: a clean press is done, and a second clean press is announced again', async () => {
  // Value: protects=DR2 "Calendar read" after every press (OV1, OV2); fails_when=pressResult is not cleared when a press starts or done is misjudged; why_new=new store; seam=stubbed todayGet; no_claim=screen reader speech
  const r = rig();
  const off = r.store.subscribe(() => {});
  await flush();
  const seen = [];
  const off2 = r.store.subscribe(() => seen.push(r.store.snapshot().pressResult));
  assert.equal(await r.store.press(), 'done');
  assert.deepEqual(r.calls.at(-1), { maxAgeMs: 0, asked: true, wait: true, waitMs: 15_000 });
  assert.equal(r.store.snapshot().pressing, false);
  seen.length = 0;
  assert.equal(await r.store.press(), 'done');
  assert.ok(seen.includes(null), 'the result is cleared when the second press starts');
  assert.equal(r.store.snapshot().pressResult, 'done');
  off(); off2();
});

test('store: a press keeps asking while main is reading, then ends', async () => {
  // Value: protects=O1 Reading until the real answer; fails_when=the press stops after the first waited call; why_new=new press loop; seam=stubbed todayGet; no_claim=main timing
  const r = rig({ answers: [{ accounts: [ok()], reading: false }] });
  const off = r.store.subscribe(() => {});
  await flush();
  r.push({ accounts: [ok()], reading: true }, { accounts: [ok()], reading: true }, { accounts: [ok({ readAt: 2 })], reading: false });
  const pressing = [];
  const off2 = r.store.subscribe(() => pressing.push(r.store.snapshot().pressing));
  const result = await r.store.press();
  assert.equal(result, 'done');
  assert.equal(r.calls.length, 4);
  assert.deepEqual(r.calls.slice(2).map((c) => c.maxAgeMs), [undefined, undefined]);
  assert.equal(pressing[0], true);
  assert.equal(r.store.snapshot().view.accounts[0].readAt, 2);
  off(); off2();
});

test('store: a press with a connected failure is failed; a failed call is failed and keeps the list', async () => {
  // Value: protects=OV11 "Calendar not read" and the kept list; fails_when=a failure reads as done or a call error clears the card; why_new=new press result; seam=stubbed todayGet; no_claim=none beyond protects
  const r = rig();
  const off = r.store.subscribe(() => {});
  await flush();
  r.push({ accounts: [ok({ failure: { signIn: false, retry: true } })], reading: false });
  assert.equal(await r.store.press(), 'failed');
  const before = r.store.snapshot().view;
  r.push(new Error('ipc down'));
  assert.equal(await r.store.press(), 'failed');
  assert.equal(r.store.snapshot().view, before, 'the card keeps its list');
  assert.equal(r.store.snapshot().pressing, false);
  off();
});

test('store: a press that reads nothing ends after one answer with no result; needs attention does not block done', async () => {
  // Value: protects=eng A1 (no stuck Reading) and OV2 (needs attention accounts do not make a press fail); fails_when=the press loops or misjudges; why_new=new press; seam=stubbed todayGet; no_claim=none beyond protects
  const needs = ok({ accountId: 'g2', covered: undefined, readAt: undefined, failure: { signIn: true } });
  const r = rig();
  const off = r.store.subscribe(() => {});
  await flush();
  r.push({ accounts: [needs], reading: false });
  assert.equal(await r.store.press(), null);
  assert.equal(r.calls.length, 2);
  r.push({ accounts: [ok(), needs], reading: false });
  assert.equal(await r.store.press(), 'done');
  off();
});

test('store: a press during Reading is ignored; automatic reads never set a press result', async () => {
  // Value: protects=one press at a time and DR2 only after presses; fails_when=a second press starts a loop or a tick read announces; why_new=new press; seam=stubbed todayGet; no_claim=none beyond protects
  let release;
  const r = rig();
  const off = r.store.subscribe(() => {});
  await flush();
  r.push(() => new Promise((res) => { release = () => res({ accounts: [ok()], reading: false }); }));
  const first = r.store.press();
  await flush();
  assert.equal(await r.store.press(), null, 'ignored while reading');
  release();
  assert.equal(await first, 'done');
  r.timers.fire('i', 60_000);
  await flush();
  assert.equal(r.store.snapshot().pressResult, 'done', 'a tick read leaves the press result alone');
  const r2 = rig();
  const off2 = r2.store.subscribe(() => {});
  await flush();
  r2.timers.fire('i', 60_000);
  await flush();
  assert.equal(r2.store.snapshot().pressResult, null);
  off(); off2();
});

test('store: an older answer arriving last is published (no latest caller guard)', async () => {
  // Value: protects=a waited press answer is never dropped by a tick (eng outside voice 2); fails_when=the guard comes back; why_new=guard removed; seam=stubbed todayGet; no_claim=IPC ordering
  const r = rig();
  const off = r.store.subscribe(() => {});
  await flush();
  let releaseSlow;
  r.push(() => new Promise((res) => { releaseSlow = () => res({ accounts: [ok({ readAt: 9 })], reading: false }); }));
  r.push({ accounts: [ok({ readAt: 5 })], reading: false });
  const slow = r.store.refresh({ wait: true });
  await r.store.refresh();
  releaseSlow();
  await slow;
  assert.equal(r.store.snapshot().view.accounts[0].readAt, 9);
  off();
});

test('store: the first read poll runs while an account is unread, and again after a failed call', async () => {
  // Value: protects=2A first read and the poll after a failed call; fails_when=a failed call stops the poll; why_new=spec adds the reschedule; seam=fake timers; no_claim=none beyond protects
  const unread = { accounts: [ok({ covered: undefined, readAt: undefined })], reading: true };
  const r = rig({ answers: [unread] });
  const off = r.store.subscribe(() => {});
  await flush();
  assert.ok([...r.timers.items.values()].some((v) => v.kind === 't' && v.ms === TODAY_FIRST_READ_POLL_MS));
  r.push(new Error('ipc'));
  r.timers.fire('t', TODAY_FIRST_READ_POLL_MS);
  await flush();
  assert.ok([...r.timers.items.values()].some((v) => v.kind === 't' && v.ms === TODAY_FIRST_READ_POLL_MS), 'rescheduled after a failed call');
  off();
});

test('store: window focus and becoming visible read with the one minute age', async () => {
  // Value: protects=O2 read on return; fails_when=return reads use the plain stale age or no wait; why_new=new trigger; seam=stubbed focus and document; no_claim=Electron focus events
  const r = rig();
  const off = r.store.subscribe(() => {});
  await flush();
  for (const l of r.focusLs) l();
  await flush();
  assert.deepEqual(r.calls.at(-1), { maxAgeMs: TODAY_LOOK_AGE_MS, wait: true, waitMs: 5_000 });
  for (const l of r.doc.ls) l();
  await flush();
  assert.deepEqual(r.calls.at(-1), { maxAgeMs: TODAY_LOOK_AGE_MS, wait: true, waitMs: 5_000 });
  off();
});

test('store: opening Needs you reads with the one minute age, never on the first evaluation', async () => {
  // Value: protects=D1 read on open; fails_when=the first evaluation counts or other changes read; why_new=new trigger; seam=stubbed board; no_claim=app store wiring
  const r = rig({ board: BOARD_OPEN });
  const off = r.store.subscribe(() => {});
  await flush();
  assert.equal(r.calls.length, 1, 'only start() read');
  r.setBoard({ ...BOARD_OPEN, floorView: 'file' });
  await flush();
  assert.equal(r.calls.length, 1, 'a change that keeps the board shown does not read');
  r.setBoard(BOARD_CLOSED);
  r.setBoard(BOARD_OPEN);
  await flush();
  assert.deepEqual(r.calls.at(-1), { maxAgeMs: TODAY_LOOK_AGE_MS, wait: true, waitMs: 5_000 });
  off();
});

test('store: stop then start leaves one listener of each kind', async () => {
  // Value: protects=no doubled reads after the card remounts; fails_when=stop() misses a listener; why_new=new listeners; seam=stubs; no_claim=React lifecycles
  const r = rig({ board: BOARD_OPEN });
  const off = r.store.subscribe(() => {});
  off();
  assert.equal(r.doc.ls.size, 0); assert.equal(r.focusLs.size, 0); assert.equal(r.boardLs.size, 0);
  assert.equal(r.timers.items.size, 0);
  const off2 = r.store.subscribe(() => {});
  assert.equal(r.doc.ls.size, 1); assert.equal(r.focusLs.size, 1); assert.equal(r.boardLs.size, 1);
  assert.equal([...r.timers.items.values()].filter((v) => v.kind === 'i').length, 1);
  off2();
});
