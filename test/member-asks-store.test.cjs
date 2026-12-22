'use strict';

/**
 * A member's held asks (docs/designs/member-asks-to-run.md, owner 2026-12-21):
 * hold, decide, run once, rules, expiry, and a member let go.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { MemberAskStore } = loadTs('src/main/memberAsks.ts');

function store(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asks-'));
  let now = 1_000_000;
  const told = [];
  const counts = [];
  const filed = [];
  let changed = 0;
  const s = new MemberAskStore({
    path: path.join(dir, 'member-asks.json'),
    tell: (to, msg, fromOwner) => told.push({ to, ...msg, fromOwner }),
    changed: () => { changed++; },
    filed: (a) => filed.push(a),
    count: (agentId, tool, outcome) => counts.push(outcome),
    now: () => now,
    ...extra
  });
  return { s, told, counts, filed, dir, tick: (ms) => { now += ms; }, changes: () => changed };
}

const reset = { command: 'cd /IT/site && git reset -q --hard abc', description: 'Hard reset the site' };

test('an ask is held on one card; the same ask again shares it', () => {
  // Value: protects=one card per distinct ask, filed with Claude's words and the folder; fails_when=a repeat files a second card or the folder is lost; why_new=new store; seam=none; no_claim=none beyond protects
  const { s, filed, counts } = store();
  const v1 = s.answer('nick', 'Bash', reset, '/IT');
  assert.equal(v1.kind, 'held');
  assert.equal(v1.fresh, true);
  assert.equal(v1.ask.says, 'Hard reset the site');
  assert.equal(v1.ask.folder, '/IT/site');
  assert.deepEqual(v1.ask.rules, ['git reset']);
  const v2 = s.answer('nick', 'Bash', { ...reset, description: 'Reset again' }, '/IT');
  assert.equal(v2.kind, 'held');
  assert.equal(v2.fresh, false);
  assert.equal(s.waiting().length, 1);
  assert.equal(filed.length, 1);
  assert.deepEqual(counts, ['asked']);
});

test('Allow once lets the exact call run once, then it asks again', () => {
  // Value: protects=an approval is spent on the first matching rerun; fails_when=it runs twice or never; why_new=no tool_use_id, spent at once; seam=none; no_claim=none beyond protects
  const { s, told } = store();
  const { ask } = s.answer('nick', 'Bash', reset, '/IT');
  assert.equal(s.decide(ask.id, 'once'), true);
  assert.equal(s.decide(ask.id, 'once'), false, 'a second click is refused');
  assert.equal(told[0].fromOwner, true);
  assert.match(told[0].body, /git reset -q --hard abc$/);
  assert.equal(s.answer('nick', 'Bash', { ...reset, description: 'x' }, '/IT').kind, 'allow');
  assert.equal(s.answer('nick', 'Bash', reset, '/IT').kind, 'held');
  assert.equal(s.answer('pam', 'Bash', reset, '/IT').kind, 'held', 'another member is never covered');
});

test('Always allow saves the rule and covers the kind in any folder', () => {
  // Value: protects=E1: a rule per member for the command kind; fails_when=the rule is not saved, or covers another member or another kind; why_new=new store; seam=none; no_claim=none beyond protects
  const { s, told } = store();
  const { ask } = s.answer('nick', 'Bash', reset, '/IT');
  assert.equal(s.decide(ask.id, 'always'), true);
  assert.match(told[0].body, /git reset no longer needs asking/);
  assert.deepEqual(s.rulesOf('nick'), ['git reset']);
  assert.deepEqual(s.answer('nick', 'Bash', { command: 'git -C /other reset --hard def' }, '/IT'), { kind: 'allow', why: 'rule' });
  assert.equal(s.answer('nick', 'Bash', { command: 'git reset --hard def; rm -rf x' }, '/IT').kind, 'held');
  assert.equal(s.answer('pam', 'Bash', { command: 'git reset --hard def' }, '/IT').kind, 'held');
  assert.equal(s.removeRule('nick', 'git reset'), true);
  assert.equal(s.answer('nick', 'Bash', { command: 'git reset --hard zzz' }, '/IT').kind, 'held');
});

test('outside the walls: Allow once only, no rule ever (D3)', () => {
  // Value: protects=a click never opens the walls for good; fails_when=Always allow is taken for an unsandboxed call or a rule covers one; why_new=D3; seam=none; no_claim=none beyond protects
  const { s } = store();
  const { ask } = s.answer('nick', 'Bash', { command: 'git reset --hard x', dangerouslyDisableSandbox: true }, '/IT');
  assert.equal(ask.outside, true);
  assert.equal(ask.rules, undefined);
  assert.equal(s.decide(ask.id, 'always'), false);
  const plain = s.answer('nick', 'Bash', { command: 'git status' }, '/IT');
  s.decide(plain.ask.id, 'always');
  assert.equal(s.answer('nick', 'Bash', { command: 'git status', dangerouslyDisableSandbox: true }, '/IT').kind, 'held');
});

test('Don\'t allow, with or without words, reaches the member from the owner', () => {
  // Value: protects=a no and the owner's words reach the member as an ordinary message; fails_when=words are lost or the call later runs; why_new=new store; seam=none; no_claim=none beyond protects
  const { s, told } = store();
  const { ask } = s.answer('nick', 'Write', { file_path: '/desk/x.md', content: 'hi' }, '/desk');
  assert.equal(ask.rules, undefined, 'no rule for a file tool');
  assert.equal(s.decide(ask.id, 'always'), false);
  assert.equal(s.decide(ask.id, 'deny', 'Put it in the shared folder'), true);
  assert.equal(told[0].act, 'request');
  assert.match(told[0].body, /"Put it in the shared folder"/);
  const again = s.answer('nick', 'Write', { file_path: '/desk/x.md', content: 'hi' }, '/desk');
  assert.equal(again.kind, 'held');
  assert.equal(again.fresh, true, 'a declined call asks again on a new card');
});

test('a waiting or unused ask lapses after a day and the member is told', () => {
  // Value: protects=no stale approval runs later and members hear of a lapse; fails_when=expiry is skipped; why_new=new store; seam=none; no_claim=clock mocked
  const { s, told, tick } = store();
  const a = s.answer('nick', 'Bash', reset, '/IT').ask;
  const b = s.answer('nick', 'Bash', { command: 'git checkout --theirs .' }, '/IT').ask;
  s.decide(b.id, 'once');
  tick(25 * 60 * 60 * 1000);
  s.sweep();
  assert.equal(s.waiting().length, 0);
  assert.equal(s.answer('nick', 'Bash', { command: 'git checkout --theirs .' }, '/IT').kind, 'held');
  const subjects = told.map((t) => t.subject);
  assert.ok(subjects.includes('Ask lapsed'));
  assert.ok(subjects.includes('Allowed once, lapsed'));
  assert.equal(told.filter((t) => t.subject.includes('lapsed')).every((t) => t.fromOwner === false), true);
  void a;
});

test('a reworded rerun says a similar command was allowed', () => {
  // Value: protects=the owner sees an approval was not used as sent; fails_when=the similar note is missing; why_new=2a; seam=none; no_claim=none beyond protects
  const { s } = store();
  const first = s.answer('nick', 'Bash', { command: 'git reset --hard abc' }, '/IT').ask;
  s.decide(first.id, 'once');
  const second = s.answer('nick', 'Bash', { command: 'git reset -q --hard abc' }, '/IT').ask;
  assert.equal(second.similar.command, 'git reset --hard abc');
});

test('the plain words fill a waiting card only', () => {
  // Value: protects=D1 line reaches the card; fails_when=a decided card is rewritten; why_new=new store; seam=none; no_claim=none beyond protects
  const { s } = store();
  const { ask } = s.answer('nick', 'Bash', reset, '/IT');
  s.setWords(ask.id, 'Throws away unsaved changes in the website copy', 'Lost work cannot be undone.');
  assert.equal(s.waiting()[0].plain, 'Throws away unsaved changes in the website copy');
});

test('a member let go takes its rules, asks and cards with it', () => {
  // Value: protects=a later hire with the same id inherits nothing; fails_when=rules or cards survive the member; why_new=2a; seam=none; no_claim=none beyond protects
  const { s } = store();
  const a = s.answer('nick', 'Bash', reset, '/IT').ask;
  s.decide(a.id, 'always');
  s.answer('nick', 'Bash', { command: 'git checkout x' }, '/IT');
  s.answer('pam', 'Bash', { command: 'git checkout x' }, '/P');
  s.dropMember('nick');
  assert.deepEqual(s.rulesOf('nick'), []);
  assert.deepEqual(s.waiting().map((x) => x.agentId), ['pam']);
});

test('the store is the app\'s file, 0600, and survives a restart', () => {
  // Value: protects=an approval survives an app restart and agents cannot read the file; fails_when=mode or reload breaks; why_new=new file; seam=none; no_claim=Windows file modes
  const { s, dir } = store();
  const { ask } = s.answer('nick', 'Bash', reset, '/IT');
  s.decide(ask.id, 'once');
  const file = path.join(dir, 'member-asks.json');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  const again = new MemberAskStore({ path: file, tell: () => {}, changed: () => {}, now: () => 1_000_001 });
  assert.equal(again.answer('nick', 'Bash', reset, '/IT').kind, 'allow');
});

test('a store that cannot be saved throws, so the hook refuses', () => {
  // Value: protects=fail closed, never an allow by accident; fails_when=a failed save is swallowed and the call runs; why_new=new store; seam=none; no_claim=none beyond protects
  const { s } = store({ path: path.join(os.tmpdir(), 'no-such-dir-asks', 'x', 'member-asks.json') });
  assert.throws(() => s.answer('nick', 'Bash', reset, '/IT'));
});

test('an answer that cannot be saved changes nothing, and the owner can answer again', { skip: process.platform === 'win32' }, () => {
  // Value: protects=no rule or approval is live unless it was saved and the owner saw it work; fails_when=a failed save leaves an Always allow rule in force, or the card is gone with the member never told; why_new=0.7.0 ship review (coverage audit); seam=none; no_claim=a disk that fails between the write and the rename
  const { s, told, dir } = store();
  const { ask } = s.answer('nick', 'Bash', reset, '/IT');
  fs.chmodSync(dir, 0o500);
  try {
    assert.throws(() => s.decide(ask.id, 'always'));
    assert.throws(() => s.decide(ask.id, 'deny', 'Not today'));
  } finally { fs.chmodSync(dir, 0o700); }
  assert.deepEqual(s.rulesOf('nick'), []);
  assert.equal(told.length, 0);
  assert.equal(s.waiting().length, 1, 'the card still waits');
  assert.equal(s.waiting()[0].note, undefined);
  assert.equal(s.answer('nick', 'Bash', { command: 'git reset --hard other' }, '/IT').kind, 'held');
  assert.equal(s.decide(ask.id, 'deny', 'Not today'), true);
  assert.match(told[0].body, /Not today/);
});
