'use strict';

/**
 * The first mailbox's holder sits in the mail corner
 * (docs/designs/mailbox-corner-seat.md, owner 2026-12-16): Pam was given
 * hello@ but Toby's HR pod sat by the mailbox. The holder of the first spot in
 * the channel row takes the corner pod, swapping with whoever sat there; nobody
 * else moves; the swap slides.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const L = loadTs('src/renderer/src/scene/studio/layout.ts');
const iso = loadTs('src/renderer/src/scene/studio/iso.ts');

const office = [
  { id: 'god', character: 'michael', isGod: true },
  { id: 'pam', description: 'Front desk' },
  { id: 'toby', description: 'HR' },
  { id: 'kelly', description: 'Customer support' },
  { id: 'oscar', description: 'Finance' }
];
const spots = (plan) => Object.fromEntries(plan.pods.map((p) => [p.members[0].id, p.slot.x + ',' + p.slot.y]));

test('the first mailbox holder swaps into the corner; nobody else moves', () => {
  // Value: protects=the owner's Pam and Toby case: the holder of the first channel sits by the mail corner, the corner pod takes the holder's old spot, every other pod stays put; fails_when=planStudio ignores the holder, moves more than the two pods, or leaves the corner pod off the floor; why_new=owner 2026-12-16, seats came from the department alone; seam=none
  const before = spots(L.planStudio(office));
  const after = spots(L.planStudio(office, 'pam'));
  assert.equal(before.toby, '270,385', 'HR sits in the corner by default');
  assert.equal(after.pam, '270,385', 'the holder takes the corner');
  assert.equal(after.toby, before.pam, 'the corner pod takes the holder\'s spot');
  assert.equal(after.kelly, before.kelly);
  assert.equal(after.oscar, before.oscar);
  const plan = L.planStudio(office, 'pam');
  for (const p of plan.pods) assert.deepEqual(p.grid, iso.G(p.slot.x, p.slot.y), `${p.dept} grid follows its slot`);
  assert.ok(L.isCornerSlot(plan.pods.find((p) => p.members[0].id === 'pam').slot));
});

test('no swap: nobody, Michael, the corner pod itself, an unknown id, or the compact grid', () => {
  // Value: protects=the floor stays the same every day unless the first channel's holder sits elsewhere; fails_when=a missing or Michael holder, or HR holding the mailbox, moves a pod, or the compact grid gains pods; why_new=rule 4 of the corner seat design; seam=none
  const base = spots(L.planStudio(office));
  for (const holder of [undefined, 'god', 'toby', 'nobody-here']) assert.deepEqual(spots(L.planStudio(office, holder)), base, `holder ${holder}`);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `a${i}`, description: 'Customer support' }));
  const compact = L.planStudio([...many, { id: 'pam', description: 'Front desk' }], 'pam');
  assert.equal(compact.compact, true);
  assert.equal(compact.pods.length, 0);
});

test('with nobody in the corner the holder moves into it; a second pod moves only if it holds the mailbox', () => {
  // Value: protects=an office without HR still seats the holder by the mail, and a department with two pods moves the pod the holder is in; fails_when=the holder only moves when a pod already sits in the corner, or the department's first pod moves for a holder in its second; why_new=rules 3 and 5 of the corner seat design; seam=none
  const noHr = office.filter((a) => a.id !== 'toby');
  const before = spots(L.planStudio(noHr));
  const after = spots(L.planStudio(noHr, 'pam'));
  assert.equal(after.pam, '270,385');
  assert.equal(after.kelly, before.kelly);
  assert.equal(Object.values(after).filter((s) => s === before.pam).length, 0, 'the holder\'s old spot is left empty');

  const sup = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, description: 'Customer support' }));
  const team = [...sup, { id: 'toby', description: 'HR' }];
  const was = spots(L.planStudio(team));
  const now = spots(L.planStudio(team, 's5'));
  assert.equal(now.s4, '270,385', 'the second support pod (s4, s5) takes the corner');
  assert.equal(now.s0, was.s0, 'the first support pod stays');
  assert.equal(now.toby, was.s4, 'HR takes the second pod\'s spot');
});

test('the stage passes the first spot\'s holder and slides only a corner change', () => {
  // Value: protects=the office floor reads the holder from the channel row it draws, and the swap glides once instead of jumping; fails_when=the stage stops passing the holder, slides on the first draw, while hidden or under reduced motion, or a moved pod piece loses its data-seat tag; why_new=D3, the swap slides; seam=StudioStage renders inside the app only, so its wiring is read as source
  const src = read('src/renderer/src/scene/studio/StudioStage.tsx');
  assert.match(src, /const cornerHolder = spots\[0\]\?\.items\[0\]\?\.channel\.ownerId;/);
  assert.match(src, /planStudio\(agents, cornerHolder\), \[agents, cornerHolder\]/);
  assert.ok(src.indexOf('const spots = channelSpots(channels);') < src.indexOf('planStudio(agents, cornerHolder)'), 'the row is laid out before the plan');
  assert.match(src, /if \(!before \|\| !host \|\| paused\) return;/, 'no slide on the first draw or a hidden floor');
  assert.match(src, /if \(corner\(before\) === corner\(now\)\) return;/, 'only a corner change slides');
  assert.match(src, /prefers-reduced-motion: reduce\)'\)\.matches\) return;/);
  assert.match(src, /translate 1000ms/);
  // Every piece of a pod that is drawn at its slot carries the tag the slide finds.
  for (const piece of ['glow-', 'pod-', 'stem-', 'gone-', 'card-']) {
    assert.match(src, new RegExp('key=\\{`' + piece + '[^>]*data-seat='), `${piece} piece`);
  }
  assert.match(src, /data-seat=\{podKey\(pod\)\} cx=\{x\}/, 'the night lamp');
  assert.match(src, /key=\{`card-\$\{pod\.members\[0\]\.id\}`\}\n\s+seat=\{key\}/, 'an open card');
  assert.match(src, /key=\{`chip-\$\{pod\.members\[0\]\.id\}`\}\n\s+seat=\{key\}/, 'a chip');
  assert.match(src, /data-pod=\{members\.map\(\(a\) => a\.id\)\.join\(' '\)\} data-seat=\{seat\} onMouseEnter/);
  assert.match(src, /data-pod=\{members\.map\(\(a\) => a\.id\)\.join\(' '\)\} data-seat=\{seat\} style=\{style\}/);
});
