'use strict';

// Speak instead of typing in Michael's chat boxes (issue 855, owner 2026-12-21).
// Value: protects=the mic button opens the system's own Dictation on a Mac and
// the Win+H hint on Windows, never the app's own microphone; fails_when=the
// button disappears from a chat box, main starts dictation off the Mac or for
// another page, or the app's media gate opens; why_new=issue 855; seam=source
// reads (the live Dictation prompt was checked by hand on macOS, 2026-12-21).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('main opens the Mac system Dictation for the app page only, and the app never takes the microphone', () => {
  const main = read('src/main/index.ts');
  const handler = main.match(/ipcMain\.handle\('dictation:start', \(evt\) => \{([\s\S]*?)\n\}\);/);
  assert.ok(handler, 'the dictation handler exists');
  assert.match(handler[1], /process\.platform !== 'darwin' \|\| !fromAppPage\(evt\)\) return false;/);
  assert.match(handler[1], /Menu\.sendActionToFirstResponder\('startDictation:'\)/);
  assert.match(main, /callback\(permission !== 'media'\)/, 'the media gate stays closed');
  assert.match(main, /setPermissionCheckHandler\(\(_wc, permission\) => permission !== 'media'\)/);
  assert.match(read('src/preload/index.ts'), /startDictation: \(\): Promise<boolean> => ipcRenderer\.invoke\('dictation:start'\)/);
});

test('the button: Dictation on a Mac, the Win+H hint on Windows, nothing on Linux', () => {
  const btn = read('src/renderer/src/components/DictateButton.tsx');
  assert.match(btn, /if \(platform !== 'darwin' && platform !== 'win32'\) return null;/);
  assert.match(btn, /if \(platform === 'darwin'\) void window\.cth\.startDictation\(\)/);
  assert.match(btn, /else setHint\(true\);/);
  assert.match(btn, /onMouseDown=\{\(e\) => e\.preventDefault\(\)\}/, 'the caret stays in the box');
  assert.match(btn, /t\('dictate\.windowsHint'\)/);
  assert.doesNotMatch(btn, /getUserMedia|SpeechRecognition/, 'no speech to text of its own');
});

test('both chat boxes with Michael carry the button, pointed at their own text box', () => {
  assert.match(read('src/renderer/src/shell/BottomBar.tsx'), /<DictateButton box=\{\(\) => composerRef\.current\?\.querySelector\('textarea'\)\}/);
  const composer = read('src/renderer/src/components/MessageQueueComposer.tsx');
  assert.match(composer, /<DictateButton box=\{\(\) => boxRef\.current\} \/>/);
  assert.match(composer, /<textarea\s+ref=\{boxRef\}/);
});

test('its words are short and have no dashes', () => {
  const d = JSON.parse(read('src/renderer/src/i18n/locales/en.json')).dictate;
  assert.equal(d.start, 'Speak instead of typing');
  assert.equal(d.windowsHint, 'Press the Windows key and H together, then speak');
  for (const v of Object.values(d)) assert.doesNotMatch(v, /[\u2013\u2014]| - /);
});
