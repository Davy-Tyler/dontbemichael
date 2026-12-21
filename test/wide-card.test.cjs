'use strict';

/**
 * A long Needs you card opened wide (docs/designs/needs-you-card-wide.md,
 * design review 2026-12-20, owner D1, 1A, 2A, 3A, 6A; eng review E1 to E7).
 * The rules run here as a table; the layout is pinned in source, since the
 * renderer has no DOM harness (the look, focus and motion are live checks).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const rule = loadTs('src/renderer/src/shell/wideCenter.ts');
const card = (over = {}) => ({ key: 'mail:mp_1', asideForFile: false, ...over });

test('a wide card holds the center only on the board, and never while it steps aside for a file', () => {
  // Value: protects=D1 one card in the center beside the live column; fails_when=the card stays centered over a person's panel, Pulse or Tasks, or covers a file the owner just opened; why_new=new rule; seam=pure cardCentered()/wideCardStays()
  const rows = [
    [card(), 'board', 'office', true, 'on the board, over the office'],
    [card(), 'board', 'file', true, 'a file tab is the view, the card was opened over it'],
    [card({ asideForFile: true }), 'board', 'file', false, 'stepped aside for a file'],
    [null, 'board', 'office', false, 'no wide card'],
    [card(), 'person', 'office', false, 'a person panel replaced the board'],
    [card(), 'board', 'tasks', false, 'another view'],
    [card(), 'board', 'pulse', false, 'Pulse']
  ];
  for (const [wideCard, rightColumn, floorView, want, why] of rows) {
    assert.equal(rule.cardCentered({ wideCard, rightColumn, floorView }), want, why);
  }
  assert.equal(rule.wideCardStays({ rightColumn: 'board', floorView: 'office' }), true);
  assert.equal(rule.wideCardStays({ rightColumn: 'board', floorView: 'whoTalks' }), false);
});

test('one thing in the center: the wide 1:1 yields to a wide card (E2)', () => {
  // Value: protects=one center; fails_when=opening Needs you from the pill brings a wide 1:1 back beside a wide card; why_new=new field on the old rule; seam=pure dockCentered()
  const base = { dockOpen: true, dockWide: true, dockSideForNow: false, panelWideOpen: false, claim: 'column' };
  assert.equal(rule.dockCentered(base), true, 'without a card the 1:1 keeps the center');
  assert.equal(rule.dockCentered({ ...base, cardCentered: true }), false, 'a wide card holds it');
  assert.equal(rule.dockCentered({ ...base, claim: 'dock', cardCentered: true }), false, 'whatever opened last');
});

test('a file opened over a wide card puts it aside, and closing the file brings it back', () => {
  // Value: protects=E1 the file rule the wide 1:1 already follows; fails_when=a file opens under the card, or the card never returns; why_new=new patches; seam=pure cardFileShownPatch()/cardFileClosedPatch()
  assert.deepEqual(rule.cardFileShownPatch(card()), { wideCard: card({ asideForFile: true }) });
  assert.equal(rule.cardFileShownPatch(card({ asideForFile: true })), null, 'already aside');
  assert.equal(rule.cardFileShownPatch(null), null);
  assert.deepEqual(rule.cardFileClosedPatch(card({ asideForFile: true }), 'office'), { wideCard: card() });
  assert.equal(rule.cardFileClosedPatch(card({ asideForFile: true }), 'file'), null, 'another file tab is still the view');
  assert.equal(rule.cardFileClosedPatch(card(), 'office'), null, 'never aside');
});

test('the column folds to its strip below 560 px beside it (6A)', () => {
  // Value: protects=6A; fails_when=the cut moves, or a narrow window squeezes the card beside a full column; why_new=new rule; seam=pure cardStrip()
  // 52 px of frame: 24 in from the start, 28 beside the column.
  assert.equal(rule.cardStrip(420 + 52 + 559, 420), true, '559 px is too narrow');
  assert.equal(rule.cardStrip(420 + 52 + 560, 420), false, '560 px is enough');
  assert.equal(rule.cardStrip(1440, 420), false, 'an ordinary window');
});

test('why a wide card left: answered in the chat, or taken back (2A, E3)', () => {
  // Value: protects=2A the coral line tells the truth; fails_when=an email answered in the 1:1 reads as taken back, or a cancelled one as answered; why_new=new mapping; seam=pure goneReason()
  for (const s of ['approved', 'sending', 'sent', 'declined', 'changes']) assert.equal(rule.goneReason(s), 'answered', s);
  for (const s of ['cancelled', 'handed', 'split', 'waiting', null, undefined]) assert.equal(rule.goneReason(s), 'took', String(s));
});

test('only the long kinds carry Open wide (1A)', () => {
  // Value: protects=1A; fails_when=a schedule change or plain question grows the button, or a long kind loses it; why_new=new rule; seam=pure longCard() and the board's one call site
  assert.equal(rule.longCard('mail:'), true, 'email and WhatsApp drafts');
  assert.equal(rule.longCard('offer:'), true, 'Work style updates');
  assert.equal(rule.longCard('', true), true, 'Report cards');
  for (const p of ['schedule:', 'kept:', 'github:', 'calendar:', '']) assert.equal(rule.longCard(p), false, p || 'a plain question');
  const board = read('src/renderer/src/components/AskMeTab.tsx');
  assert.match(board, /longCard\(prefix\) \? \{ wide: wideFor\(key\) \}/, 'foldFor gives the button only to long kinds');
  assert.match(board, /isReport\(open\) && longCard\('', true\) \? wideFor\(row\.key\)/, 'a question row never gets it');
  for (const f of ['MailProposalCards', 'WhatsAppSuggestionCard', 'WorkStyleUpdateCards']) {
    assert.match(read(`src/renderer/src/components/${f}.tsx`), /<WideSlot /, `${f} moves wide`);
  }
  for (const f of ['ScheduleRequestCards', 'ResearchKeptCards', 'GitHubHeldCards', 'CalendarHeldCards']) {
    assert.doesNotMatch(read(`src/renderer/src/components/${f}.tsx`), /WideSlot|wide=\{/, `${f} stays short`);
  }
});

test('Open wide on a card is the chevron\'s twin; the wide view keeps the boxed button (card-wide-icon.md, W1 to W3)', () => {
  // Value: protects=the card header's two controls match; fails_when=a card header goes back to the panel's boxed button or the wide view loses it; seam=source pin (the drawn look is checked in wide-card.electron.test)
  const fold = read('src/renderer/src/components/AskCardFold.tsx');
  const board = read('src/renderer/src/components/AskMeTab.tsx');
  assert.match(fold, /export function CardWideButton/);
  assert.match(fold, /<Icon name="expand" size=\{0\.75\}/, 'a 12 px glyph');
  assert.match(fold, /\{wide && <CardWideButton onToggle=\{wide\.toggle\}/, 'in the fold header');
  assert.match(board, /\{rowWide && <CardWideButton onToggle=\{rowWide\.toggle\} \/>\}/, 'and on a Report card row');
  assert.doesNotMatch(fold + board, /WideButton size=\{24\}/, 'the boxed button is gone from card headers');
  assert.match(fold, /<WideButton size=\{28\} on onToggle=\{wide\.toggle\}/, 'the wide view keeps it');
  assert.match(read('src/renderer/src/design/global.css'), /\.cth-askme-wideicon:hover \{ background: var\(--cth-neutral-soft\)/, 'the chevron\'s hover');
});

test('the card moves as one DOM node, so typed edits survive both ways (E1)', () => {
  // Value: protects=edits never lost on the move; fails_when=the card renders twice or remounts in the center; why_new=new component; seam=source pin, no DOM harness
  const src = read('src/renderer/src/shell/wideCard.tsx');
  assert.match(src, /useState\(\(\) => \{\s*const d = document\.createElement\('div'\)/, 'one node per card, made once');
  assert.match(src, /createPortal\(<div onKeyDown=\{onKey\}[^]*?, node\)/, 'always portaled into that node');
  assert.match(src, /document\.getElementById\(CARD_CENTER_ID\) : holderRef\.current/, 'the node moves between the center and the card\'s place');
  assert.match(src, /prefers-reduced-motion: reduce/, 'no motion when reduced');
  // Removed in the layout phase, before the move puts it back: a passive
  // cleanup ran after a re-run move and left the card drawn nowhere (seen
  // live after a hot reload, 2026-12-21).
  assert.match(src, /useLayoutEffect\(\(\) => \(\) => node\.remove\(\), \[node\]\);\s*useLayoutEffect\(\(\) => \{\s*const host = wide\.on/, 'taken out in the same phase, just before the move');
  assert.doesNotMatch(src, /useEffect\(\(\) => \(\) => node\.remove\(\)/, 'never in a later passive cleanup');
});

test('Esc in a wide card lets go of a field with text first, then sends it back (E6)', () => {
  // Value: protects=E6; fails_when=Esc drops typed text's focus and the card at once, or the column's Esc never sees the card; seam=source pin
  const src = read('src/renderer/src/shell/wideCard.tsx');
  assert.match(src, /isComposingKey\(e\)/, 'never mid composition');
  assert.match(src, /value\.trim\(\)\) \{\s*\(target as HTMLElement\)\.blur\(\)/, 'a field with text first');
  assert.match(src, /e\.stopPropagation\(\);/, 'the column does not also act');
});

test('App: the center host, the dimmed office and the outside click', () => {
  // Value: protects=D1 frame and 6A strip; fails_when=a click in the wide card closes the column, the office stays live under it, or the strip never shows; seam=source pin
  const app = read('src/renderer/src/App.tsx');
  assert.match(app, /<div id=\{CARD_CENTER_ID\}/, 'the host');
  assert.match(app, /#\$\{CARD_CENTER_ID\}, \.cth-splitter/, 'a click in the card is not outside the column');
  assert.match(app, /if \(cardWide && !wide && !dockWide\) stageRef\.current\?\.toggleAttribute\('inert', true\)/, 'the office is out of reach');
  assert.match(app, /\{cardWide && !wide && !dockWide && <div aria-hidden className="cth-wide-scrim"/, 'and dimmed');
  assert.match(app, /const railed = minimized \|\| cardStripOn;/, 'the strip in a small window');
  assert.match(app, /\{columnShown && railed && <NeedsYouRail \/>\}/, 'drawn for it');
  assert.match(app, /role="status" aria-live="polite"/, 'the closed card\'s line is read out');
  const rail = read('src/renderer/src/shell/NeedsYouRail.tsx');
  assert.match(rail, /setWideCard\(null, \{ back: true \}\)/, 'the strip sends the card back');
});

test('wide is never remembered and is cleared by the other wide views (3A, E2)', () => {
  // Value: protects=3A and one center; fails_when=a card opens wide on its own after a restart, or a wide panel opens under a wide card; seam=source pin
  const store = read('src/renderer/src/store/store.ts');
  assert.doesNotMatch(store, /localStorage[^\n]*wideCard/, 'not saved');
  assert.match(store, /wideCard: null,/, 'starts with none');
  assert.match(store, /setPanelWide[^]{0,400}wideCard: null/, 'a wide panel clears it');
  assert.match(store, /setDockWide[^]{0,400}wideCard: null/, 'the wide 1:1 clears it');
});

test('the email state lookup only reads (E3)', () => {
  // Value: protects=read only main; fails_when=the lookup writes or reveals a card of a member who left; seam=source pin
  const main = read('src/main/index.ts');
  const h = main.match(/ipcMain\.handle\('mailProposals:state'[^]*?\n\}\);/)?.[0] ?? '';
  assert.ok(h, 'the handler exists');
  assert.match(h, /mailApprovals\.get\(id\)/);
  assert.match(h, /memberPresent\(p\.agentId\)/);
  assert.doesNotMatch(h, /\.write\(|decide\(|withdraw\(/, 'no writes');
});

test('the wide card words: no dashes, the manager by name from settings', () => {
  // Value: protects=house copy rules; fails_when=a dash or a hard coded name slips into the new lines; seam=en.json
  const en = JSON.parse(read('src/renderer/src/i18n/locales/en.json'));
  const keys = ['wideRow', 'wideRegion', 'wideGoneAnswered', 'wideGoneTook', 'wideEditsNotSent', 'wideCopy', 'wideCopied', 'wideClose'];
  for (const k of keys) {
    const v = en.askMe[k];
    assert.equal(typeof v, 'string', k);
    assert.doesNotMatch(v, /[\u2013\u2014]| - /, `${k} has no dash`);
    assert.doesNotMatch(v, /Michael/, `${k} names nobody`);
  }
  assert.match(en.askMe.wideGoneAnswered, /\{\{godName\}\}/);
  assert.match(en.askMe.wideRow, /\{\{title\}\}/);
});
