'use strict';
// Issue 838: a console the app can no longer write (its launcher or terminal
// went away) must never turn console.log into an uncaught exception.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const POSIX = process.platform !== 'win32';

// A child that writes to the stdout its parent closed, every 10 ms, and says on
// fd 3 whether an uncaught exception came. `guarded` installs the app's guard.
function runChild(guarded) {
  const script = `
    const fs = require('node:fs');
    process.on('uncaughtException', (e) => { fs.writeSync(3, 'UNCAUGHT ' + e.code + '\\n'); process.exit(3); });
    if (${guarded}) {
      const { quietConsoleStreams } = require(${JSON.stringify(path.join(ROOT, 'test', 'load-ts.cjs'))})('src/main/consoleStreams.ts');
      quietConsoleStreams([process.stdout, process.stderr]);
    }
    let i = 0;
    const t = setInterval(() => { console.log('line ' + i); console.error('err ' + i); if (++i > 20) { clearInterval(t); fs.writeSync(3, 'DONE\\n'); } }, 10);
  `;
  return new Promise((resolve) => {
    const c = spawn(process.execPath, ['-e', script], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe', 'pipe'] });
    c.stdout.destroy();
    c.stderr.destroy();
    let out = '';
    c.stdio[3].on('data', (d) => { out += d; });
    c.on('close', (code) => resolve({ code, out: out.trim() }));
  });
}

test('a closed console: writes are dropped, never an uncaught exception', { skip: !POSIX }, async () => {
  // Value: protects=a Linux office whose launcher went away; fails_when=the guard is missing or does not cover stdout and stderr; why_new=#838 (main-uncaught EPIPE 42 times in the first minute); seam=a real child process with a closed pipe; no_claim=Windows, where a closed console reports differently
  const bare = await runChild(false);
  assert.equal(bare.out, 'UNCAUGHT EPIPE', 'without the guard the failure reproduces');
  const guarded = await runChild(true);
  assert.deepEqual(guarded, { code: 0, out: 'DONE' });
});

test('main installs the guard before its uncaught exception handler', () => {
  // Value: protects=the guard runs in the app, not only in tests; fails_when=index.ts drops the call or moves it after the handler; why_new=#838; seam=source pin
  const main = fs.readFileSync(path.join(ROOT, 'src/main/index.ts'), 'utf8');
  const guard = main.indexOf('quietConsoleStreams([process.stdout, process.stderr]);');
  assert.ok(guard > 0, 'installed');
  assert.ok(guard < main.indexOf("process.on('uncaughtException'"), 'before the handler');
});
