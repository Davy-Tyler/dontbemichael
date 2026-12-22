'use strict';
// How much memory the office uses, carried by failure reports and the Report a
// problem link (shared/officeMemory.ts, owner 2026-12-16).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');
const { parsePsTable, parseWinTable, summarize, memoryContext, memoryLine } = loadTs('src/shared/officeMemory.ts');
const { cleanContext, validateReport } = loadTs('src/shared/failureReport.ts');
const { reportProblemUrl } = loadTs('src/shared/reportProblem.ts');
const { createMemorySampler } = loadTs('src/main/memorySampler.ts');
const { createFailureReporter } = loadTs('src/main/failureReport.ts');
const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

// An office like the one measured on 2026-12-16: the app's main process (100)
// with its window and GPU helpers, two member sessions, one of them with a
// tool server, one helper the app started, and processes that are not ours.
const PS = [
  '    1     0   9000',
  '  100     1 140000',
  '  101   100 300000',
  '  102   100 100000',
  '  200   100  98000',
  '  201   100 112000',
  '  300   201  20000',
  '  400   100  10000',
  '  500     1 999999',
  'not a row',
  ''
].join('\n');
const APP = [{ pid: 100, kb: 140000 }, { pid: 101, kb: 300000 }, { pid: 102, kb: 100000 }];

test('the process table reads as numbers only', () => {
  assert.deepEqual(parsePsTable(PS).slice(0, 2), [{ pid: 1, ppid: 0, kb: 9000 }, { pid: 100, ppid: 1, kb: 140000 }]);
  assert.equal(parsePsTable(PS).length, 9);
  // Windows gives bytes; a row with a name in it is never read.
  assert.deepEqual(parseWinTable('100 1 2097152\r\n200 100 1048576\r\nclaude.exe 7 8\r\n'), [{ pid: 100, ppid: 1, kb: 2048 }, { pid: 200, ppid: 100, kb: 1024 }]);
});

test('the office splits into the app, member sessions and helpers', () => {
  const s = summarize({ table: parsePsTable(PS), mainPid: 100, appPids: APP.map((a) => a.pid), appKb: 540000, memberPids: [200, 201, 999] });
  // 540000 KB app; 98000 + 112000 KB members (999 is gone); 20000 + 10000 KB helpers; 500 is not ours.
  assert.deepEqual(s, { appMb: 527, members: 2, membersMb: 205, memberMaxMb: 109, helpersMb: 29, totalMb: 761 });
  // No members yet: zeros, never a negative or NaN.
  const none = summarize({ table: parsePsTable(PS), mainPid: 100, appPids: [100], appKb: 0, memberPids: [] });
  assert.equal(none.members, 0);
  assert.equal(none.memberMaxMb, 0);
  // A loop in the table (a pid that is its own parent) ends.
  assert.equal(summarize({ table: [{ pid: 100, ppid: 100, kb: 5 }], mainPid: 100, appPids: [], appKb: 0, memberPids: [] }).helpersMb, 0);
});

test('a failure report carries the memory numbers and still passes the schema', () => {
  const s = { appMb: 614, members: 12, membersMb: 1155, memberMaxMb: 112, helpersMb: 126, totalMb: 1895 };
  const ctx = memoryContext(s, 2100, 16 * 1024 ** 3);
  assert.deepEqual(ctx, { memApp: '614', members: '12', memMembers: '1155', memMemberMax: '112', memHelpers: '126', memPeak: '2100', ram: '16' });
  // Every key is allowed for every kind, and a bad value is dropped, never the report.
  for (const kind of ['agent-exit', 'main-uncaught', 'hidden-call-failed', 'screen-crash']) assert.deepEqual(cleanContext(kind, ctx), ctx);
  assert.deepEqual(cleanContext('agent-exit', { memApp: '-1', ram: 'lots', members: '12' }), { members: '12' });
  // The peak is never below the latest total.
  assert.equal(memoryContext(s, 0, 0).memPeak, '1895');

  const reporter = createFailureReporter({
    enabled: true, ledgerPath: '/ud/failures.jsonl', appVersion: '0.6.3', platform: 'darwin', osVersion: '15.1.0', arch: 'arm64',
    now: () => 1_700_000_000_000, sha256: (x) => crypto.createHash('sha256').update(x).digest('hex'),
    engineFor: () => 'claude', officeBreakActive: () => false, doNotTrack: () => false, signalName: () => undefined,
    readFile: () => null, writeFile: () => {}, warn: () => {}, memory: () => ctx
  });
  reporter.reportFailure('main-uncaught', new Error('boom'));
  const [row] = reporter.pending();
  assert.deepEqual(row.context, ctx);
  const { ts, lastTs, state, ...facts } = row;
  assert.equal(validateReport(facts), null);

  // Before the first sample, and if the sampler throws, the report still goes.
  const quiet = createFailureReporter({
    enabled: true, ledgerPath: '/ud/failures.jsonl', appVersion: '0.6.3', platform: 'darwin', osVersion: '15.1.0', arch: 'arm64',
    now: () => 1_700_000_000_000, sha256: (x) => crypto.createHash('sha256').update(x).digest('hex'),
    engineFor: () => 'claude', officeBreakActive: () => false, doNotTrack: () => false, signalName: () => undefined,
    readFile: () => null, writeFile: () => {}, warn: () => {}, memory: () => { throw new ReferenceError('not yet'); }
  });
  quiet.reportFailure('main-uncaught', new Error('boom'));
  assert.equal(quiet.pending().length, 1);
});

test('Report a problem adds one plain memory line, and nothing else', () => {
  const s = { appMb: 614, members: 12, membersMb: 1155, memberMaxMb: 112, helpersMb: 126, totalMb: 1895 };
  const line = memoryLine(s, 2100, 16 * 1024 ** 3);
  assert.equal(line, 'Office memory: 1.9 GB in all (app 614 MB, 12 team member sessions 1.1 GB, largest 112 MB, helpers 126 MB); highest since opening 2.1 GB; this computer has 16 GB.');
  assert.doesNotMatch(line, /[–—]| - /, 'no dashes in owner readable text');
  const base = { appVersion: '0.6.3', platform: 'darwin', arch: 'arm64' };
  const logs = new URL(reportProblemUrl({ ...base, fingerprints: ['0123456789ab'], memory: line })).searchParams.get('logs');
  assert.equal(logs, `Recent automatic reports: 0123456789ab\n${line}`);
  assert.equal(new URL(reportProblemUrl({ ...base, memory: line })).searchParams.get('logs'), line);
  // Anything that is not the memory line is never sent.
  for (const bad of ['Office memory: /Users/jane', 'Office memory: <script>', 'hello', null]) {
    assert.equal(new URL(reportProblemUrl({ ...base, memory: bad })).searchParams.get('logs'), null);
  }
});

test('the sampler keeps the latest sample and its peak, and survives a failed read', async () => {
  let table = PS;
  let members = [200, 201];
  const warnings = [];
  const runs = [];
  const sampler = createMemorySampler({
    platform: 'darwin', mainPid: 100, ramBytes: () => 8 * 1024 ** 3,
    appMetrics: () => APP, memberPids: () => members,
    run: async (file, args) => { runs.push([file, ...args].join(' ')); if (table === null) throw new Error('ps failed'); return table; },
    warn: (w) => warnings.push(w)
  });
  assert.deepEqual(sampler.context(), {}, 'nothing before the first sample');
  assert.equal(sampler.line(), null);
  await sampler.sample();
  assert.equal(runs[0], 'ps -A -o pid=,ppid=,rss=', 'only numbers are asked for, never names or commands');
  assert.equal(sampler.context().members, '2');
  assert.equal(sampler.context().ram, '8');
  const peak = sampler.context().memPeak;
  // One member closed (gone from the table with its tool server): the latest drops, the peak stays.
  members = [200];
  table = PS.split('\n').filter((l) => !/^\s*(201|300)\s/.test(l)).join('\n');
  await sampler.sample();
  assert.equal(sampler.context().members, '1');
  assert.equal(sampler.context().memPeak, peak);
  // A read that fails keeps the last sample.
  table = null;
  await sampler.sample();
  assert.equal(sampler.context().members, '1');
  assert.deepEqual(warnings, ['sample']);

  const win = [];
  const onWindows = createMemorySampler({
    platform: 'win32', mainPid: 100, ramBytes: () => 0, appMetrics: () => [], memberPids: () => [],
    run: async (file, args) => { win.push([file, ...args]); return ''; }, warn: () => {}
  });
  await onWindows.sample();
  assert.equal(win[0][0], 'powershell.exe');
  assert.match(win[0].at(-1), /ProcessId,ParentProcessId,WorkingSetSize/);
});

test('the app samples memory and hands it to both reports', () => {
  const index = read('src/main/index.ts');
  assert.match(index, /const memorySampler = createMemorySampler\(\{[\s\S]{0,900}?memberPids: \(\) => ptyManager\.list\(\)\.map\(\(p\) => p\.pid\)/);
  assert.match(index, /memorySampler\.start\(\);/);
  assert.match(index, /memory: \(\) => memorySampler\.context\(\),/);
  assert.match(index, /fingerprints: failures\.recentFingerprints\(\),\n\s+memory: memorySampler\.line\(\)/);
  // The privacy page lists every new field.
  const telemetry = read('TELEMETRY.md');
  for (const k of ['memApp', 'members', 'memMembers', 'memMemberMax', 'memHelpers', 'memPeak', 'ram']) assert.match(telemetry, new RegExp(`context\\.${k}\\b`));
});
