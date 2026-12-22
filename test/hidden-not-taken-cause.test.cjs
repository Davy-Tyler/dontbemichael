'use strict';

/**
 * A background check whose prompt was never taken says what Claude's screen
 * showed (issue 826): on Windows with Claude Code 2.1.348 a hire check, a job
 * put into plain words and a job change all stopped there, and the report
 * could not tell a waiting screen from a session that never drew anything.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const HC = loadTs('src/main/hiddenClaude.ts');
const R = loadTs('src/shared/failureReport.ts');

const NOT_TAKEN = 'hidden session never took the prompt (signed out, or a screen is waiting)';

test('a prompt never taken names a blank screen apart from a waiting one (issue 826)', () => {
  // Value: protects=a session that drew nothing reads as blank, a known screen keeps its word, an unknown one stays other; fails_when=a blank screen reads as other or a sign in screen loses its word; why_new=issue 826; seam=none; no_claim=what Claude 2.1.348 on Windows actually draws
  assert.equal(HC.notTakenCause(''), 'blank');
  assert.equal(HC.notTakenCause('\x1b[2J\x1b[H\r\n   \r\n'), 'blank');
  assert.equal(HC.notTakenCause(' Select login method:\r\n 1. Claude account with subscription'), 'signed-out');
  assert.equal(HC.notTakenCause(' Do you trust the files in this folder?\r\n ❯ 1. Yes, I trust this folder'), 'trust-folder');
  assert.equal(HC.notTakenCause(' Choose the text style that looks best with your terminal'), 'other');
});

test('the check records the screen word when it gives up waiting for the prompt (issue 826)', () => {
  // Value: protects=the twenty second give up carries the screen cause into the result; fails_when=the give up finishes with no exitCause again; why_new=issue 826; seam=source text; no_claim=the PTY timing itself
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/main/hiddenClaude.ts'), 'utf8');
  const at = src.indexOf("wait.verdict === 'give-up'");
  assert.ok(at > 0);
  const block = src.slice(at, at + 600);
  assert.match(block, /notTakenCause\(tail\)/);
  assert.match(block, /exitCause: cause/);
});

test('a prompt never taken logs its screen word, and every other error is logged as before (issue 826)', () => {
  // Value: protects=callers log the stall with its screen word through hiddenFailReason; fails_when=the word is dropped or another error's text changes; why_new=issue 826; seam=none
  assert.equal(R.hiddenFailReason({ ok: false, error: NOT_TAKEN, exitCause: 'blank' }), `${NOT_TAKEN}: blank`);
  assert.equal(R.hiddenFailReason({ ok: false, error: NOT_TAKEN, exitCause: 'signed-out' }), `${NOT_TAKEN}: signed-out`);
  assert.equal(R.hiddenFailReason({ ok: false, error: NOT_TAKEN, exitCause: 'other' }), NOT_TAKEN);
  assert.equal(R.hiddenFailReason({ ok: false, error: NOT_TAKEN }), NOT_TAKEN);
  assert.equal(R.hiddenFailReason({ ok: false, error: 'hidden session timed out', exitCause: 'blank' }), 'hidden session timed out: blank');
  assert.equal(R.hiddenFailReason({ ok: false, error: 'no assistant response', exitCause: 'blank' }), 'no assistant response');
});

test('a Windows report says which screen stopped the prompt; a usage limit stays the owner\'s (issue 826)', () => {
  // Value: protects=the next Windows report names the screen, a sign in screen is still reported since the check borrows the sign in, a limit is never a report, and elsewhere a stall stays unreported; fails_when=the word is lost, a limit is reported, or a Mac stall starts reporting; why_new=issue 826; seam=none
  const ev = (kind, reason, os = 'win32') => R.classifyLogEvent({ kind, reason }, undefined, os);
  assert.deepEqual(ev('work-style-fallback', `${NOT_TAKEN}: blank`), { kind: 'hidden-call-failed', detail: 'work-style-fallback:prompt-not-taken-blank' });
  assert.deepEqual(ev('hire-check-fallback', `${NOT_TAKEN}: signed-out`), { kind: 'hidden-call-failed', detail: 'hire-check-fallback:prompt-not-taken-signed-out' });
  assert.deepEqual(ev('work-style-revise-failed', `${NOT_TAKEN}: trust-folder`), { kind: 'hidden-call-failed', detail: 'work-style-revise-failed:prompt-not-taken-trust-folder' });
  assert.deepEqual(ev('hire-check-fallback', NOT_TAKEN), { kind: 'hidden-call-failed', detail: 'hire-check-fallback:prompt-not-taken' });
  assert.deepEqual(ev('hire-check-fallback', `${NOT_TAKEN}: some-new-word`), { kind: 'hidden-call-failed', detail: 'hire-check-fallback:prompt-not-taken' });
  assert.equal(ev('hire-check-fallback', `${NOT_TAKEN}: rate-limited`), null);
  assert.equal(ev('hire-check-fallback', `${NOT_TAKEN}: blank`, 'darwin'), null);
  const report = (detail) => ({
    kind: 'hidden-call-failed', detail, errorName: 'Error', frames: [], fingerprint: '0123456789ab', appVersion: '0.6.3',
    os: 'win32', osVersion: '10.0.26300', arch: 'x64', engine: 'claude', engineVersion: '2.1.348', count: 1
  });
  for (const w of ['blank', 'signed-out', 'trust-folder', 'bypass-warning', 'overloaded', 'retrying', 'unknown-option', 'not-found', 'command-not-found', 'file-not-found', 'engine-crash', 'stopped']) {
    assert.equal(R.validateReport(report(`work-style-fallback:prompt-not-taken-${w}`)), null, w);
  }
  assert.equal(R.validateReport(report('work-style-fallback:prompt-not-taken-whatever')), 'detail');
});

test('a job change that never started logs the screen word too (issue 826)', () => {
  // Value: protects=the job change path, which logs through reviseLogReason, carries the word like the other checks; fails_when=reviseLogReason drops the exitCause for a not started run; why_new=issue 826 (#828 was a job change); seam=none
  const W = loadTs('src/main/workStyleConvert.ts');
  assert.deepEqual(W.reviseLogReason({ ok: false, error: NOT_TAKEN, exitCause: 'blank' }), { reason: `${NOT_TAKEN}: blank` });
  assert.equal(W.reviseFailure({ ok: false, error: NOT_TAKEN, exitCause: 'blank' }), 'not-started');
});
