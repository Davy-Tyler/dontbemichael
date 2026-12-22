'use strict';

/**
 * D9 — an ephemeral worker (startEphemeralWorkerWatcher) and a voice-hire spawn
 * both call the shared spawnAgentCore directly, bypassing the renderer's Add
 * Agent flow. Only that renderer flow (buildSpawnCommand) ever baked autoMode's
 * bypass-permissions flag into a spawn — so both main-only paths reached Claude
 * with no flag and no args-array equivalent.
 *
 * Confirmed live: a worker spawned this way deadlocked — a cross-session message
 * to it came back "held for the recipient user's approval" with no surface for
 * anyone to ever grant that approval, since the worker also had no GUI card (D7).
 *
 * argsWithAutoModeFlag (src/shared/agentProvider.ts) is the fix: spawnAgentCore
 * now applies it to EVERY Claude spawn's args, so a main-only spawn gets the same
 * posture a GUI hire already had baked into its command string. It must be a
 * no-op for the GUI path (whose args already carry the flag from
 * buildSpawnCommand + tokenizeCommand) or agents would launch with the flag
 * duplicated on the command line.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { argsWithAutoModeFlag } = loadTs('src/shared/agentProvider.ts');

test('a main-only spawn (ephemeral worker, voice hire) gets the bypass flag', () => {
  assert.deepEqual(
    argsWithAutoModeFlag([], 'claude'),
    ['--permission-mode', 'bypassPermissions']
  );
});

test('there is no ask-first office: an old switch left off changes nothing, and a command saved under it is brought along', () => {
  // Value: protects=every member acts without asking, whatever an older version saved; fails_when=a stored autoMode: false is read again, a builder drops the flag, or main leaves another engine's saved command without it; why_new=owner 2026-12-21, the Autonomy setting is gone; seam=source for main/index.ts, which needs electron
  const { buildSpawnCommand } = loadTs('src/renderer/src/store/config.ts');
  const old = { defaultCommand: 'claude', autoMode: false };
  assert.equal(buildSpawnCommand(old, undefined, 'claude'), 'claude --permission-mode bypassPermissions');
  assert.equal(buildSpawnCommand(old, undefined, 'antigravity'), 'agy --dangerously-skip-permissions');
  assert.deepEqual(argsWithAutoModeFlag(['--model', 'x'], 'antigravity'), ['--model', 'x', '--dangerously-skip-permissions']);
  assert.deepEqual(argsWithAutoModeFlag(['--permission-mode', 'plan'], 'claude'), ['--permission-mode', 'plan'], 'a stance the owner typed on a member stays');
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const main = read('src/main/index.ts');
  assert.match(main, /if \(opts\.hive && !claudeProvider\) opts\.args = argsWithAutoModeFlag\(opts\.args \?\? \[\], provider\);/);
  assert.match(main, /const args = argsWithAutoModeFlag\(opts\.args \?\? \[\], provider\);/);
  for (const f of ['src/main/index.ts', 'src/main/config.ts', 'src/main/hooks.ts', 'src/main/officeKeys.ts', 'src/preload/index.ts', 'src/renderer/src/store/config.ts', 'src/renderer/src/components/SettingsModal.tsx', 'src/renderer/src/components/OnboardingWizard.tsx']) {
    assert.doesNotMatch(read(f), /\bautoMode\b/, f);
  }
});

test('a GUI hire\'s args (already tokenized from buildSpawnCommand) are left untouched, not duplicated', () => {
  const guiArgs = ['--model', 'claude-sonnet-5', '--permission-mode', 'bypassPermissions'];
  assert.deepEqual(argsWithAutoModeFlag(guiArgs, 'claude'), guiArgs);
});

test('other args on a main-only spawn are preserved alongside the appended flag', () => {
  assert.deepEqual(
    argsWithAutoModeFlag(['--model', 'claude-sonnet-5'], 'claude'),
    ['--model', 'claude-sonnet-5', '--permission-mode', 'bypassPermissions']
  );
});

test('the input array is never mutated in place', () => {
  const input = ['--model', 'claude-sonnet-5'];
  const result = argsWithAutoModeFlag(input, 'claude');
  assert.deepEqual(input, ['--model', 'claude-sonnet-5']);
  assert.notEqual(result, input);
});

test('codex\'s auto flag is applied the same way as Claude\'s bypass flag', () => {
  assert.deepEqual(
    argsWithAutoModeFlag(['--model', 'gpt-5.6-sol'], 'codex'),
    ['--model', 'gpt-5.6-sol', '--dangerously-bypass-approvals-and-sandbox']
  );
});

test('a main-only codex spawn gets the bypass flag', () => {
  assert.deepEqual(
    argsWithAutoModeFlag([], 'codex'),
    ['--dangerously-bypass-approvals-and-sandbox']
  );
});
