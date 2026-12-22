'use strict';

/**
 * Members gone quiet (owner, 2026-12-15, eng review D1 B, D2 A). On 15 Dec
 * Nick opened Michael's request at 6:45 pm, the Mac slept at 6:51 pm and cut
 * his turn off, and the request sat unread for over an hour while the roster
 * told Michael "Nick busy". Michael is the orchestrator: the app notices and
 * tells him, once, lists the member every turn, and tells him again when two
 * of his messages brought no work. It never sends the member's mail again.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const electron = require.resolve('electron');
require.cache[electron] = {
  id: electron, filename: electron, loaded: true,
  exports: { Notification: class { show() {} static isSupported() { return false; } } }
};
const Q = loadTs('src/shared/memberQuiet.ts');
const O = loadTs('src/shared/ownerRequests.ts');
const { HiveManager } = loadTs('src/main/hive.ts');
const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

const MIN = 60_000;
const T = Date.parse('2026-12-16T00:05:00Z'); // 6:05 pm in the office
const ask = { at: T, from: 'you', subject: 'Two asks from Kenneth Chuah\'s demo, before Wed 3:00 pm call' };
const nick = (over = {}) => ({ id: 'nick', name: 'Nick', lastActiveAt: T + 46 * MIN, unread: [ask], doing: [{ id: 'kenneth-asks', title: 'Kenneth\'s asks: Amazon link and team setup' }], ...over });
const none = () => [];

test('Nick\'s evening replayed: told once 20 minutes after his last work, listed while it lasts', () => {
  // Value: protects=a member whose turn died with Michael's request unread reaches Michael; fails_when=the mail is never flagged, or flagged on every tick; why_new=15 Dec incident; seam=pure quietTick()
  let eps = {};
  // 6:51 pm: the turn just died, five minutes after his last work.
  let r = Q.quietTick([nick()], eps, none, [], T + 46 * MIN + 5 * MIN);
  assert.deepEqual(r.quiet, [], 'five minutes of quiet is no stall');
  eps = r.episodes;
  // 7:11 pm: twenty minutes without work, mail an hour old.
  r = Q.quietTick([nick()], eps, none, [], T + 66 * MIN);
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].kind, 'quiet');
  assert.deepEqual(r.quiet.map((m) => [m.id, m.silentMin, m.unread, m.card.id]), [['nick', 20, 1, 'kenneth-asks']]);
  eps = r.episodes;
  // 7:23 pm standup: still listed, not told again.
  r = Q.quietTick([nick()], eps, none, [], T + 78 * MIN);
  assert.deepEqual(r.notes, [], 'told once');
  assert.equal(r.quiet[0].silentMin, 32);
  const note = Q.quietNote('quiet', r.quiet[0]);
  assert.equal(note.subject, 'Nick has gone quiet');
  assert.match(note.body, /^Nick has done no work for 32 minutes and has 1 message waiting in their inbox, the oldest from you "Two asks from Kenneth Chuah's demo, before Wed 3:00 pm call"; Doing card kenneth-asks "Kenneth's asks: Amazon link and team setup"\./);
  assert.match(note.body, /a message wakes a member only once\. Send Nick a short message naming what they owe; a new message wakes them\./);
});

test('not quiet: a member inside a long tool call, mail just arrived, or nothing owed', () => {
  // Value: protects=no false alarms on busy or idle members; fails_when=idle time alone flags (learning fleet-lastactive-is-idle-time) or a 14 minute build is flagged; why_new=new rule; seam=pure quietTick()
  const now = T + 3 * 60 * MIN;
  assert.deepEqual(Q.quietTick([nick({ lastActiveAt: now - 14 * MIN })], {}, none, [], now).quiet, [], 'worked 14 minutes ago');
  assert.deepEqual(Q.quietTick([nick({ unread: [{ ...ask, at: now - 2 * MIN }], doing: [] })], {}, none, [], now).quiet, [], 'mail two minutes old waits for its wake');
  assert.deepEqual(Q.quietTick([nick({ unread: [], doing: [] })], {}, none, [], now).quiet, [], 'idle with nothing owed is just idle');
});

test('a Doing card with an empty inbox: quiet after two hours, and the note says to move the card if it is not being worked', () => {
  // Value: protects=D1 B: a member that said it was on it and then went silent; fails_when=the Doing rule fires early or never; why_new=new rule; seam=pure quietTick()
  const m = nick({ unread: [], lastActiveAt: T });
  assert.deepEqual(Q.quietTick([m], {}, none, [], T + 119 * MIN).quiet, []);
  const r = Q.quietTick([m], {}, none, [], T + 120 * MIN);
  assert.equal(r.notes.length, 1);
  const note = Q.quietNote('quiet', r.quiet[0]);
  assert.match(note.body, /^Nick has done no work for 2 hours and has Doing card kenneth-asks/);
  assert.match(note.body, /Doing means someone is working on it now\..*If the card is finished or waits on someone, move it to match\./);
});

test('sleep and stopped time are not silence', () => {
  // Value: protects=waking the Mac never flags every member with mail; fails_when=a three hour sleep counts as three hours of silence; why_new=silentEngine 2026-10-17 lesson; seam=pure notePause() and awakeMs()
  const last = T;
  let spans = Q.notePause([], last + 5 * MIN, last + 3 * 60 * MIN);
  const m = nick({ lastActiveAt: last, unread: [{ ...ask, at: last }] });
  assert.deepEqual(Q.quietTick([m], {}, none, spans, last + 3 * 60 * MIN + MIN).quiet, [], 'six awake minutes');
  const r = Q.quietTick([m], {}, none, spans, last + 3 * 60 * MIN + 15 * MIN);
  assert.deepEqual(r.quiet.map((x) => x.silentMin), [20], 'five before the sleep, fifteen after');
  spans = Q.notePause(spans, last + 3 * 60 * MIN - MIN, last + 3 * 60 * MIN + 2 * MIN);
  assert.equal(spans.length, 1, 'touching spans merge');
  assert.equal(Q.awakeMs(last, last + 4 * 60 * MIN, spans), 4 * 60 * MIN - (3 * 60 * MIN + 2 * MIN - 5 * MIN));
});

test('work ends the episode, and a later stall is told again', () => {
  // Value: protects=one note per stall, not one per member for ever; fails_when=an old episode swallows a new stall; why_new=new rule; seam=pure quietTick()
  let r = Q.quietTick([nick()], {}, none, [], T + 70 * MIN);
  assert.equal(r.notes.length, 1);
  r = Q.quietTick([nick({ lastActiveAt: T + 71 * MIN, unread: [] , doing: [] })], r.episodes, none, [], T + 72 * MIN);
  assert.deepEqual(r.episodes, {}, 'he worked: the episode ends');
  r = Q.quietTick([nick({ lastActiveAt: T + 72 * MIN, unread: [{ ...ask, at: T + 72 * MIN }] })], r.episodes, none, [], T + 95 * MIN);
  assert.deepEqual(r.notes.map((n) => n.kind), ['quiet'], 'a new stall is news');
});

test('Michael\'s messages: one too new to count keeps the episode; two with no work bring the second note, once', () => {
  // Value: protects=the escalation to the owner through Michael after two tries; fails_when=a fresh wake resets the episode and repeats the first note, or the owner note repeats; why_new=D1 B; seam=pure quietTick() with wakesOf
  const m = nick({ unread: [], lastActiveAt: T });
  let wakes = [];
  const wakesOf = (id, since) => wakes.filter((t) => t >= since);
  let now = T + 120 * MIN;
  let r = Q.quietTick([m], {}, wakesOf, [], now);
  assert.deepEqual(r.notes.map((n) => n.kind), ['quiet']);
  // Michael sends Nick a message: in his inbox, too new to count as old mail.
  wakes = [now + MIN];
  now += 2 * MIN;
  r = Q.quietTick([{ ...m, unread: [{ at: now - MIN, from: 'you', subject: 'Where are Kenneth\'s asks?' }] }], r.episodes, wakesOf, [], now);
  assert.deepEqual(r.notes, [], 'the same episode, not a new note');
  assert.equal(r.quiet[0].wakes, 1);
  wakes.push(now + 25 * MIN);
  now += 30 * MIN;
  r = Q.quietTick([{ ...m, unread: [{ at: T + 123 * MIN, from: 'you' }] }], r.episodes, wakesOf, [], now);
  assert.deepEqual(r.notes, [], 'the second message is five minutes old');
  now += 20 * MIN;
  r = Q.quietTick([{ ...m, unread: [{ at: T + 123 * MIN, from: 'you' }] }], r.episodes, wakesOf, [], now);
  assert.deepEqual(r.notes.map((n) => n.kind), ['owner']);
  const note = Q.quietNote('owner', r.notes[0].member);
  assert.equal(note.subject, 'Nick still quiet');
  assert.match(note.body, /^You sent Nick 2 messages since they went quiet, and Nick has still done no work for .*Hand what they owe to a teammate who can do it; if only Nick can, ask the owner on Needs you what to do/);
  r = Q.quietTick([{ ...m, unread: [{ at: T + 123 * MIN, from: 'you' }] }], r.episodes, wakesOf, [], now + 30 * MIN);
  assert.deepEqual(r.notes, [], 'once');
});

test('Michael\'s list each turn names the member, how long and what they owe; no dashes in any words', () => {
  // Value: protects=the list Michael reads every turn and the house rule on dashes; fails_when=the kind is not rendered, or a note or head has a dash; why_new=new list; seam=stuckCardsContext()
  const r = Q.quietTick([nick()], {}, none, [], T + 70 * MIN);
  const m = r.quiet[0];
  const text = O.stuckCardsContext([{ id: m.id, title: m.name, issue: 'member-quiet', member: { silentMin: m.silentMin, what: Q.quietWhat(m), wakes: 1 } }]);
  assert.match(text, /^TEAM MEMBERS GONE QUIET, longest first\./);
  assert.match(text, /\n- Nick \(nick\): no work for 24 min; 1 message waiting in their inbox, the oldest from you "Two asks from Kenneth Chuah's demo, before Wed 3:00 pm call"; Doing card kenneth-asks "Kenneth's asks: Amazon link and team setup"; you sent 1 message since$/);
  for (const words of [text, ...['quiet', 'owner'].flatMap((k) => Object.values(Q.quietNote(k, { ...m, wakes: 2 })))]) assert.doesNotMatch(words, /[–—]| - /);
});

test('through the real tick: Michael is told once, lists Nick, and the roster says gone quiet, not busy', async (t) => {
  // Value: protects=the wiring from the board guard to Michael's inbox, list and roster; fails_when=the tick skips members, the note repeats, or the roster still says busy; why_new=15 Dec incident; seam=refreshOwnerRequests(), stuckCards() and teamRoster(); no_claim=Michael's handling (agent behavior)
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'md-quiet-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const hive = new HiveManager(() => home);
  await hive.ensureAgent({ id: 'god', name: 'Michael', provider: 'claude', cwd: home, isGod: true });
  await hive.ensureAgent({ id: 'nick', name: 'Nick', provider: 'claude', cwd: home, role: 'IT' });
  await hive.ensureAgent({ id: 'pam', name: 'Pam', provider: 'claude', cwd: home, role: 'Support' });
  const now = Date.now();
  fs.writeFileSync(path.join(hive.root(), 'agents', 'nick', 'inbox', 'm1.json'), JSON.stringify({ id: 'm1', from: 'god', to: 'nick', act: 'request', subject: 'Two asks from Kenneth', body: 'x', created_at: new Date(now - 60 * MIN).toISOString(), requires_reply: true }));
  hive.writeTasks([{ id: 'kenneth-asks', title: 'Kenneth\'s asks', status: 'doing', assignee: 'nick', dependsOn: [], priority: 3, createdAt: new Date(now - 70 * MIN).toISOString() }]);
  hive.writeFleetSnapshot({ ts: now, agents: [{ id: 'god', name: 'Michael', isGod: true }, { id: 'nick', name: 'Nick', role: 'IT' }, { id: 'pam', name: 'Pam', role: 'Support' }] });
  const covered = new Set();
  hive.memberLiveness = (id) => ({ lastActiveAt: id === 'nick' ? now - 62 * MIN : now, covered: covered.has(id) });
  hive.officePaused = () => false;
  const inbox = (id) => {
    const dir = path.join(hive.root(), 'agents', id, 'inbox');
    return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  };
  hive.refreshOwnerRequests();
  hive.refreshOwnerRequests();
  const notes = inbox('god').filter((m) => m.subject === 'Nick has gone quiet');
  assert.equal(notes.length, 1, 'to Michael, once');
  assert.equal(notes[0].conversation, 'card:kenneth-asks');
  assert.match(notes[0].body, /the oldest from you "Two asks from Kenneth"/);
  assert.equal(inbox('nick').length, 1, 'nothing sent to Nick by the app (D2 A)');
  assert.deepEqual(hive.stuckCards().filter((c) => c.issue === 'member-quiet').map((c) => c.id), ['nick']);
  assert.match(hive.teamRoster().status, /Nick gone quiet \(Kenneth's asks\)/);
  assert.doesNotMatch(hive.teamRoster().status, /Nick busy/);
  assert.ok(hive.logTail(50, 'member-quiet').length >= 1, 'kept in the office log');

  // Covered by another watch (not running, stuck, paused): off the list, no note.
  covered.add('nick');
  hive.refreshOwnerRequests();
  assert.deepEqual(hive.stuckCards().filter((c) => c.issue === 'member-quiet'), []);
  assert.match(hive.teamRoster().status, /Nick busy \(Kenneth's asks\)/);

  // When the cover ends (the owner resumes Nick), the silence counts from then, not from before it.
  covered.delete('nick');
  hive.refreshOwnerRequests();
  assert.deepEqual(hive.stuckCards().filter((c) => c.issue === 'member-quiet'), [], 'no note the moment a cover ends');
  assert.equal(inbox('god').filter((m) => m.subject === 'Nick has gone quiet').length, 1);
});

test('main feeds the watch only work events, skips covered members, and pauses the clock while the office is stopped or closing', () => {
  // Value: protects=the liveness signal (a Claude status tick comes while idle) and the cover rules; fails_when=any hook event counts as work, or a covered member is flagged twice; why_new=new wiring; seam=source
  const main = read('src/main/index.ts');
  assert.match(main, /const QUIET_WORK_EVENTS = new Set\(\['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Stop', 'SubagentStop', 'PreCompact', 'PostCompact'\]\);/);
  assert.match(main, /if \(agentId && QUIET_WORK_EVENTS\.has\(event\)\) lastQuietWorkAt\.set\(agentId, Date\.now\(\)\);/);
  assert.match(main, /const covered = !running \|\| !!silentWatch\?\.episode\(agentId\) \|\| hookServer\.isStuck\(agentId\)\n    \|\| control\.shouldHalt\(agentId\) \|\| control\.isAutoDeliveryPaused\(agentId\) \|\| control\.toolDecision\(agentId, ''\)\.deny;/);
  assert.match(main, /lastActiveAt: lastQuietWorkAt\.get\(agentId\) \?\? quietWatchFrom/);
  assert.match(main, /hive\.officePaused = \(\) => officeStopped\(\) \|\| closingTimeRef\?\.isActive\(\) === true;/);
});

test('Michael\'s rules and the standup work the list; an office on the old standup text gets the new one', () => {
  // Value: protects=Michael knows what the list is for, every turn and every hour; fails_when=the standup or his rules do not mention it, or the old text stays; why_new=D1 B; seam=source and config
  const cfg = loadTs('src/main/config.ts');
  assert.match(cfg.OPS_STANDUP_FOCUS, /Message each member gone quiet, naming what they owe; keep the board right\.$/);
  assert.ok(cfg.OPS_STANDUP_FOCUS.length <= 600, 'fits the schedule editor');
  assert.ok(cfg.OPS_STANDUP_BUILT_IN_FOCUSES.some((f) => f.includes('whether each member still runs') && f.endsWith('Re-engage anyone stalled; keep the board right.')), 'the 2026-12-01 text is upgraded');
  assert.match(read('src/main/hive.ts'), /the app tells you once that they have gone quiet and lists them each turn: a turn can stop part way, and a message wakes a member only once, so send them a short message naming what they owe\./);
});
