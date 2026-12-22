'use strict';

// The reply check's runner (src/main/replyCheck.ts): limiter, counts, holds
// and the path rules, with a fake model.
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const loadTs = require('./load-ts.cjs');

const ptyPath = require.resolve('node-pty');
require.cache[ptyPath] = { id: ptyPath, filename: ptyPath, loaded: true, exports: { spawn() { throw new Error('no real pty in tests'); } } };
const HM = loadTs('src/main/hiddenModel.ts');
const { ReplyChecker, CHECKS_AT_ONCE } = loadTs('src/main/replyCheck.ts');
const run = HM.runHiddenModel;
test.after(() => { HM.runHiddenModel = run; });

const MISS = '{"parts":[{"part":"Wording","wants_reply":true,"state":"no"},{"part":"Client sync","wants_reply":true,"state":"answered"}]}';
const PASS = '{"parts":[{"part":"Wording","wants_reply":true,"state":"answered"},{"part":"Client sync","wants_reply":true,"state":"acknowledged"}]}';
const messages = [{ from: 'brad@example.org', text: 'New wording? And a client sync?' }];

function checker(answers, extra = {}) {
  const calls = [];
  const told = [];
  const audit = [];
  let i = 0;
  HM.runHiddenModel = async (prompt, opts) => {
    calls.push({ prompt, opts });
    const a = Array.isArray(answers) ? answers[Math.min(i++, answers.length - 1)] : answers;
    return typeof a === 'function' ? a() : a;
  };
  const c = new ReplyChecker({ cwd: () => os.tmpdir(), command: () => 'claude', audit: (e) => audit.push(e), tellMichael: (s, b) => told.push({ s, b }), michaelName: () => 'Michael', agentName: (id) => id === 'pam' ? 'Pam' : id, ...extra });
  return { c, calls, told, audit };
}
const req = (over = {}) => ({ channel: 'email', path: 'send', writer: 'pam', key: '<m1@example.org>', reply: { text: 'Sure, a sync works.' }, collected: { messages }, ...over });

test('a reply that covers every part goes, with its parts; the model has no tools', async () => {
  const { c, calls, audit } = checker({ ok: true, text: PASS });
  const out = await c.check(req());
  assert.equal(out.go, true);
  assert.equal(out.parts.length, 2);
  assert.equal(calls[0].opts.noTools, true);
  assert.equal(calls[0].opts.settingSources, 'user');
  assert.equal(audit[0].kind, 'reply-check');
  assert.equal(audit[0].outcome, 'pass');
  assert.equal(JSON.stringify(audit).includes('sync'), false, 'audit rows carry counts, never text');
});

test('a miss goes back to the writer; the third for one message is held for Michael', async () => {
  const { c, told } = checker({ ok: true, text: MISS });
  const one = await c.check(req());
  assert.equal(one.go, false);
  assert.equal(one.held, false);
  assert.match(one.error, /"Wording"/);
  assert.equal((await c.check(req())).held, false);
  const third = await c.check(req());
  assert.equal(third.held, true);
  assert.match(third.error, /waits for Michael/);
  assert.equal(told.length, 1);
  assert.match(told[0].b, /release/);
  assert.match(told[0].b, /Sure, a sync works/, 'Michael gets the draft');
  // Another message from the same writer has its own count.
  assert.equal((await c.check(req({ key: '<other@example.org>' }))).held, false);
});

test('a released hold lets the next send of that reply go once, unchecked', async () => {
  const { c, calls } = checker({ ok: true, text: MISS });
  await c.check(req()); await c.check(req());
  const held = await c.check(req());
  const before = calls.length;
  assert.deepEqual(c.release('nope'), { found: false });
  assert.deepEqual(c.release(held.holdId), { found: true, writer: 'pam' });
  const out = await c.check(req());
  assert.deepEqual(out, { go: true, released: true });
  assert.equal(calls.length, before, 'no check ran');
  assert.equal((await c.check(req())).go, false, 'once only');
});

test('a send whose check cannot run is refused once, then held (D7)', async () => {
  const { c, told } = checker({ ok: false, error: 'engine unavailable' });
  const one = await c.check(req());
  assert.equal(one.go, false);
  assert.equal(one.held, false);
  assert.match(one.error, /could not run just now/);
  const two = await c.check(req());
  assert.equal(two.held, true);
  assert.equal(told.length, 1);
});

test('a card whose check cannot run is filed with parts not checked; nothing is held', async () => {
  const { c, told } = checker({ ok: true, text: 'not json' });
  for (let i = 0; i < 3; i++) assert.deepEqual(await c.check(req({ path: 'card' })), { go: true, unchecked: true });
  assert.equal(told.length, 0);
  assert.deepEqual(await c.check(req({ path: 'card', collected: { unreadable: 'too-long' } })), { go: true, unchecked: true });
});

test('a card that skips a part goes back once, then to the owner with the part marked (D1)', async () => {
  // Value: protects=a wrong check can never keep an email from the owner, and a real miss is still fixed first; fails_when=the second miss is refused, reads as a pass, holds for Michael, or the count is not cleared; why_new=a good reply was refused five times and never reached the owner; seam=fake model; no_claim=none beyond protects
  const { c, told, audit } = checker({ ok: true, text: MISS });
  const card = req({ path: 'card', channel: 'whatsapp' });
  const one = await c.check(card);
  assert.equal(one.go, false);
  assert.equal(one.forOwner, undefined);
  assert.match(one.error, /^No suggestion was filed/);
  const two = await c.check(card);
  assert.equal(two.go, false, 'not a pass: a caller that forgets it refuses the reply');
  assert.equal(two.forOwner, true);
  assert.deepEqual(two.parts.map((p) => p.state), ['no', 'answered']);
  assert.match(two.note, /"Not answered" for the owner: "Wording"/);
  assert.match(two.error, /^No suggestion was filed.*"Wording"/);
  assert.equal(told.length, 0, 'nothing is held for Michael');
  assert.equal(audit[1].outcome, 'flagged');
  assert.equal(JSON.stringify(audit).includes('Wording'), false);
  assert.equal((await c.check(card)).forOwner, undefined, 'the next version gets its own send back first (O3)');
  const blind = checker({ ok: true, text: MISS });
  await blind.c.check(req({ path: 'card', canRead: false }));
  assert.doesNotMatch((await blind.c.check(req({ path: 'card', canRead: false }))).note, /Wording/, 'S21');
});

test('a draft keeps its own path: back twice, then Michael; saved when the check cannot run', async () => {
  // Value: protects=a saved draft, which has no card to carry a mark, never skips a part silently; fails_when=the card rule reaches drafts, or an outage blocks one; why_new=drafts shared the card path (E5); seam=fake model; no_claim=none beyond protects
  const { c, told } = checker({ ok: true, text: MISS });
  const held = [];
  for (let i = 0; i < 3; i++) { const o = await c.check(req({ path: 'draft' })); assert.equal(o.go, false); assert.equal(o.forOwner, undefined); held.push(o.held); }
  assert.deepEqual(held, [false, false, true]);
  assert.equal(told.length, 1);
  assert.deepEqual(await checker({ ok: false, error: 'x' }).c.check(req({ path: 'draft' })), { go: true, unchecked: true });
});

test('our own question is dropped before the verdict and counted in the log, and an empty answer is taken early (P1, O2)', async () => {
  // Value: protects=the runner hands the texts to both reads, and the log shows a drifting check; fails_when=either read loses the texts, or the count or a word reaches the wrong place; why_new=new argument and field; seam=fake model; no_claim=real Claude timing
  const OWN = '{"parts":[{"words":"Which model are you using","part":"Model","wants_reply":true,"state":"no"}]}';
  const { c, calls, audit } = checker({ ok: true, text: OWN });
  const thanks = req({ reply: { text: 'Great. Which model are you using?' }, collected: { messages: [{ from: 'd@example.org', text: 'Thanks!' }] } });
  assert.deepEqual(await c.check(thanks), { go: true, parts: [] });
  assert.equal(audit[0].own, 1);
  assert.equal(JSON.stringify(audit).includes('model'), false);
  assert.equal(calls[0].opts.answerReady('{"parts":[]}'), true, 'nothing asked is an answer');
  await c.check(req());
  assert.equal(calls[1].opts.answerReady('{"parts":[]}'), false, 'their message holds a question');
});

test("Michael's answer to the owner: delivered when the check cannot run, and on the third miss", async () => {
  const down = checker({ ok: false, error: 'x' });
  assert.deepEqual(await down.c.check(req({ path: 'owner', channel: 'owner' })), { go: true, unchecked: true });
  assert.equal(down.told.length, 0);
  const miss = checker({ ok: true, text: MISS });
  assert.equal((await miss.c.check(req({ path: 'owner', channel: 'owner' }))).go, false);
  assert.equal((await miss.c.check(req({ path: 'owner', channel: 'owner' }))).go, false);
  assert.equal((await miss.c.check(req({ path: 'owner', channel: 'owner' }))).go, true);
  assert.equal(miss.told.length, 0, 'never held for himself');
});

test('a writer who cannot read the messages hears part numbers only', async () => {
  const { c } = checker({ ok: true, text: MISS });
  const out = await c.check(req({ canRead: false }));
  assert.doesNotMatch(out.error, /Wording/);
  assert.match(out.error, /part 1 of 2/);
});

test(`at most ${CHECKS_AT_ONCE} checks run at once`, async () => {
  let live = 0; let most = 0;
  const slow = () => new Promise((r) => { live++; most = Math.max(most, live); setTimeout(() => { live--; r({ ok: true, text: PASS }); }, 15); });
  const { c } = checker(slow);
  await Promise.all(Array.from({ length: 6 }, (_, i) => c.check(req({ key: `k${i}` }))));
  assert.equal(most, CHECKS_AT_ONCE);
});

test('a reply too long to read whole is never judged on part of it', async () => {
  const { c, calls } = checker({ ok: true, text: PASS });
  const out = await c.check(req({ reply: { text: 'x'.repeat(20_000) } }));
  assert.equal(out.go, false);
  assert.equal(calls.length, 0);
});

test('the check waits for its whole answer, and an unreadable one says how it was laid out (issue 863)', async () => {
  // Value: protects=a sentence Claude writes before the JSON is never read as the answer, and the next report says how an unreadable answer looked; fails_when=the reply check takes the first text block again, or its log loses the reply shape; why_new=issue 863 reported answer-not-json from 0.6.9 six times on one Mac with no way to tell prose from bad JSON; seam=runHiddenModel; no_claim=which shape the reported answers had
  const logs = [];
  const { c, calls } = checker({ ok: true, text: PASS }, { log: (e) => logs.push(e) });
  assert.equal((await c.check(req())).go, true);
  const ready = calls[0].opts.answerReady;
  assert.equal(typeof ready, 'function', 'the early poll asks before it takes a text');
  assert.equal(ready("I'll check each part of the message against the reply."), false, 'a sentence first is not the answer');
  assert.equal(ready(PASS), true);
  assert.equal(ready(`Here is the check:\n${PASS}`), true, 'words before a whole answer still read');
  for (const [text, reply] of [['All parts are answered.', 'no-json'], ['Here it is: {"answer":"yes"}', 'prose-first'], ['{"parts":[]}', 'json']]) {
    const l = [];
    const { c: c2 } = checker({ ok: true, text }, { log: (e) => l.push(e) });
    await c2.check(req({ path: 'card' }));
    assert.equal(l[0].kind, 'reply-check-unread');
    assert.deepEqual(l[0].context, { reply }, text);
  }
  const l = [];
  const { c: c3 } = checker({ ok: false, error: 'hidden session timed out' }, { log: (e) => l.push(e) });
  await c3.check(req({ path: 'card' }));
  assert.equal(l[0].context, undefined, 'no answer, no shape');
  const { cleanContext } = loadTs('src/shared/failureReport.ts');
  assert.deepEqual(cleanContext('hidden-call-failed', { reply: 'prose-first' }), { reply: 'prose-first' }, 'the report carries it');
});
