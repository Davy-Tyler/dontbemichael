/* The Today card's reader and its copy per account (docs/designs/today-calendar.md):
 * which calendars are read (C1), what is left out, how failures show (F1), the
 * 15 minute copy (A1) and the quiet rule for network failures. */
process.env.TZ = 'America/New_York';
const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');

const google = loadTs('src/main/google.ts');
const { GoogleAuthError } = loadTs('src/main/googleAuth.ts');
const { TodayCalendar, TODAY_STALE_MS, TODAY_RETRY_MS } = loadTs('src/main/todayCalendar.ts');
const { TODAY_LOOK_AGE_MS } = loadTs('src/shared/todayEvents.ts');

const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const NOW = at(2026, 12, 16, 13);
const acct = (id, email, over = {}) => ({ id, email, services: ['calendar'], keyFingerprint: 'fp', status: 'connected', createdAt: 1, updatedAt: 1, ...over });
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const ME = acct('g1', 'me@acme.example');

function deps(fetchImpl, cfg = { google: [ME] }) {
  return { getConfig: () => cfg, tokens: { get: async () => 'tok', forget: () => {} }, fetchImpl, sleep: async () => {} };
}

test('C1: primary plus shown calendars it can write to; personal addresses left out', () => {
  const list = google.todayCalendarsFrom([
    { id: 'me@acme.example', primary: true, accessRole: 'owner', selected: true },
    { id: 'c_abc123@group.calendar.google.com', accessRole: 'writer', selected: true },
    { id: 'room-4@resource.calendar.google.com', accessRole: 'owner', selected: true },
    { id: 'feed@import.calendar.google.com', accessRole: 'writer', selected: true },
    { id: 'colleague@acme.example', accessRole: 'writer', selected: true },
    { id: 'viewonly@group.calendar.google.com', accessRole: 'reader', selected: true },
    { id: 'hidden@group.calendar.google.com', accessRole: 'owner', selected: false },
    { id: 'en.usa#holiday@group.v.calendar.google.com', accessRole: 'reader', selected: true }
  ], 'me@acme.example');
  assert.deepEqual(list.map((c) => c.id), ['me@acme.example', 'c_abc123@group.calendar.google.com', 'room-4@resource.calendar.google.com', 'feed@import.calendar.google.com']);
  assert.equal(list[0].primary, true);
});

test('rows: cancelled and declined left out; join from Meet, conference, location; open with authuser', () => {
  const cal = { id: 'primary', primary: true };
  const cfg = { google: [ME] };
  const base = { id: 'e1', summary: '  Acme\n call ', start: { dateTime: '2026-12-16T15:00:00-05:00' }, end: { dateTime: '2026-12-16T16:00:00-05:00' }, htmlLink: 'https://www.google.com/calendar/event?eid=x' };
  assert.equal(google.todayRow({ ...base, status: 'cancelled' }, ME, cal, cfg), null);
  assert.equal(google.todayRow({ ...base, attendees: [{ email: 'me@acme.example', self: true, responseStatus: 'declined' }] }, ME, cal, cfg), null);
  assert.equal(google.todayRow({ ...base, eventType: 'workingLocation' }, ME, cal, cfg), null);
  // Time blocks never reach the card, even from a read that could not filter by type.
  assert.equal(google.todayRow({ ...base, eventType: 'outOfOffice' }, ME, cal, cfg), null);
  assert.equal(google.todayRow({ ...base, eventType: 'focusTime' }, ME, cal, cfg), null);
  const r = google.todayRow({ ...base, hangoutLink: 'https://meet.google.com/abc', attendees: [{ email: 'me@acme.example', self: true }, { email: 'pam@acme.example' }, { email: 'cfo@client.example' }] }, ME, cal, cfg);
  assert.equal(r.title, 'Acme call');
  assert.equal(r.join, 'https://meet.google.com/abc');
  assert.deepEqual(r.outsideGuests, ['cfo@client.example']);
  assert.equal(new URL(r.open).searchParams.get('authuser'), 'me@acme.example');
  const conf = google.todayRow({ ...base, conferenceData: { entryPoints: [{ entryPointType: 'phone', uri: 'tel:1' }, { entryPointType: 'video', uri: 'https://acme.zoom.us/j/1' }] } }, ME, cal, cfg);
  assert.equal(conf.join, 'https://acme.zoom.us/j/1');
  const loc = google.todayRow({ ...base, location: 'https://evil.example/x', description: 'Join https://teams.microsoft.com/l/meetup-join/1' }, ME, cal, cfg);
  assert.equal(loc.join, 'https://teams.microsoft.com/l/meetup-join/1');
  const bad = google.todayRow({ ...base, hangoutLink: 'https://evil.example/meet', htmlLink: 'https://evil.example/cal' }, ME, cal, cfg);
  assert.equal(bad.join, undefined);
  assert.equal(bad.open, undefined);
  const allDay = google.todayRow({ id: 'a', start: { date: '2026-12-16' }, end: { date: '2026-12-17' } }, ME, cal, cfg);
  assert.equal(allDay.allDay, true);
  assert.equal(allDay.endDate, '2026-12-17');
});

test('reader: pages, repeated eventTypes, cap, one calendar skipped on 403', async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    if (url.includes('/calendarList')) return json(200, { items: [{ id: 'me@acme.example', primary: true }, { id: 'team@group.calendar.google.com', selected: true, accessRole: 'writer' }] });
    if (url.includes('team%40group')) return json(403, {});
    const u = new URL(url);
    const page = u.searchParams.get('pageToken');
    const items = Array.from({ length: 250 }, (_, i) => ({ id: `${page ?? 'p0'}-${i}`, start: { dateTime: '2026-12-16T15:00:00Z' }, end: { dateTime: '2026-12-16T16:00:00Z' } }));
    const n = page ? Number(page.slice(1)) : 0;
    return json(200, { items, nextPageToken: `p${n + 1}` });
  };
  const res = await google.readTodayEvents(deps(fetchImpl), ME, { from: at(2026, 12, 16), to: at(2026, 12, 18) });
  assert.equal(res.ok, true);
  assert.equal(res.rows.length, 1000);
  assert.equal(res.cutShort, true);
  assert.equal(res.calendarsRead, true);
  const ev = new URL(urls.find((u) => u.includes('/events')));
  assert.deepEqual(ev.searchParams.getAll('eventTypes'), ['default', 'fromGmail']);
  assert.equal(ev.searchParams.get('singleEvents'), 'true');
});

test('reader: a calendar that refuses the type filter is read whole', async () => {
  const fetchImpl = async (url) => {
    if (url.includes('/calendarList')) return json(200, { items: [{ id: 'me@acme.example', primary: true }] });
    if (url.includes('eventTypes')) return json(400, {});
    return json(200, { items: [{ id: 'a', start: { dateTime: '2026-12-16T15:00:00Z' }, end: { dateTime: '2026-12-16T16:00:00Z' } }, { id: 'b', eventType: 'birthday', start: { date: '2026-12-16' }, end: { date: '2026-12-17' } }] });
  };
  const res = await google.readTodayEvents(deps(fetchImpl), ME, { from: at(2026, 12, 16), to: at(2026, 12, 18) });
  assert.deepEqual(res.rows.map((r) => r.eventId), ['a']);
});

test('reader failures: auth, network, list failing with a cached list', async () => {
  const refused = { getConfig: () => ({ google: [ME] }), tokens: { get: async () => { throw new GoogleAuthError('invalid_grant', 'no'); }, forget: () => {} }, sleep: async () => {} };
  assert.deepEqual(await google.readTodayEvents(refused, ME, { from: 0, to: 1 }), { ok: false, kind: 'auth', signIn: true });
  const key = { ...refused, tokens: { get: async () => { throw new GoogleAuthError('invalid_client', 'no'); }, forget: () => {} } };
  assert.equal((await google.readTodayEvents(key, ME, { from: 0, to: 1 })).signIn, false);
  const down = async () => { throw new Error('offline'); };
  assert.equal((await google.readTodayEvents(deps(down), ME, { from: 0, to: 1 })).kind, 'network');
  const listDown = async (url) => (url.includes('/calendarList') ? json(500, {}) : json(200, { items: [] }));
  const cached = await google.readTodayEvents(deps(listDown), ME, { from: 0, to: 1, calendars: [{ id: 'primary', primary: true }], readCalendars: true });
  assert.equal(cached.ok, true, 'a cached list carries a failed list read');
  assert.equal((await google.readTodayEvents(deps(listDown), ME, { from: 0, to: 1 })).kind, 'network');
});

// ─── TodayCalendar ────────────────────────────────────────────────────────────

function harness(accounts, reader) {
  let now = NOW;
  const reads = [];
  const lines = [];
  const cal = new TodayCalendar({
    accounts: () => accounts.list,
    read: async (a, opts) => { reads.push({ id: a.id, ...opts }); return reader(a, opts); },
    signInHelps: (a) => a.statusReason !== 'key',
    now: () => now,
    log: (l) => lines.push(l)
  });
  return { cal, reads, lines, tick: (ms) => { now += ms; }, at: () => now };
}
const okRows = (rows = []) => async () => ({ ok: true, rows, cutShort: false, calendars: [{ id: 'primary', primary: true }], calendarsRead: true });
const evRow = { accountId: 'g1', accountEmail: 'me@acme.example', calendarId: 'primary', primary: true, eventId: 'e1', title: 'Acme call', type: 'default', allDay: false, start: at(2026, 12, 16, 15), end: at(2026, 12, 16, 16), organizerSelf: false, outsideGuests: [] };

test('copy: first ask reads, the next within 15 minutes does not, then it reads again', async () => {
  const accounts = { list: [ME] };
  const h = harness(accounts, okRows([evRow]));
  const v = await h.cal.get({ wait: true });
  assert.equal(v.accounts[0].rows.length, 1);
  assert.deepEqual(v.accounts[0].covered, { from: at(2026, 12, 16), to: at(2026, 12, 18) });
  h.tick(TODAY_STALE_MS - 1000);
  await h.cal.get(); await h.cal.settle();
  assert.equal(h.reads.length, 1);
  h.tick(1000);
  await h.cal.get(); await h.cal.settle();
  assert.equal(h.reads.length, 2);
  assert.equal(h.reads[1].readCalendars, false, 'the calendar list is read hourly');
});

test('copy: a new day not covered reads at once', async () => {
  const h = harness({ list: [ME] }, okRows());
  await h.cal.get({ wait: true });
  h.tick(at(2026, 12, 17, 0, 1) - NOW);
  await h.cal.get({ wait: true });
  assert.equal(h.reads.length, 2);
  assert.equal(h.reads[1].from, at(2026, 12, 17));
});

test('copy: network failures stay quiet once, retry after a minute, keep the last list', async () => {
  let fail = false;
  const h = harness({ list: [ME] }, async () => (fail ? { ok: false, kind: 'network', signIn: false } : okRows([evRow])()));
  await h.cal.get({ wait: true });
  fail = true;
  h.tick(TODAY_STALE_MS);
  let v = await h.cal.get({ wait: true });
  assert.equal(v.accounts[0].failure, undefined, 'one failure: no line');
  assert.equal(v.accounts[0].rows.length, 1, 'last list kept');
  h.tick(TODAY_RETRY_MS - 1);
  await h.cal.get(); await h.cal.settle();
  assert.equal(h.reads.length, 2, 'no retry before a minute');
  h.tick(1);
  v = await h.cal.get({ wait: true });
  assert.deepEqual(v.accounts[0].failure, { signIn: false, retry: true }, 'two in a row: the line shows');
  assert.ok(h.lines.includes('today: read failed (network)'));
  fail = false;
  h.tick(TODAY_RETRY_MS);
  v = await h.cal.get({ wait: true });
  assert.equal(v.accounts[0].failure, undefined);
});

test('copy: an other failure shows at once and waits 15 minutes', async () => {
  const h = harness({ list: [ME] }, async () => ({ ok: false, kind: 'other', signIn: false }));
  const v = await h.cal.get({ wait: true });
  assert.deepEqual(v.accounts[0].failure, { signIn: false, retry: true });
  h.tick(TODAY_RETRY_MS);
  await h.cal.get(); await h.cal.settle();
  assert.equal(h.reads.length, 1);
});

test('copy: removed or Calendar lost drops the account; a new sign in reads again keeping the list', async () => {
  const accounts = { list: [ME, acct('g2', 'b@acme.example')] };
  const h = harness(accounts, okRows([evRow]));
  await h.cal.get({ wait: true });
  assert.equal(h.reads.length, 2);
  accounts.list = [ME, acct('g2', 'b@acme.example', { services: ['drive'], updatedAt: 2 })];
  let v = await h.cal.get();
  assert.deepEqual(v.accounts.map((a) => a.accountId), ['g1']);
  accounts.list = [acct('g1', 'me@acme.example', { updatedAt: 5 })];
  v = await h.cal.get();
  assert.equal(v.accounts[0].rows.length, 1, 'list kept while it reads again');
  await h.cal.settle();
  assert.equal(h.reads.length, 3);
  assert.equal(h.reads[2].readCalendars, true);
});

test('copy: needs attention accounts are not read; Sign in again unless the key was refused', async () => {
  const accounts = { list: [acct('g1', 'me@acme.example', { status: 'needs-attention', statusReason: 'Google no longer accepts this sign in.' }), acct('g2', 'b@acme.example', { status: 'needs-attention', statusReason: 'key' })] };
  const h = harness(accounts, okRows());
  const v = await h.cal.get({ wait: true });
  assert.equal(h.reads.length, 0);
  assert.deepEqual(v.accounts.map((a) => a.failure), [{ signIn: true }, { signIn: false }]);
});

test('copy: an ask during a read runs one more read after it', async () => {
  const accounts = { list: [ME] };
  let release;
  let first = true;
  const h = harness(accounts, async () => {
    if (first) { first = false; await new Promise((r) => { release = r; }); }
    return okRows()();
  });
  void h.cal.get();
  await new Promise((r) => setImmediate(r));
  accounts.list = [ME, acct('g2', 'b@acme.example')];
  await h.cal.get();
  release();
  await h.cal.settle();
  assert.deepEqual(h.reads.map((r) => r.id), ['g1', 'g2']);
});

test('copy: a result for an account removed during the read is dropped', async () => {
  const accounts = { list: [ME] };
  let release;
  const h = harness(accounts, async () => { await new Promise((r) => { release = r; }); return okRows([evRow])(); });
  void h.cal.get();
  await new Promise((r) => setImmediate(r));
  accounts.list = [];
  release();
  await h.cal.settle();
  assert.deepEqual(h.cal.view().accounts, []);
});

test('copy: a read past the deadline counts as a network failure', async () => {
  let now = NOW;
  const cal = new TodayCalendar({
    accounts: () => [ME],
    read: () => new Promise(() => {}),
    signInHelps: () => true,
    now: () => now,
    deadlineMs: 20
  });
  await cal.get({ wait: true });
  await cal.settle();
  now += TODAY_RETRY_MS;
  await cal.get({ wait: true, waitMs: 100 });
  await cal.settle();
  assert.deepEqual(cal.view().accounts[0].failure, { signIn: false, retry: true });
});

test('copy: a read that answers after its deadline never lands over a newer one', async () => {
  // Value: protects=one read at a time: a slow Google answer that came back after the deadline cannot overwrite the list a later read brought; fails_when=the late answer still lands; why_new=0.6.4 adversarial review; seam=stubbed reader; no_claim=how slow Google is
  let now = NOW;
  const row = (title) => ({ accountId: 'g1', accountEmail: ME.email, calendarId: 'primary', primary: true, eventId: title, title, type: 'default', allDay: false, start: NOW + 3600_000, end: NOW + 7200_000, organizerSelf: true, outsideGuests: [] });
  let first;
  let calls = 0;
  const cal = new TodayCalendar({
    accounts: () => [ME],
    read: () => {
      calls += 1;
      if (calls === 1) return new Promise((r) => { first = r; });
      return Promise.resolve({ ok: true, rows: [row('new')], cutShort: false, calendars: [{ id: 'primary', primary: true }], calendarsRead: true });
    },
    signInHelps: () => true,
    now: () => now,
    deadlineMs: 20
  });
  await cal.get({ wait: true });
  await cal.settle();
  now += TODAY_RETRY_MS;
  await cal.get({ wait: true, waitMs: 200 });
  await cal.settle();
  assert.deepEqual(cal.view().accounts[0].rows.map((r) => r.title), ['new']);
  first({ ok: true, rows: [row('old')], cutShort: false, calendars: [{ id: 'primary', primary: true }], calendarsRead: true });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(cal.view().accounts[0].rows.map((r) => r.title), ['new'], 'the late answer does not land');
});

// ─── Manual refresh (docs/designs/today-calendar-refresh.md) ─────────────────

const flush = () => new Promise((r) => setImmediate(r));

test('refresh: maxAgeMs 0 reads a fresh copy and its calendar list; the look age reads only an older one', async () => {
  // Value: protects=a press always reads now, opening reads past a minute (D1); fails_when=maxAgeMs is not threaded to the due check; why_new=no forced read existed; seam=stubbed reader; no_claim=Google acceptance
  const accounts = { list: [ME] };
  const h = harness(accounts, okRows([evRow]));
  await h.cal.get({ wait: true });
  h.tick(30_000);
  await h.cal.get({ maxAgeMs: TODAY_LOOK_AGE_MS }); await h.cal.settle();
  assert.equal(h.reads.length, 1, 'a 30 second old copy is fresh enough on open');
  h.tick(90_000);
  await h.cal.get({ maxAgeMs: TODAY_LOOK_AGE_MS }); await h.cal.settle();
  assert.equal(h.reads.length, 2, 'a 2 minute old copy is read on open');
  assert.equal(h.reads[1].readCalendars, false, 'opening keeps the hourly calendar list');
  await h.cal.get({ maxAgeMs: 0, asked: true }); await h.cal.settle();
  assert.equal(h.reads.length, 3, 'a press reads a copy read a moment ago');
  assert.equal(h.reads[2].readCalendars, true, 'a press reads the calendar list too');
  const v = h.cal.view();
  assert.equal(v.accounts[0].readAt, h.at());
  assert.equal(v.reading, false);
});

test('refresh: a press during a read queues one asked follow up, and a waiting press gets its result', async () => {
  // Value: protects=presses coalesce and the waiter sees the forced read (D1); fails_when=follow up options are not merged or the waiter returns early; why_new=the existing follow up test covers plain asks only; seam=stubbed reader; no_claim=none beyond protects
  const accounts = { list: [ME] };
  let release;
  let n = 0;
  const h = harness(accounts, async () => {
    n += 1;
    if (n === 1) await new Promise((r) => { release = r; });
    return { ok: true, rows: n === 1 ? [] : [evRow], cutShort: false, calendars: [{ id: 'primary', primary: true }], calendarsRead: true };
  });
  void h.cal.get();
  await flush();
  assert.equal(h.cal.view().reading, true);
  const pressed = h.cal.get({ maxAgeMs: 0, asked: true, wait: true, waitMs: 5_000 });
  void h.cal.get({ maxAgeMs: 0, asked: true });
  void h.cal.get({ maxAgeMs: 0, asked: true });
  release();
  const v = await pressed;
  assert.equal(h.reads.length, 2, 'many presses during one read make one follow up');
  assert.equal(v.accounts[0].rows.length, 1, 'the waiting press sees the follow up result');
  assert.equal(v.reading, false);
});

test('refresh: an asked network failure shows at once; a tick failure stays quiet once (D6)', async () => {
  // Value: protects=a press gets its failure line at once while ticks keep the quiet rule; fails_when=asked failures keep two in a row, or ticks lose it; why_new=only tick failures were tested; seam=stubbed reader; no_claim=real network errors
  const down = async () => ({ ok: false, kind: 'network', signIn: false });
  const tick = harness({ list: [ME] }, down);
  const v1 = await tick.cal.get({ wait: true });
  assert.equal(v1.accounts[0].failure, undefined, 'a tick failure is quiet once');
  const press = harness({ list: [ME] }, down);
  const v2 = await press.cal.get({ maxAgeMs: 0, asked: true, wait: true });
  assert.deepEqual(v2.accounts[0].failure, { signIn: false, retry: true }, 'a pressed failure shows with Try again');
});

test('refresh: open reads keep the 15 minute wait for an other failure; a press skips it', async () => {
  // Value: protects=a lasting failure is not re-read every minute on open or return (OV7); fails_when=every maxAgeMs skips the retry wait; why_new=new freshness option; seam=stubbed reader; no_claim=none beyond protects
  const h = harness({ list: [ME] }, async () => ({ ok: false, kind: 'other', signIn: false }));
  await h.cal.get({ wait: true });
  h.tick(2 * 60_000);
  await h.cal.get({ maxAgeMs: TODAY_LOOK_AGE_MS }); await h.cal.settle();
  assert.equal(h.reads.length, 1);
  await h.cal.get({ maxAgeMs: 0, asked: true }); await h.cal.settle();
  assert.equal(h.reads.length, 2);
});

test('refresh: a press with only a needs attention account reads nothing and is not reading', async () => {
  // Value: protects=the Refresh button never sticks on Reading (eng A1); fails_when=reading stays true or a read is started for a needs attention account; why_new=no press existed; seam=none; no_claim=renderer timing
  const h = harness({ list: [acct('g1', 'me@acme.example', { status: 'needs-attention', statusReason: 'Google no longer accepts this sign in.' })] }, okRows());
  const v = await h.cal.get({ maxAgeMs: 0, asked: true, wait: true });
  assert.equal(h.reads.length, 0);
  assert.equal(v.reading, false);
  assert.deepEqual(v.accounts[0].failure, { signIn: true });
});

test('refresh: a press whose follow up reads nothing leaves no ask behind for the next tick', async () => {
  // Value: protects=a press's options never reach a later tick (OV6: quiet rule, hourly list); fails_when=follow up options are cleared only when a read starts; why_new=new follow up options; seam=stubbed reader; no_claim=none beyond protects
  const accounts = { list: [ME] };
  let release;
  let n = 0;
  const h = harness(accounts, async () => {
    n += 1;
    if (n === 1) await new Promise((r) => { release = r; });
    if (n === 1) return okRows([evRow])();
    return { ok: false, kind: 'network', signIn: false };
  });
  void h.cal.get();
  await flush();
  void h.cal.get({ maxAgeMs: 0, asked: true });
  accounts.list = [];
  release();
  await h.cal.settle();
  assert.equal(h.reads.length, 1, 'the follow up found nothing to read');
  accounts.list = [ME];
  h.tick(TODAY_STALE_MS);
  await h.cal.get({ wait: true });
  assert.equal(h.reads.length, 2);
  assert.equal(h.reads[1].readCalendars, true, 'a new copy reads its list anyway');
  assert.equal(h.cal.view().accounts[0].failure, undefined, 'the tick failure stays quiet once');
});

test('refresh: a slow but working account lands its list with no failure line (O1)', async () => {
  // Value: protects=a press waits for the real answer, no shorter cut off (O1); fails_when=an asked deadline shorter than the read returns; why_new=deadline tests cover the tick only; seam=deadlineMs; no_claim=real network timing
  let now = NOW;
  let release;
  const cal = new TodayCalendar({
    accounts: () => [ME],
    read: () => new Promise((r) => { release = () => r({ ok: true, rows: [evRow], cutShort: false, calendars: [{ id: 'primary', primary: true }], calendarsRead: true }); }),
    signInHelps: () => true,
    now: () => now,
    deadlineMs: 200
  });
  const first = await cal.get({ maxAgeMs: 0, asked: true, wait: true, waitMs: 20 });
  assert.equal(first.reading, true, 'past the wait the read is still running');
  release();
  await cal.settle();
  const v = cal.view();
  assert.equal(v.accounts[0].rows.length, 1);
  assert.equal(v.accounts[0].failure, undefined);
  assert.equal(v.reading, false);
});
