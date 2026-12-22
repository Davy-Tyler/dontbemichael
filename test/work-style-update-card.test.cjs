'use strict';

/**
 * A job update is worked into the member's own job, and the card shows the
 * exact lines (owner, CEO review D2 to D4, 2026-11-07;
 * docs/designs/work-style-update-card-clarity.md).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');

const { lineChanges, noLineChanges, roleLineChange, toRevisePrompt, wordDiff } = loadTs('src/shared/workStyleText.ts');
const fs = require('node:fs');
const path = require('node:path');

const JOB = [
  'The owner set this work style for your role at Sunrise, Portland.',
  '',
  '### The job',
  'Repeat work costs less to win than new work.',
  '',
  '### How to work',
  'Keep the pipeline current: name, referrer, service wanted, last contact, next step.',
  'Follow up on every quote within two days.'
].join('\n');

test('line changes: added, changed and no longer in it, headings and the opening line left out', () => {
  // Value: protects=the exact lines the card shows (CEO review C1); fails_when=a heading or the opening line shows as a change, a reworded line shows as one removed and one added, or an identical job shows changes; why_new=new helper; seam=none; no_claim=what the model writes
  assert.ok(noLineChanges(lineChanges(JOB, JOB)), 'nothing changes');
  const added = lineChanges(JOB, `${JOB}\nKeep the office's customer list and tell Michael about each new one.`);
  assert.deepEqual(added, { added: ["Keep the office's customer list and tell Michael about each new one."], changed: [], removed: [] });
  const reworded = lineChanges(JOB, JOB.replace('Follow up on every quote within two days.', 'Follow up on every quote within three days.'));
  assert.deepEqual(reworded.changed, [{ before: 'Follow up on every quote within two days.', after: 'Follow up on every quote within three days.' }]);
  assert.deepEqual(reworded.added, []);
  assert.deepEqual(reworded.removed, []);
  const gone = lineChanges(JOB, JOB.replace('Repeat work costs less to win than new work.\n', ''));
  assert.deepEqual(gone.removed, ['Repeat work costs less to win than new work.']);
  const headings = lineChanges(JOB, JOB.replace('### How to work', '### Working steps').replace('Sunrise, Portland', 'Sunrise, Salem'));
  assert.ok(noLineChanges(headings), 'headings and the opening line are not job lines');
});

test('a lengthened line is one change, read word by word', () => {
  // Value: protects=owner 2026-11-07 (the card was hard to read: a sentence the update lengthened showed as one line added and one taken out, and each change twice); fails_when=a line the new one holds whole is listed as removed, or the word runs lose, double or reorder words; why_new=bug fix; seam=pure; no_claim=colours
  const deals = 'Every open deal has a stage, a next step and a date, so nothing goes quiet by accident.';
  const longer = `${deals} You also keep the office's customer list, every customer ever won that the office knows by name, so there is one place to see who the office has sold to.`;
  const c = lineChanges(JOB.replace('### The job', `### The job\n${deals}`), JOB.replace('### The job', `### The job\n${longer}`));
  assert.deepEqual(c, { added: [], changed: [{ before: deals, after: longer }], removed: [] });
  assert.deepEqual(wordDiff(deals, longer), [{ kind: 'same', text: deals }, { kind: 'add', text: longer.slice(deals.length) }]);
  const before = 'Send here for "chase this prospect" or "what will close this month". Not for invoices.';
  const after = 'Send here for "chase this prospect", "what will close this month" or "who are our customers". Not for invoices.';
  const parts = wordDiff(before, after);
  assert.equal(parts.filter((p) => p.kind !== 'del').map((p) => p.text).join(''), after, 'the kept and added runs read as the new line');
  assert.equal(parts.filter((p) => p.kind !== 'add').map((p) => p.text).join(''), before, 'the kept and taken out runs read as the old line');
  assert.ok(!parts.some((p) => p.kind !== 'same' && /prospect|month/.test(p.text)), `a word beside new punctuation stays kept: ${JSON.stringify(parts)}`);
  assert.deepEqual(wordDiff('same words', 'same words'), [{ kind: 'same', text: 'same words' }]);
});

test('the role line is a marked change on the card, and never an unmarked paragraph', () => {
  // Value: protects=owner 2026-11-07 ("is What Dwight handles also changed?"); fails_when=a changed role line shows without its old text, an unchanged or kept one shows as a change, a role only change hides Use it, or the preview draws its own unmarked role paragraph on the card; why_new=bug fix; seam=pure + source; no_claim=layout
  const before = 'Dwight runs the sales pipeline: leads, open deals and their stages.';
  assert.equal(roleLineChange(before, null), null, 'kept by the analysis');
  assert.equal(roleLineChange(before, `  ${before.replace(' leads', '\n leads')} `), null, 'written back the same');
  assert.deepEqual(roleLineChange(before, `${before} And the office's customer list.`), { before, after: `${before} And the office's customer list.` });
  const card = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/WorkStyleUpdateCards.tsx'), 'utf8');
  assert.match(card, /const roleBefore = splitAgentRole\(agent\?\.description \?\? ''\)\.roleDescription;/);
  assert.match(card, /const role = roleLineChange\(roleBefore, ok\.handles\);/);
  assert.match(card, /if \(noLineChanges\(c\) && !role\) return/, 'a role only change keeps Use it');
  assert.match(card, /\{role && <Changed label=\{t\('jobChange\.handles', \{ name \}\)\} pairs=\{\[role\]\} \/>\}/);
  const review = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/JobChangeReview.tsx'), 'utf8');
  assert.match(review, /\{!lead && !changes && \(\n\s*<div[^\n]*\n\s*<span style=\{fieldLabel\}>\{t\('jobChange\.handles'/, 'the preview leaves the role line to the card');
});

test('update mode: the duty is worked into the current job, the owner\'s job wins, clashes and scope changes are asked', () => {
  // Value: protects=owner CEO review D3 and eng E3, E7; fails_when=update mode loses the owner wins rule, the broader or narrower question, the routing lines, or leaks into an owner's own change; why_new=new mode; seam=none; no_claim=the model following it (eval)
  const base = { ctx: { name: 'Dwight', title: 'Sales Director', business: { name: 'Sunrise' } }, instructions: JOB, handles: 'Handles leads and deals', changes: ['Keep the office\'s customer list.'] };
  const update = toRevisePrompt({ ...base, update: true, routing: ['Not for marketing lists; that goes to Ryan.'] });
  assert.match(update, /The app has an update for the job of Dwight/);
  assert.match(update, /never replace the job/);
  assert.match(update, /the owner's current job wins every conflict/);
  assert.match(update, /Put each duty in the job once: as one line in the section it fits, usually "### How to work", or by changing the one line it belongs to, never both\. Leave the "### The job" sentences as they are unless the duty changes the outcome the whole job is for\./, 'one duty, one place (owner, 2026-11-07)');
  assert.match(update, /would make the role broader or narrower than the duty itself needs/);
  assert.match(update, /If the current job already covers the duty, return the current instructions unchanged, "handles": null and "summary": \[\]\./);
  assert.match(update, /--- ROUTING LINES \(check the duty against these; they stay as they are\) ---\nNot for marketing lists; that goes to Ryan\./);
  assert.match(update, /--- CHANGES: THE DUTIES THE APP ADDS, OLDEST FIRST ---/);
  const own = toRevisePrompt(base);
  assert.doesNotMatch(own, /The app has an update|broader or narrower|ROUTING LINES/, 'an owner\'s own change is unchanged (eng review E5)');
  assert.match(own, /Apply the owner's change to the current job below/);
});

test('the update flag survives the trip to main', () => {
  // Value: protects=the request parser keeps the update flag (eng review E8); fails_when=readReviseRequest rebuilds the request without it; why_new=new field; seam=none; no_claim=none beyond protects
  const electron = require.resolve('electron');
  require.cache[electron] = { id: electron, filename: electron, loaded: true, exports: {} };
  const { readReviseRequest } = loadTs('src/main/workStyleConvert.ts');
  const req = { to: 'revise', ctx: { name: 'Dwight' }, current: { instructions: JOB, handles: '' }, changes: ['Keep the customer list.'] };
  assert.equal(readReviseRequest({ ...req, update: true }).update, true);
  assert.equal(readReviseRequest(req).update, undefined);
});

test('a pack duty sits in the job\'s duties, never under the owner\'s approval list', () => {
  // Value: protects=new hires read each update's duty as work, not as something to ask approval for (owner, 2026-11-07); fails_when=a duty line is appended after "### Needs the owner's approval"; why_new=bug fix; seam=pack data; no_claim=wording
  const { WORK_STYLE_UPDATES } = loadTs('src/shared/workStyleUpdates.ts');
  const dir = path.join(__dirname, '../resources/packs');
  let seen = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    for (const a of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).agents ?? []) {
      for (const u of WORK_STYLE_UPDATES) {
        const at = (a.workStyle ?? '').indexOf(u.duty.slice(0, 40));
        if (at < 0) continue;
        seen++;
        const heads = a.workStyle.slice(0, at).match(/^### .+$/gm) ?? [];
        assert.notEqual(heads[heads.length - 1], '### Needs the owner\'s approval', `${f} ${a.id}: ${u.key}`);
      }
    }
  }
  assert.ok(seen >= 5, `the duties were found in the packs (${seen})`);
});

test('the card says why, and holds one row of buttons', () => {
  // Value: protects=owner 2026-11-07 ("why buttons in two rows", "what caused to suggest these changes", then "the why section does not need to be on the top"); fails_when=the reason sits open at the top or goes back behind an icon, the Why link loses its indigo, the reason no longer opens in place, Keep mine gets its own row under the preview, or the preview shows Cancel beside Keep mine; why_new=owner feedback; seam=source; no_claim=layout
  const card = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/WorkStyleUpdateCards.tsx'), 'utf8');
  assert.match(card, /why=\{\{ label: t\('jobChange\.updateWhyLabel'\), text: `\$\{t\(offer\.whyKey\)/, 'the reason is a folded link on the card (design job-update-why B)');
  assert.doesNotMatch(card, /<span style=\{groupLabel\}>\{t\('jobChange\.updateWhyLabel'\)\}/, 'not open at the top');
  assert.doesNotMatch(card, /<InfoTip/, 'not behind an icon');
  assert.match(card, /keep=\{keepMine\}/, 'Keep mine rides in the review\'s own row');
  assert.equal((card.match(/\{keepMine\}/g) ?? []).length, 2, 'and in the one row when nothing is worked out yet');
  const review = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/JobChangeReview.tsx'), 'utf8');
  assert.match(review, /\{done \?\? <Keep \/>\}\n\s*\{!keep && !done && <PixelButton variant="secondary" size="sm" onClick=\{onCancel\}/, 'no Cancel beside Keep mine');
  assert.equal((review.match(/<Keep \/>/g) ?? []).length, 6, 'every button row of the review');
  assert.match(review, /<Disclosure open=\{whyOpen\} \/>\{why\.label\}/, 'Why this change folds like See the whole new job');
  assert.match(review, /color: 'var\(--cth-indigo-text\)', fontWeight: 600 \}\}>\n\s*<Disclosure open=\{whyOpen\}/, 'and is set apart, easy to notice');
  assert.match(review, /\{why && whyOpen && <span/, 'it opens in place');
  for (const lang of ['en']) {
    const L = JSON.parse(fs.readFileSync(path.join(__dirname, `../src/renderer/src/i18n/locales/${lang}.json`), 'utf8'));
    assert.match(L.jobChange.updateWhy, /\{\{name\}\}/, lang);
    assert.ok(L.jobChange.updateWhyLabel, lang);
    // Each reason names what went wrong before, not only what the update does.
    for (const [k, v] of Object.entries(L.askMe.workStyleWhy)) assert.ok(/[.。]\s*\S/.test(v), `${lang} ${k}: a cause, then the change`);
  }
});

test('when the job already covers the update, the card offers Got it, not Keep mine', () => {
  // Value: protects=owner 2026-11-27 ("if nothing changes then the button with label keep mine makes no sense"); fails_when=a nothing-changes preview shows Keep mine, Cancel or See the whole new job, or Got it stops recording the decision; why_new=owner feedback on Ryan's card; seam=source; no_claim=layout
  const card = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/WorkStyleUpdateCards.tsx'), 'utf8');
  assert.match(card, /done=\{<PixelButton variant="primary" size="sm" disabled=\{busy === id\} onClick=\{\(\) => void keep\(offer\)\}>\{t\('askMe\.gotIt'\)\}<\/PixelButton>\}/, 'Got it records the decision, so the card goes');
  const review = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/JobChangeReview.tsx'), 'utf8');
  assert.match(review, /done=\{lineView\?\.none \? p\.done : undefined\}/, 'only when nothing changes');
  assert.match(review, /\{!done && \(\n\s*<button type="button" aria-expanded=\{whole\}/, 'no "whole new job" when the job is the same');
  const L = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/renderer/src/i18n/locales/en.json'), 'utf8'));
  assert.equal(L.askMe.gotIt, 'Got it');
});

// Owner issue 2026-12-17 ("impossible to make sense with so much of text"),
// docs/designs/testimonial-card-clarity.md D2 and eng review V1 to V8.
const W = loadTs('src/shared/workStyleText.ts');
const { WORK_STYLE_UPDATES } = loadTs('src/shared/workStyleUpdates.ts');

test('a long duty reads one sentence per row, and the rows give back the line', () => {
  // Value: protects=owner D2 2026-12-17 (pieces, not a wall); fails_when=a row is lost or doubled, a quote or apostrophe splits a row, or the testimonial duty stays one block; why_new=new function; seam=pure; no_claim=layout
  const rows = { 'kelly-testimonial-asks-2026-12': 10, 'kelly-testimonial-asks-food-2026-12': 10, 'kelly-testimonial-asks-pro-2026-12': 11, 'kelly-testimonial-asks-home-2026-12': 11 };
  for (const [key, n] of Object.entries(rows)) {
    const duty = WORK_STYLE_UPDATES.find((u) => u.key === key).duty;
    const r = W.sentences(duty);
    assert.equal(r.length, n, key);
    assert.equal(r.join(' '), duty.replace(/\s+/g, ' ').trim(), `${key} rejoins`);
  }
  assert.deepEqual(W.sentences('He said "Stop. Now." Then left; Next one. The teammate\'s file. Done'), ['He said "Stop. Now."', 'Then left;', 'Next one.', 'The teammate\'s file.', 'Done']);
  assert.deepEqual(W.sentences('Ask \u201cAre you happy? Yes.\u201d Then wait.'), ['Ask \u201cAre you happy? Yes.\u201d', 'Then wait.']);
  assert.deepEqual(W.sentences('One line, no break'), ['One line, no break']);
});

test('a changed line splits on the new text, and its runs read back whole', () => {
  // Value: protects=eng review V8; fails_when=a removed quote or full stop moves the rows, or runs are lost; why_new=new function; seam=pure; no_claim=none beyond protects
  const parts = W.wordDiff('Ask once. Then wait "a bit. Long" here.', 'Ask once a month. Then wait. Stop after 3.');
  const rows = W.sentenceParts(parts);
  assert.equal(rows.length, 3);
  assert.equal(rows.flat().map((p) => p.text).join(''), parts.map((p) => p.text).join(''));
  assert.ok(rows[1].some((p) => p.kind === 'del' && p.text.includes('"a bit')), 'a removed run stays in its row');
});

test('the card facts count the current lines an update touches, the role line included', () => {
  // Value: protects=CEO O5, eng V2 (nothing the owner wrote hides in a closed fold); fails_when=a removed or changed line, or a narrowed role line, is not counted, or a pure addition is; why_new=new function; seam=pure; no_claim=layout
  const role = 'Answers customers and stays in touch with them. Send here for customer questions.';
  const routing = 'Acts on customer feeling news: asks customers who are not unhappy for testimonials and keeps who was asked.';
  const added = W.updateCardFacts(JOB, `${JOB}\nAsk customers who are not unhappy for a testimonial.`, role, `${role} ${routing}`);
  assert.equal(added.touched, 0, 'a pure addition stays folded');
  assert.equal(added.lines.added.length, 1);
  assert.deepEqual(added.rolePhrases, [{ kind: 'add', text: routing }], 'the role line shows only its new sentence');
  const narrowed = W.updateCardFacts(JOB, JOB, role, 'Answers customers. Send here for customer questions.');
  assert.equal(narrowed.touched, 1, 'a role line that loses words counts');
  assert.ok(narrowed.rolePhrases.some((p) => p.kind === 'del'));
  assert.ok(narrowed.rolePhrases.every((p) => /[a-z]/i.test(p.text)), 'no lone punctuation rows');
  const dropped = W.updateCardFacts(JOB, JOB.replace('Follow up on every quote within two days.', ''), role, null);
  assert.equal(dropped.touched, 1, 'a removed line counts');
  assert.equal(dropped.role, null);
});

test('only the pack card folds its lines, and the ask card keeps whole lines', () => {
  // Value: protects=owner D2 2026-12-17, owner 2026-12-17 ("keep only summary part visible") and eng V1 (JobChangeAskCard unchanged); fails_when=the ask card gets rows or a fold, the pack card loses the summary or the fold, or the card opens expanded; why_new=new layout; seam=source; no_claim=layout
  const card = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/WorkStyleUpdateCards.tsx'), 'utf8');
  assert.match(card, /jobLinesView\(useStore\.getState\(\)\.agents\.find\(\(a\) => a\.id === offer\.agentId\), ok, name, t, \{ pieces: true \}\)/);
  assert.match(card, /lines=\{c\.added\.flatMap\(sentences\)\}/);
  assert.match(card, /<Phrases label=\{t\('jobChange\.handles', \{ name \}\)\} phrases=\{f\.rolePhrases\} \/>/);
  const ask = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/JobChangeAskCard.tsx'), 'utf8');
  assert.match(ask, /jobLinesView\(job\.current\(\), ok, name, t\)\}/, 'the ask card passes no options');
  const review = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/JobChangeReview.tsx'), 'utf8');
  assert.match(review, /useState\(\(\) => !!changesFold && ok\.summary\.length === 0\)/, 'folded at first, open only with no summary (owner, 2026-12-17)');
  assert.doesNotMatch(review, /touchedLine/, 'only the summary shows on the folded card');
  assert.match(review, /\{changes && !changesFold \? changes : \(/, 'the summary leads on the pack card');
  assert.match(review, /aria-expanded=\{exact\}/);
});

test('an update with its own role line sentence leaves the role line to the app', () => {
  // Value: protects=owner issue 2026-12-17 ("cannot change so much") and CEO R2, O1 to O3, eng V3, V7; fails_when=Claude is still told to rewrite handles, the rule leaks into other updates or owner changes, or the field is dropped on the way to main; why_new=new rule; seam=pure + parser; no_claim=the model following it (testimonial-update-eval)
  const base = { ctx: { name: 'Kelly', title: 'Customer Support', business: { name: 'Sunrise' } }, instructions: JOB, handles: 'Answers customers.', changes: ['Ask customers who are not unhappy for a testimonial.'], update: true };
  const r2 = toRevisePrompt({ ...base, updateRoleLine: ['Acts on customer feeling news.'] });
  assert.match(r2, /"handles": null\. The app adds this to the role line itself: Acts on customer feeling news\. Return a role line only when another duty under CHANGES brings requests that sentence does not cover/);
  assert.doesNotMatch(r2, /Change "handles" only to add/);
  assert.doesNotMatch(r2, /Only when a duty is added, removed or moved, the new "What Kelly handles" line/);
  const plain = toRevisePrompt(base);
  assert.doesNotMatch(plain, /The app adds this to the role line itself/);
  assert.match(plain, /Change "handles" only to add the requests the duty brings to this person\./);
  assert.match(plain, /In "summary", name every current line you changed or removed\./);
  assert.doesNotMatch(toRevisePrompt({ ...base, update: undefined, updateRoleLine: ['Acts on customer feeling news.'] }), /The app adds this to the role line itself|name every current line/, 'an owner\'s own change is unchanged');
  const electron = require.resolve('electron');
  require.cache[electron] = { id: electron, filename: electron, loaded: true, exports: {} };
  const { readReviseRequest } = loadTs('src/main/workStyleConvert.ts');
  const req = { to: 'revise', ctx: { name: 'Kelly' }, current: { instructions: JOB, handles: '' }, changes: ['Ask for a testimonial.'] };
  assert.deepEqual(readReviseRequest({ ...req, update: true, updateRoleLine: ['A.', ' ', 'B.'] }).updateRoleLine, ['A.', 'B.']);
  assert.equal(readReviseRequest({ ...req, updateRoleLine: ['A.'] }).updateRoleLine, undefined, 'only with an update');
  assert.equal(readReviseRequest({ ...req, update: true, updateRoleLine: Array(12).fill('A.') }).updateRoleLine.length, 8);
  const cards = fs.readFileSync(path.join(__dirname, '../src/renderer/src/components/WorkStyleUpdateCards.tsx'), 'utf8');
  assert.match(cards, /\.\.\.\(offer\.routing\?\.length \? \{ updateRoleLine: offer\.routing \} : \{\}\)/, 'only an update that brings a sentence');
});
