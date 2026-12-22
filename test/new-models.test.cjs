'use strict';

/**
 * Michael's new model card (docs/designs/opus-5-6.md, Part B): who is offered a
 * newer model, the test before anyone moves, the change itself and the restart
 * that waits until a member is free.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { NEW_HIRES, newModelOffers, newModelsShown, shortModelLabel } = loadTs('src/shared/newModels.ts');
const { withModelInCommand, tokenizeCommand } = loadTs('src/shared/commandLine.ts');
const { readModelTest, testModel } = loadTs('src/main/modelTest.ts');
const { lastAnsweredBy } = loadTs('src/main/transcriptText.ts');
const { listsModel } = loadTs('src/shared/modelCatalogPayload.ts');
const { modelMoveTick } = loadTs('src/renderer/src/hooks/modelMoves.ts');
const { providers } = require('../src/shared/modelCatalog.json');

const rows = providers.claude;
const NOW = '2.1.354 (Claude Code)';
const pairs = (offers) => offers.map((o) => [o.id, o.fromLabel, o.toLabel]);

// ─── who is offered what ────────────────────────────────────────────────────

test('each member behind the newest of its line gets a row, new hires too', () => {
  const offers = newModelOffers([
    { id: 'god', model: 'claude-opus-5-5' },
    { id: 'pam', model: 'claude-opus-4-8[1m]' },
    { id: 'jim', model: 'claude-sonnet-5' },
    { id: 'now', model: 'claude-opus-5-6' },
    { id: 'none' },
    { id: 'alias', model: 'opus' },
    { id: NEW_HIRES, model: 'claude-opus-5-5' }
  ], rows, NOW);
  assert.deepEqual(pairs(offers), [
    ['god', 'Opus 5.5', 'Opus 5.6'], ['pam', 'Opus 4.8', 'Opus 5.6'], ['jim', 'Sonnet 5', 'Sonnet 5.6'], [NEW_HIRES, 'Opus 5.5', 'Opus 5.6']
  ]);
  assert.equal(shortModelLabel('Opus 5.6 · 1M'), 'Opus 5.6');
});

test('the card waits for the Claude Code the model needs, also when nobody could read it', () => {
  const on = (v) => newModelOffers([{ id: 'pam', model: 'claude-opus-5-5' }], rows, v);
  assert.equal(on('2.1.353').length, 0);
  assert.equal(on(null).length, 0);
  assert.equal(on('garbage').length, 0);
  assert.equal(on('2.1.354').length, 1);
  // A step this Claude Code does run is still offered.
  assert.deepEqual(pairs(newModelOffers([{ id: 'h', model: 'claude-haiku-4-5-20251001' }], rows, '2.1.300')), [['h', 'Haiku 4.5', 'Haiku 5.5']]);
});

test('Not now holds until a still newer model, and the newest one is offered', () => {
  const later = [{ id: 'claude-opus-5-7', label: 'Opus 5.7 · 1M', minCli: '2.1.400', replaces: ['claude-opus-5-6', 'claude-opus-5-5'] }, ...rows];
  const pam = [{ id: 'pam', model: 'claude-opus-5-5' }, { id: 'jim', model: 'claude-opus-5-5' }];
  const off = { pam: 'claude-opus-5-6' };
  assert.deepEqual(newModelOffers(pam, rows, NOW, off).map((o) => o.id), ['jim'], 'only the one put off');
  assert.deepEqual(newModelOffers(pam, later, '2.1.400', off).map((o) => o.to), ['claude-opus-5-7', 'claude-opus-5-7']);
  // 5.7 needs a newer Claude Code here: 5.6 is still the newest it runs.
  assert.deepEqual(newModelOffers(pam, later, NOW).map((o) => o.to), ['claude-opus-5-6', 'claude-opus-5-6']);
  assert.equal(newModelOffers(pam, later, NOW, { pam: 'claude-opus-5-7', jim: 'claude-opus-5-7' }).length, 0, 'putting off 5.7 is not a yes to 5.6');
});

test('the card shows for offers or a member that could not restart', () => {
  assert.equal(newModelsShown(null), false);
  assert.equal(newModelsShown({ offers: [], failed: [] }), false);
  assert.equal(newModelsShown({ offers: [], failed: [{ id: 'pam', label: 'Opus 5.6' }] }), true);
});

// ─── the start command ──────────────────────────────────────────────────────

test('only the model in a start command changes; every other option stays as typed', () => {
  const to = (c, m = 'claude-opus-5-6') => withModelInCommand(c, '--model', m);
  assert.equal(to('claude --model claude-opus-5-5 --verbose'), 'claude --model claude-opus-5-6 --verbose');
  assert.equal(to('claude --model=claude-opus-5-5 --add-dir "/My Files/x"'), 'claude --model claude-opus-5-6 --add-dir "/My Files/x"');
  assert.equal(to('claude --model a --verbose --model=b'), 'claude --model claude-opus-5-6 --verbose', 'a repeated flag goes');
  assert.equal(to('"/Program Files/claude" --verbose'), '"/Program Files/claude" --verbose --model claude-opus-5-6', 'a missing one is added');
  assert.equal(to('claude --model --verbose'), 'claude --model claude-opus-5-6 --verbose', 'a flag without a value eats nothing');
  assert.equal(to("claude --model 'Gemini 3 Pro' -x"), 'claude --model claude-opus-5-6 -x');
  assert.equal(withModelInCommand('claude --model a --verbose', '--model', undefined), 'claude --verbose', 'no model takes it out');
  assert.equal(to(''), '');
  assert.deepEqual(tokenizeCommand(to('claude --model a', 'Gemini 3.1 Pro (High)')), ['claude', '--model', 'Gemini 3.1 Pro (High)']);
});

// ─── the test before anyone moves ───────────────────────────────────────────

// Value: protects=nobody is moved to a model that can't answer; fails_when=Claude Code's refusal, written where the answer goes, counts as an answer; why_new=no test before a change existed; seam=none; no_claim=a real Enterprise block (made up model id only, 2026-12-21)
test('a model passes only when it answered itself', () => {
  const read = (text, answeredBy, ok = true) => readModelTest('claude-opus-5-6', { ok, text, answeredBy });
  assert.equal(read('ready', { model: 'claude-opus-5-6' }), 'ok');
  assert.equal(read('Ready.', { model: 'claude-opus-5-6' }), 'ok');
  assert.equal(readModelTest('claude-opus-4-8[1m]', { ok: true, text: 'ready', answeredBy: { model: 'claude-opus-4-8' } }), 'ok', 'the window note is not another model');
  assert.equal(read("There's an issue with the selected model (claude-opus-5-6).", { apiError: 'model_not_found' }), 'refused');
  assert.equal(read("'claude-opus-5-6' is not available. Your organization restricts model selection.", { apiError: 'unknown' }), 'refused');
  assert.equal(read('ready', { model: 'claude-opus-5-5' }), 'refused', 'another model answered');
  assert.equal(read('API Error: Overloaded', { apiError: 'overloaded' }), 'unchecked');
  assert.equal(read('Well, hello', { model: 'claude-opus-5-6' }), 'unchecked');
  assert.equal(read('ready', undefined), 'unchecked');
  assert.equal(readModelTest('claude-opus-5-6', { ok: false, error: 'hidden session timed out' }), 'unchecked');
});

test('the transcript names who answered, or the refusal', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'new-models-')), 's.jsonl');
  const write = (extra, message) => fs.writeFileSync(file, `${JSON.stringify({ type: 'assistant', ...extra, message: { content: [{ type: 'text', text: 'x' }], ...message } })}\n`);
  // The shape Claude Code 2.1.354 wrote for a made up model (2026-12-21).
  write({ isApiErrorMessage: true, error: 'model_not_found', apiErrorStatus: 404 }, { model: '<synthetic>' });
  assert.deepEqual(lastAnsweredBy(file), { apiError: 'model_not_found' });
  write({}, { model: 'claude-opus-5-6' });
  assert.deepEqual(lastAnsweredBy(file), { model: 'claude-opus-5-6' });
  assert.equal(lastAnsweredBy(`${file}.missing`), null);
});

// Value: protects=Upgrade works right after an update; fails_when=the check trusts only the saved online list, which can be older than the app (owner's office, 2026-12-21: always "Could not check"); why_new=found live; seam=none; no_claim=none beyond protects
test('a model the app ships with can be tested while the saved online list is still older', () => {
  const baked = require('../src/shared/modelCatalog.json');
  const older = { version: 1, providers: { claude: rows.filter((r) => !/5-6$/.test(r.id)) } };
  assert.equal(listsModel('claude', 'claude-opus-5-6', '0.7.0', [older, baked]), true);
  assert.equal(listsModel('claude', 'claude-opus-5-6', '0.7.0', [older]), false);
  assert.equal(listsModel('claude', 'claude-opus-5-6', '0.6.9', [null, baked]), false, 'not for an app too old for it');
  assert.equal(listsModel('claude', '--evil', '0.7.0', [older, baked]), false, 'only a listed id becomes a --model value');
  const main = fs.readFileSync(path.join(__dirname, '../src/main/index.ts'), 'utf8');
  assert.match(main, /listsModel\('claude', model, app\.getVersion\(\), \[savedModelCatalog\(\), bakedModelCatalog/);
});

test('a double click runs one test, and a crash is not a pass', async () => {
  let runs = 0;
  const run = async (_p, o) => { runs++; await new Promise((r) => setImmediate(r)); return { ok: true, text: 'ready', answeredBy: { model: o.model } }; };
  const both = await Promise.all([testModel('m', run, { cwd: '/' }), testModel('m', run, { cwd: '/' })]);
  assert.deepEqual([both, runs], [['ok', 'ok'], 1]);
  assert.equal(await testModel('m', async () => { throw new Error('x'); }, { cwd: '/' }), 'unchecked');
});

// ─── restarting when free ───────────────────────────────────────────────────

const M = 'claude-opus-5-6';
const member = (id, over = {}) => ({ id, ptyId: `${id}-pty`, model: M, status: 'idle', ...over });
const tick = (over) => modelMoveTick({
  moves: { a: { to: M, label: 'Opus 5.6' } }, members: [member('a')], otherRestart: () => false, untouched: () => true, hold: false, freeBefore: new Set(['a']), now: 1000, ...over
});

// Value: protects=a member's work is never cut off by a model change; fails_when=a move shares the 10 minute queue or treats a waiting prompt as free; why_new=the older queue interrupts by design; seam=none; no_claim=a job left running in the background while idle
test('a member restarts only when idle twice in a row with its prompt untouched', () => {
  assert.equal(tick({ freeBefore: new Set() }).go, null, 'free for the first time');
  assert.deepEqual([...tick({ freeBefore: new Set() }).free], ['a']);
  assert.equal(tick({}).go, 'a');
  for (const status of ['working', 'thinking', 'compacting', 'looping', 'waiting', 'blocked']) {
    const r = tick({ members: [member('a', { status })], now: Number.MAX_SAFE_INTEGER });
    assert.deepEqual([r.go, r.free.size, r.drop], [null, 0, []], `${status} waits, however long`);
  }
  assert.equal(tick({ untouched: () => false }).go, null);
  assert.equal(tick({ hold: true }).go, null);
  assert.equal(tick({ otherRestart: () => true }).go, null, 'the other restart applies the model too');
});

test('members go one at a time', () => {
  const moves = { a: { to: M, label: '' }, b: { to: M, label: '' } };
  const r = tick({ moves, members: [member('a'), member('b')], freeBefore: new Set(['a', 'b']) });
  assert.equal(r.go, 'a');
  assert.deepEqual([...r.free], ['a', 'b']);
});

test('a closed member, or one given another model since, has nothing left to wait for', () => {
  assert.deepEqual(tick({ members: [] }).drop, ['a']);
  assert.deepEqual(tick({ members: [member('a', { ptyId: undefined })] }).drop, ['a']);
  assert.deepEqual(tick({ members: [member('a', { model: 'claude-opus-5' })] }).drop, ['a']);
});

test('a failed restart is tried again after its pause, whatever the floor says', () => {
  const failed = { a: { to: M, label: '', failed: true, retryAt: 2000 } };
  const down = [member('a', { status: 'working' })];
  assert.equal(tick({ moves: failed, members: down, freeBefore: new Set() }).go, null);
  assert.equal(tick({ moves: failed, members: down, freeBefore: new Set(), now: 2000 }).go, 'a');
});

// ─── Upgrade and Not now, with the real store ───────────────────────────────

const ls = new Map();
globalThis.localStorage = { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
let config;
let answers;
const tested = [];
globalThis.window = {
  localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
  cth: {
    updateConfig: async (patch) => { Object.assign(config, patch); return config; },
    newModelContext: async () => ({ ready: true, cliVersion: NOW, newHires: config.defaultModel, notNow: config.newModelsNotNow ?? {} }),
    testModel: async (id) => { tested.push(id); return answers[id] ?? 'ok'; }
  }
};
const { useStore } = loadTs('src/renderer/src/store/store.ts');
const { readNewModels, upgradeModels, notNowNewModels } = loadTs('src/renderer/src/shell/newModels.ts');
const { setMemberModel } = loadTs('src/renderer/src/store/memberModel.ts');

const agent = (id, model, over = {}) => ({ id, name: id, ptyId: `${id}-pty`, provider: 'claude', command: `claude --model ${model} --verbose`, model, status: 'idle', ...over });
function office() {
  config = { defaultModel: 'claude-opus-5-5', godModel: 'claude-opus-5-5' };
  answers = {};
  tested.length = 0;
  useStore.setState({
    agents: [agent('god', 'claude-opus-5-5', { isGod: true }), agent('pam', 'claude-opus-5-5'), agent('jim', 'claude-sonnet-5-5'), agent('helper', 'claude-sonnet-4-6[1m]', { isAssistant: true }), agent('cody', 'gpt-6-astra', { provider: 'codex', command: 'codex' })],
    modelMoves: {}, modelUpgrade: null
  });
}
const get = (id) => useStore.getState().agents.find((a) => a.id === id);

test('Upgrade saves the model and the start command, queues each restart, and puts the unticked off', async () => {
  office();
  const { offers } = await readNewModels(true);
  assert.deepEqual(offers.map((o) => o.id), ['god', 'pam', 'jim', NEW_HIRES], 'Claude members only, never the helper');
  await upgradeModels(offers.filter((o) => o.id !== 'jim'), offers.filter((o) => o.id === 'jim'));
  assert.deepEqual(tested, ['claude-opus-5-6'], 'one test per model that someone moves to');
  assert.equal(get('pam').command, 'claude --model claude-opus-5-6 --verbose');
  assert.equal(get('pam').model, 'claude-opus-5-6');
  assert.equal(config.godModel, 'claude-opus-5-6', 'Michael starts from his own setting');
  assert.equal(config.defaultModel, 'claude-opus-5-6');
  assert.equal(get('jim').model, 'claude-sonnet-5-5');
  assert.deepEqual(Object.keys(useStore.getState().modelMoves), ['god', 'pam']);
  assert.deepEqual((await readNewModels(true)).offers, [], 'moved or put off: the card leaves');
});

// Value: protects=a refused model changes nobody; fails_when=members are saved before every test is back; why_new=new path; seam=none; no_claim=none beyond protects
test('a refused or unchecked model changes nobody, and the card says which', async () => {
  office();
  const before = JSON.stringify([useStore.getState().agents, config]);
  const { offers } = await readNewModels(true);
  answers = { 'claude-sonnet-5-6': 'refused' };
  await upgradeModels(offers, []);
  assert.deepEqual(useStore.getState().modelUpgrade, { phase: 'refused', labels: ['Sonnet 5.6'], others: true });
  answers = { 'claude-sonnet-5-6': 'unchecked', 'claude-opus-5-6': 'unchecked' };
  await upgradeModels(offers, []);
  assert.deepEqual(useStore.getState().modelUpgrade, { phase: 'unchecked', labels: ['Opus 5.6', 'Sonnet 5.6'], others: false });
  assert.equal(JSON.stringify([useStore.getState().agents, config]), before);
  assert.deepEqual(useStore.getState().modelMoves, {});
});

test('a member or default changed while the card was open is left alone', async () => {
  office();
  const { offers } = await readNewModels(true);
  setMemberModel('pam', 'claude-opus-5');
  config.defaultModel = 'claude-sonnet-5-5';
  await upgradeModels(offers.filter((o) => o.id === 'pam' || o.id === NEW_HIRES), []);
  assert.equal(get('pam').model, 'claude-opus-5');
  assert.equal(config.defaultModel, 'claude-sonnet-5-5');
  assert.deepEqual(useStore.getState().modelMoves, {});
});

test('Not now moves nobody and keeps what was put off before', async () => {
  office();
  config.newModelsNotNow = { old: 'x' };
  const { offers } = await readNewModels(true);
  await notNowNewModels(offers);
  assert.equal(config.newModelsNotNow.old, 'x');
  assert.equal(config.newModelsNotNow.pam, 'claude-opus-5-6');
  assert.deepEqual([(await readNewModels(true)).offers, get('pam').model, tested], [[], 'claude-opus-5-5', []]);
});

test('a member that could not restart brings the card back', async () => {
  office();
  setMemberModel('pam', 'claude-opus-5-6');
  useStore.getState().setModelMove('pam', { to: 'claude-opus-5-6', label: 'Opus 5.6', failed: true });
  assert.deepEqual((await readNewModels(true)).failed, [{ id: 'pam', label: 'Opus 5.6' }]);
});

// Value: protects=Pulse's "Try Sonnet" really changes the member's next start; fails_when=Apply or Undo saves only `model`; why_new=all three places shipped that way untested; seam=none; no_claim=the live start (checked by hand)
test('Pulse and the all clear tip change the start command through the same step', () => {
  office();
  assert.equal(setMemberModel('pam', 'claude-sonnet-5-6'), true);
  assert.equal(get('pam').command, 'claude --model claude-sonnet-5-6 --verbose');
  assert.equal(setMemberModel('pam', undefined), true);
  assert.equal(get('pam').command, 'claude --verbose');
  assert.equal(setMemberModel('gone', 'x'), false);
  for (const f of ['pulse/PulseView.tsx', 'AllClearTipCard.tsx']) {
    const src = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components', f), 'utf8');
    assert.doesNotMatch(src, /updateAgent\([^)]*model/, f);
    assert.match(src, /setMemberModel\(r\.agentId, r\.to/, f);
  }
});
