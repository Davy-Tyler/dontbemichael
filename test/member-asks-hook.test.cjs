'use strict';

/**
 * The PermissionRequest hook (docs/designs/member-asks-to-run.md, owner
 * 2026-12-21): the app answers a member's "may I run this?" so it never stalls
 * on a terminal question the owner can't see.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const home = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'md-asks-hook-')));
process.env.CLAUDE_CONFIG_DIR = path.join(home, '.claude');
test.after(() => fs.rmSync(home, { recursive: true, force: true }));

const electron = require.resolve('electron');
require.cache[electron] = {
  id: electron, filename: electron, loaded: true,
  exports: { Notification: class { show() {} static isSupported() { return false; } } }
};

const { HookServer } = loadTs('src/main/hooks.ts');
const { HiveManager } = loadTs('src/main/hive.ts');
const { MemberAskStore } = loadTs('src/main/memberAsks.ts');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

let cfg = { harnessHome: home };
async function setup(t, extra = {}) {
  const hive = new HiveManager(() => home);
  await hive.ensureAgent({ id: 'nick', name: 'Nick', cwd: home });
  const server = new HookServer(hive, () => null, () => cfg);
  t.after(() => server.stop());
  const told = [];
  const store = new MemberAskStore({ path: path.join(home, `asks-${Math.random()}.json`), tell: (to, m) => told.push({ to, ...m }), changed: () => {}, ...extra });
  server.memberAsks = store;
  const ask = (tool, input, more = {}) => server.handle({ hook_event_name: 'PermissionRequest', agent_id: 'nick', tool_name: tool, tool_input: input, cwd: home, ...more });
  return { hive, server, store, told, ask };
}

const decision = (r) => r && r.hookSpecificOutput && r.hookSpecificOutput.decision;

test('a risky command is held on a card and the member is told to carry on', async (t) => {
  // Value: protects=the stall Nick hit: a hook's "are you sure?" becomes a card, not a terminal prompt; fails_when=no answer is given or no card is filed; why_new=new hook; seam=none; no_claim=Claude Code reading the answer (live check T9)
  const { store, ask } = await setup(t);
  const r = ask('Bash', { command: 'git reset --hard abc', description: 'Reset' });
  assert.equal(decision(r).behavior, 'deny');
  assert.match(decision(r).message, /^Held for the owner/);
  assert.equal(store.waiting().length, 1);
  const id = store.waiting()[0].id;
  store.decide(id, 'once');
  assert.equal(decision(ask('Bash', { command: 'git reset --hard abc', description: 'Reset again' })).behavior, 'allow');
  assert.equal(decision(ask('Bash', { command: 'git reset --hard abc' })).behavior, 'deny', 'spent after one run');
});

test('the member\'s own messages and the app\'s own tools pass without a card', async (t) => {
  // Value: protects=D5 and app tools: a member's own messages never become cards; fails_when=an outbox write or an md-mail call makes a card; why_new=new hook; seam=none; no_claim=none beyond protects
  const { store, ask } = await setup(t);
  const outbox = path.join(home, 'hive', 'agents', 'nick', 'outbox', 'a.json');
  assert.equal(decision(ask('Write', { file_path: outbox, content: '{}' })).behavior, 'allow');
  assert.equal(decision(ask('Write', { file_path: path.join(home, 'hive', 'triage', '20261221-nick.json'), content: '{}' })).behavior, 'allow');
  assert.equal(decision(ask('mcp__md-mail__read_mail', { mailbox: 'hello' })).behavior, 'allow');
  assert.equal(store.waiting().length, 0);
});

test('a link in the member\'s own folder never opens a way out of it', { skip: process.platform === 'win32' }, async (t) => {
  // Value: protects=the pass for own messages covers the real file, not only its name; fails_when=a link inside inbox or outbox lets a write or a read reach a file outside with no card; why_new=0.7.0 ship review (DeepSeek); seam=none; no_claim=links made after the check, or on Windows
  const { store, ask } = await setup(t);
  const me = path.join(home, 'hive', 'agents', 'nick');
  const away = path.join(home, 'away');
  fs.mkdirSync(path.join(away, 'deep'), { recursive: true });
  fs.mkdirSync(path.join(me, 'outbox'), { recursive: true });
  const made = [['k', path.join(away, 'secret')], ['d', path.join(away, 'deep')]].map(([n, to]) => { const p = path.join(me, 'outbox', n); fs.symlinkSync(to, p); return p; });
  t.after(() => made.forEach((p) => fs.rmSync(p, { force: true })));
  assert.equal(decision(ask('Write', { file_path: made[0], content: 'x' })).behavior, 'deny', 'a link to a file not there yet');
  fs.writeFileSync(path.join(away, 'secret'), 's');
  assert.equal(decision(ask('Write', { file_path: made[0], content: 'x' })).behavior, 'deny');
  assert.equal(decision(ask('Write', { file_path: path.join(made[1], 'x.json'), content: 'x' })).behavior, 'deny');
  for (const c of ['cat outbox/k', 'cat outbox/d/x', 'cat outbox/d/../secret', 'cat outbox/*', 'cd outbox/d && cat x']) {
    assert.equal(decision(ask('Bash', { command: c }, { cwd: me })).behavior, 'deny', c);
  }
  assert.equal(store.waiting().length, 7);
  assert.equal(decision(ask('Bash', { command: 'cat outbox/a.json' }, { cwd: me })).behavior, 'allow', 'its plain files still pass');
});

test('no answer where the terminal should still ask', async (t) => {
  // Value: protects=1:1, question tools and odd frames keep today's prompt; fails_when=the app answers for a session the owner is driving; why_new=new hook; seam=none; no_claim=none beyond protects
  const { hive, store, ask } = await setup(t);
  assert.deepEqual(ask('AskUserQuestion', { questions: [] }), {});
  assert.deepEqual(ask('ExitPlanMode', {}), {});
  assert.deepEqual(ask('Bash', { command: 'git reset' }, { cwd: '' }), {});
  assert.deepEqual(ask('Bash', { command: 'git reset' }, { tool_input_trimmed: true }), {});
  hive.setAgentHold('nick', true);
  assert.deepEqual(ask('Bash', { command: 'git reset' }), {});
  hive.setAgentHold('nick', false);
  assert.equal(store.waiting().length, 0);
});

test('Michael is held as any member is, even where an older version left auto mode off', async (t) => {
  // Value: protects=Michael never stops in his terminal on a question; fails_when=a stored autoMode: false is read again and his asks go unanswered; why_new=owner 2026-12-21, the Autonomy setting is gone; seam=none; no_claim=none beyond protects
  const hive = new HiveManager(() => home);
  await hive.ensureAgent({ id: 'god', name: 'Michael', cwd: home, isGod: true });
  const server = new HookServer(hive, () => null, () => cfg);
  t.after(() => server.stop());
  server.memberAsks = new MemberAskStore({ path: path.join(home, 'asks-god.json'), tell: () => {}, changed: () => {} });
  const ask = () => server.handle({ hook_event_name: 'PermissionRequest', agent_id: 'god', tool_name: 'Bash', tool_input: { command: 'git reset' }, cwd: home });
  cfg = { harnessHome: home, autoMode: false };
  assert.equal(decision(ask()).behavior, 'deny');
  cfg = { harnessHome: home };
  assert.equal(decision(ask()).behavior, 'deny');
});

test('a store that cannot save refuses, naming Michael', async (t) => {
  // Value: protects=fail closed: a broken store never lets a call run; fails_when=the error escapes or becomes allow; why_new=new hook; seam=none; no_claim=none beyond protects
  const { server } = await setup(t);
  server.memberAsks = new MemberAskStore({ path: path.join(home, 'no', 'such', 'dir', 'asks.json'), tell: () => {}, changed: () => {} });
  const r = server.handle({ hook_event_name: 'PermissionRequest', agent_id: 'nick', tool_name: 'Bash', tool_input: { command: 'git reset' }, cwd: home });
  assert.equal(decision(r).behavior, 'deny');
  assert.match(decision(r).message, /could not ask the owner/);
});

test('every member session installs the hook, and old Claude Code skips it', () => {
  // Value: protects=the hook reaches members and an old CLI still starts; fails_when=the hook is left out or has no floor; why_new=new hook; seam=none; no_claim=none beyond protects
  assert.match(read('src/main/hive.ts'), /PermissionRequest: \[entry\('\*'\)\]/);
  assert.match(read('src/shared/modelCliFloor.ts'), /PermissionRequest: '2\.1\.353'/);
});
