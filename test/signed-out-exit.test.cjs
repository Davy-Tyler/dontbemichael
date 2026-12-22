'use strict';

/**
 * A member whose Claude quit saying it is signed out (issue 869).
 *
 * A Windows office reported ten of these. The app recorded the reason and did
 * nothing with it: when Claude's own sign in check did not agree, no card came
 * up and the member never started again after a sign in.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const { claudeSaidSignedOut, exitCause, exitScreen, EXIT_SCREENS } = loadTs('src/shared/agentExit.ts');
const { saidSignedOut } = loadTs('src/shared/engineSetup.ts');
const { readEngineSetupStatus } = loadTs('src/main/engineSetup.ts');

// What Claude Code 2.1.353 printed, signed out, on 2026-12-21.
const LINE = 'Not logged in · Please run /login\r\n';
const SCREEN = '─'.repeat(40) + '\x1b[39m\r\r\n\x1b[3G\x1b[38;5;211m⏵⏵\x1b[6Gbypass\x1b[13Gpermissions\x1b[25Gon\x1b[93GNot\x1b[97Glogged\x1b[104Gin\x1b[107G·\x1b[109Grun\x1b[113G/login\x1b[39m\r\r\n';

test('Claude saying it is signed out is heard as one line or drawn on its full screen', () => {
  for (const [tail, screen] of [[LINE, 'line'], [SCREEN, 'full']]) {
    assert.equal(exitCause(tail), 'signed-out');
    assert.equal(claudeSaidSignedOut(tail), true);
    assert.equal(exitScreen(tail), screen);
  }
  assert.equal(claudeSaidSignedOut('Invalid API key · Fix external API key\r\n'), true, 'a key that stopped working');
  assert.equal(claudeSaidSignedOut('API Error: 401 Invalid API key · Please run /login\r\n'), true);
});

test('another program that is not logged in never asks the owner to sign in to Claude', () => {
  assert.equal(claudeSaidSignedOut('You are not logged in to any GitHub hosts. To log in, run: gh auth login\r\n'), false);
  assert.equal(claudeSaidSignedOut('Error from the shipping service: invalid api key\r\n'), false);
  assert.equal(claudeSaidSignedOut(LINE + 'Resume this session with:\r\nclaude --resume 1234\r\n'), false, 'a clean stop is no sign in problem');
  assert.equal(claudeSaidSignedOut(''), false);
  assert.equal(claudeSaidSignedOut(undefined), false);
});

test('the owner is asked to sign in again exactly when Claude quit signed out and its check does not say so', async () => {
  const status = (said, over = {}) => readEngineSetupStatus({
    isClaude: true, claudePath: '/x/claude', claudeAuth: 'account', hasKey: () => true,
    authStatus: async () => ({ signedIn: true }), said, ...over
  });
  const pick = ({ needed, signInAgain, forTeam }) => ({ needed, signInAgain, forTeam });
  assert.deepEqual(pick(await status('michael')), { needed: true, signInAgain: true, forTeam: undefined });
  assert.deepEqual(pick(await status('team')), { needed: true, signInAgain: true, forTeam: true }, 'Michael still works: the card speaks for the team');
  assert.deepEqual(pick(await status('team', { authStatus: async () => null })), { needed: true, signInAgain: true, forTeam: true }, 'a check that cannot be read');
  assert.deepEqual(pick(await status('michael', { claudeAuth: 'apiKey' })), { needed: true, signInAgain: true, forTeam: undefined }, 'a stored key Claude refused');
  assert.deepEqual(pick(await status('team', { authStatus: async () => ({ signedIn: false }) })), { needed: true, signInAgain: undefined, forTeam: undefined }, 'the check agrees: the usual card');
  assert.deepEqual(pick(await status(null)), { needed: false, signInAgain: undefined, forTeam: undefined });
});

test('the card speaks for Michael when he is among those that stopped', () => {
  assert.equal(saidSignedOut([]), null);
  assert.equal(saidSignedOut([{ god: true }, { god: false }]), null, 'only could not start: the check decides');
  assert.equal(saidSignedOut([{ god: true }, { god: false, said: true }]), 'team');
  assert.equal(saidSignedOut([{ god: false, said: true }, { god: true, said: true }]), 'michael');
});

test('a stopped member alone never hides the rest of Needs you, Michael stopped does', () => {
  const { officeBlockers, setupCardShown } = loadTs('src/renderer/src/shell/useNeedsYou.ts');
  const again = { applies: true, installed: true, signedIn: true, needed: true, signInAgain: true };
  assert.equal(setupCardShown({ engineSetup: { ...again, forTeam: true }, stop: null }), true);
  assert.equal(officeBlockers({ engineSetup: { ...again, forTeam: true }, stop: null }), 0);
  assert.equal(officeBlockers({ engineSetup: again, stop: null }), 1);
  assert.equal(officeBlockers({ engineSetup: { applies: true, installed: false, signedIn: false, needed: true, forTeam: true }, stop: null }), 1, 'Claude missing still holds the office');
});

test('main remembers the member, asks at once, and only a finished sign in or a new key settles it', () => {
  // seam=none (main/index.ts needs Electron): source pins, as in get-michael-ready.
  const main = read('src/main/index.ts');
  assert.match(main, /if \(abnormal && onClaudePlan\(dyingAgent\) && claudeSaidSignedOut\(info\?\.tail\)\) \{\s*claudeAuth\.invalidate\(\);\s*claudeBlocked\.set\(id, \{ god: isMichael, said: true \}\);\s*noticeEngineSetup\(id\);/);
  assert.match(main, /if \(id === ENGINE_SIGNIN_PTY && exitCode === 0\) settleSaidSignedOut\(\);\s*try \{ liveWebContents\(\)\?\.send\('engineSetup:changed'/, 'settled before the window reads again, and not by a sign in left half done');
  assert.match(main, /writeConfig\(\{ claudeAuth: 'apiKey' \}\);\s*settleSaidSignedOut\(\);/);
  assert.match(main, /said: saidSignedOut\(claudeBlocked\.values\(\)\)\s*\}\);\s*if \(status\.applies && status\.signedIn === false\) settleSaidSignedOut\(\);/, 'once the check agrees it decides alone, so a sign in outside the app counts');
  const card = read('src/renderer/src/components/EngineSetupCard.tsx');
  assert.match(card, /<GetMichaelReady fix=\{fix\} manage=\{!!fix\} onReadyChange=\{setReady\} \/>/, 'the step offers a fresh sign in even when Claude reads as signed in');
});

test('a signed out exit reports what the app knew and how Claude ended, in fixed words', () => {
  const F = loadTs('src/shared/failureReport.ts');
  assert.deepEqual([...F.EXIT_SCREEN], [...EXIT_SCREENS]);
  const facts = { signin: 'in', auth: 'account', screen: 'line' };
  assert.deepEqual(F.cleanContext('agent-exit', facts), facts);
  assert.deepEqual(F.cleanContext('agent-exit', { signin: 'owner@example.com', auth: 'sk-ant-x', screen: LINE }), {}, 'never an address, a key or terminal text');
  assert.match(read('src/main/index.ts'), /cause === 'signed-out' \? \{ \.\.\.signInFacts\(\), screen: exitScreen\(info\?\.tail\) as string \} : \{\}/);
});
