'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const P = loadTs('src/shared/agentProvider.ts');
const C = loadTs('src/renderer/src/store/config.ts');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('#866: a member on Claude starts Claude whatever engine setup made the office default', () => {
  // Value: protects=Research and any Claude member run in an office whose default is another engine; fails_when=buildSpawnCommand hands a Claude member the office default unchecked; why_new=#866 (Research ended with code 2 on an unknown option); seam=none
  for (const engine of ['claude', 'antigravity', 'codex', 'gemini']) {
    const base = { defaultCommand: 'claude' };
    const config = { ...base, ...C.teamDefaultsFromMichael(base, engine, undefined) };
    assert.equal(C.buildSpawnCommand(config, 'claude-opus-5-5', 'claude'), 'claude --model claude-opus-5-5 --permission-mode bypassPermissions', engine);
  }
  assert.equal(C.buildSpawnCommand({ defaultCommand: 'agy' }, undefined, 'antigravity'), 'agy --dangerously-skip-permissions', 'the office engine itself is unchanged');
});

test('#866: only another engine is swapped for Claude; the owner\'s own Claude command is kept', () => {
  // Value: protects=a custom Claude path, its options and a wrapper survive; fails_when=the rule swaps anything not named exactly claude, or misses a path or .cmd of another engine; why_new=#866; seam=none
  for (const kept of ['claude', 'claude --max-turns 5', '/opt/bin/claude', '"/Applications/Claude Code/bin/claude" --verbose', '/opt/bin/my-claude']) {
    assert.equal(P.claudeCommand(kept), kept);
  }
  for (const swapped of ['agy', 'codex -a never', '/opt/homebrew/bin/gemini --model pro', '"C:\\Users\\Pat Smith\\npm\\codex.cmd"', '', undefined]) {
    assert.equal(P.claudeCommand(swapped), 'claude', String(swapped));
  }
  // A start carries the bare program, which may hold a space unquoted.
  assert.equal(P.claudeProgram('C:\\Users\\Pat Smith\\npm\\codex.cmd'), 'claude');
  assert.equal(P.claudeProgram('C:\\Users\\Pat Smith\\bin\\claude.exe'), 'C:\\Users\\Pat Smith\\bin\\claude.exe');
});

test('#866: a wrong command already saved is corrected at start, and background checks run only Claude', () => {
  // Value: protects=a member saved with another engine's program heals on restart, and a missing Claude is asked for instead of started; fails_when=main starts the saved program as is, corrects it after the missing Claude check, or the hidden runner takes the office default unchecked; why_new=#866; seam=source (main/index.ts cannot be loaded without electron)
  const main = read('src/main/index.ts');
  const fix = main.search(/if \(claudeProvider\) \{\s*const program = claudeProgram\(opts\.command\);\s*if \(program !== opts\.command\) \{\s*console\.warn\([^\n]*\);\s*opts\.command = program;\s*opts\.args = \[\];/);
  assert.ok(fix > 0, 'the start corrects the program and drops the other engine\'s options');
  assert.ok(fix < main.indexOf('const claudeMissing = bin && claudeProvider'), 'before the missing Claude check');
  assert.match(read('src/main/hiddenClaude.ts'), /const binary = tokenizeCommand\(claudeCommand\(opts\.command\)\)\[0\];/);
});

test('#866: an exit report names the program that ran, as a fixed word', () => {
  // Value: protects=the next report like #866 says which program ended, and never its path; fails_when=the word lists drift, the field is dropped, or a path or name leaks; why_new=#866 could not say which program ran; seam=source for the wiring
  const F = loadTs('src/shared/failureReport.ts');
  assert.deepEqual([...F.EXIT_PROGRAM], [...P.ENGINE_PROGRAMS]);
  assert.equal(P.engineProgram('/Users/pat/.local/bin/agy'), 'agy');
  assert.equal(P.engineProgram('C:\\Users\\Pat Smith\\npm\\claude.cmd'), 'claude');
  assert.equal(P.engineProgram('/Users/pat/secret-tool'), 'other');
  assert.equal(P.engineProgram(undefined), 'other');
  assert.deepEqual(F.cleanContext('agent-exit', { program: 'agy' }), { program: 'agy' });
  assert.deepEqual(F.cleanContext('agent-exit', { program: '/opt/bin/agy' }), {});
  assert.match(read('src/main/index.ts'), /\.\.\.\(info\?\.command \? \{ program: engineProgram\(info\.command\) as string \} : \{\}\)/);
});
