'use strict';

/**
 * Eval: does the update rewrite leave the role line to the app when an update
 * brings its own role line sentence (docs/designs/testimonial-card-clarity.md
 * R2, eng V5)? Kelly's saas job and the testimonial update, through `claude -p`
 * with no tools and outside this shell's Claude Code session. Off by default,
 * since it makes several model calls; run it with:
 *
 *   TESTIMONIAL_UPDATE_EVAL=1 node --test test/testimonial-update-eval.test.cjs
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const loadTs = require('./load-ts.cjs');

const ptyPath = require.resolve('node-pty');
require.cache[ptyPath] = { id: ptyPath, filename: ptyPath, loaded: true, exports: { spawn() { throw new Error('no real pty in tests'); } } };
const HM = loadTs('src/main/hiddenModel.ts');
const W = loadTs('src/main/workStyleConvert.ts');
const T = loadTs('src/shared/workStyleText.ts');
const { WORK_STYLE_UPDATES } = loadTs('src/shared/workStyleUpdates.ts');

const skip = process.env.TESTIMONIAL_UPDATE_EVAL === '1' ? false : 'set TESTIMONIAL_UPDATE_EVAL=1 to run against the models';
const run = HM.runHiddenModel;
test.after(() => { HM.runHiddenModel = run; });

let lastText = '';
HM.runHiddenModel = async (prompt, opts) => {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('CLAUDE')) delete env[k];
  const r = spawnSync('claude', ['-p', '--model', opts.model, '--tools', '', '--strict-mcp-config'], { input: prompt, env, encoding: 'utf8', timeout: 400_000 });
  if (r.status !== 0) console.error('claude -p failed:', r.status, r.signal, r.error?.code, r.stderr.slice(0, 300));
  lastText = r.stdout;
  return r.status === 0 ? { ok: true, text: r.stdout } : { ok: false, error: r.stderr.slice(0, 300) || 'failed' };
};

const pack = require('../resources/packs/saas-consulting.json');
const kelly = pack.agents.find((a) => a.id === 'kelly');
const update = WORK_STYLE_UPDATES.find((u) => u.key === 'kelly-testimonial-asks-2026-12');
const sub = (t) => t.replace(/\{Business\}/g, 'Northwind Services').replace(/\{City\}/g, 'Portland');
const ctx = { name: 'Kelly', title: 'Customer Support', business: { name: 'Northwind Services', city: 'Portland' }, manager: 'Michael' };
// The job before the testimonial duty, as an office hired before it has it.
const before = sub(kelly.workStyle).split('\n').filter((l) => !/testimonial/i.test(l)).join('\n');
const handles = 'Answers customers who write to the support inbox and logs their issues. Send here for customer questions and complaints.';
const deps = { engine: 'claude', command: 'claude', cwd: os.tmpdir() };
const RUNS = 5;

test(`the role line is left to the app in ${RUNS} runs, and only the duty is added`, { skip, timeout: 2_400_000 }, async () => {
  for (let i = 0; i < RUNS; i++) {
    const ok = await W.reviseWorkStyle(W.readReviseRequest({ to: 'revise', ctx, current: { instructions: before, handles }, changes: [update.duty], update: true, updateRoleLine: [update.routing] }), deps);
    assert.equal(ok.kind, 'ok', `${JSON.stringify(ok).slice(0, 400)} raw: ${lastText.slice(0, 1500)}`);
    console.log(`run ${i + 1}:`, JSON.stringify({ handles: ok.handles, summary: ok.summary, changes: T.lineChanges(before, ok.instructions) }).slice(0, 3000));
    assert.equal(ok.handles, null, `run ${i + 1}: handles ${ok.handles}`);
    assert.ok(ok.summary.length > 0, `run ${i + 1}: a summary`);
    const c = T.lineChanges(before, ok.instructions);
    assert.equal(c.removed.length, 0, `run ${i + 1}: nothing removed ${JSON.stringify(c.removed)}`);
    // A line may gain words or be split to fit the duty in, but nothing the
    // job said may be lost: each changed line's words still appear, in order.
    const words = (t) => t.toLowerCase().match(/[a-z0-9']+/g) ?? [];
    const after = words(ok.instructions);
    const kept = (w) => { let k = 0; for (const x of after) if (x === w[k]) k++; return k === w.length; };
    for (const x of c.changed) assert.ok(kept(words(x.before)), `run ${i + 1}: kept every word of "${x.before}"`);
  }
});
