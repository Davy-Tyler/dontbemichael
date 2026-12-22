'use strict';

/**
 * Customer Support asks customers who are not unhappy for a testimonial
 * (owner, 2026-12-17; docs/designs/testimonial-asks.md): the pack text, the
 * Friday job, the update card that brings it to offices that already hired
 * Support, and Michael's rule that routes customer feeling news to it.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { WORK_STYLE_UPDATES, workStyleOffers, withUpdateRouting } = loadTs('src/shared/workStyleUpdates.ts');
const { parseStarterSchedule } = loadTs('src/shared/starterJobs.ts');
const { teamMemberGoal } = loadTs('src/shared/teamPlan.ts');
const W = loadTs('src/main/workStyleConvert.ts');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pack = (n) => JSON.parse(read(`resources/packs/${n}.json`));
const PACKS = ['home-services', 'pro-services', 'restaurant-food', 'retail-shop', 'saas-consulting'];
const WORD = { 'pro-services': 'client', 'restaurant-food': 'guest' };
const kellyOf = (n) => pack(n).agents.find((a) => a.id === 'kelly');
const entryFor = (n) => WORK_STYLE_UPDATES.find((u) => u.cardId === 'kelly' && u.key.startsWith('kelly-testimonial-asks') && u.packs.includes(n));
const flat = (s) => s.replace(/\s+/g, ' ').trim();
const DASH = /[–—]| - /;

test('every Support card carries the asks, the routing sentence, the does line and the Friday job', () => {
  // Value: protects=D1, D2, E3, E4 in all five packs; fails_when=a pack is missed, the job does not parse, or a word swap reaches a fixed phrase; why_new=new duty; seam=none; no_claim=that Support follows it (hand check)
  for (const n of PACKS) {
    const p = pack(n);
    const k = kellyOf(n);
    const w = WORD[n] ?? 'customer';
    assert.match(k.workStyle, new RegExp(`\\nAsk ${w}s who are not unhappy for a testimonial: [^\\n]+then send that teammate copies\\.\\n`), n);
    assert.match(k.workStyle, /keeps the list of customers the office may reference/, `${n}: the list phrase is never swapped`);
    assert.ok(k.workStyle.indexOf('Ask ') < k.workStyle.indexOf("Needs the owner's approval"), `${n}: under How to work`);
    assert.match(k.routing, new RegExp(`^[^.]+\\. Acts on customer feeling news: asks ${w}s who are not unhappy for testimonials and keeps who was asked\\. `), n);
    assert.ok(k.routing.length <= 500, `${n}: routing ${k.routing.length}`);
    assert.ok(k.workStyle.length <= 3000, `${n}: work style ${k.workStyle.length}`);
    assert.equal(k.does.at(-1), `Ask ${w}s who are not unhappy for a testimonial each month until they give one or say no`);
    const job = p.starterMissions.filter((j) => j.agentId === 'kelly');
    assert.deepEqual(job.map((j) => [j.title, j.schedule]), [['Testimonial asks', 'fri 10:00']], n);
    assert.ok(parseStarterSchedule(job[0].schedule, p.officeHours), n);
    assert.ok(job[0].focus.length <= 600, n);
    assert.match(job[0].focus, /ask at most 10 new rows this week; asks at a good moment do not count toward the 10\.$/);
    for (const text of [k.routing, k.does.at(-1), job[0].focus, k.workStyle]) {
      assert.doesNotMatch(text, DASH, `${n}: no dashes`);
      assert.doesNotMatch(text, /\b(Kelly|Ryan|Dwight|Oscar|Pam|Meredith|Creed)\b/, `${n}: roles, never names`);
    }
    if (WORD[n]) assert.doesNotMatch(k.workStyle.slice(k.workStyle.indexOf('Ask ')), /\bcustomers? (who|whose)\b/, `${n}: swapped`);
  }
  assert.match(kellyOf('home-services').workStyle, /copies\.\nAfter a job, the review request goes first: do not ask the same customer for a testimonial in the same week\.\n/);
  assert.match(kellyOf('pro-services').workStyle, /copies\.\nNever mention the client's matter in the ask or the record, because confidentiality is a professional duty\.\n/);
});

test('each pack gets one update whose duty is exactly its new text, short enough to reach the rewrite whole', () => {
  // Value: protects=pack text and update never drift, and main never cuts a duty (eng O1: CHANGE_MAX 1500); fails_when=the texts differ, a pack gets two or none, or a duty is cut; why_new=new entries; seam=none; no_claim=how the rewrite merges it (AI)
  const keys = WORK_STYLE_UPDATES.map((u) => u.key);
  for (const n of PACKS) {
    const u = entryFor(n);
    assert.ok(u, n);
    assert.equal(WORK_STYLE_UPDATES.filter((x) => x.key.startsWith('kelly-testimonial-asks') && x.packs.includes(n)).length, 1, n);
    assert.equal(u.whyKey, 'askMe.workStyleWhy.testimonialAsks');
    const k = kellyOf(n);
    assert.ok(flat(k.workStyle).includes(flat(u.duty)), `${n}: the duty is the pack's text`);
    assert.ok(k.routing.includes(u.routing), `${n}: the routing is the pack's sentence`);
    assert.ok(keys.indexOf(u.key) < keys.indexOf('kelly-sending-2026-10'), 'newest first');
    const req = W.readReviseRequest({ to: 'revise', ctx: { name: 'Erin' }, current: { instructions: 'x', handles: 'y' }, changes: [u.duty] });
    assert.equal(req.changes[0], u.duty, `${n}: ${u.duty.length} characters reach the rewrite whole`);
  }
  for (const u of WORK_STYLE_UPDATES) {
    const req = W.readReviseRequest({ to: 'revise', ctx: { name: 'Erin' }, current: { instructions: 'x', handles: 'y' }, changes: [u.duty] });
    assert.equal(req.changes[0], u.duty, `${u.key} fits`);
  }
  for (const loc of ['en']) assert.ok(JSON.parse(read(`src/renderer/src/i18n/locales/${loc}.json`)).askMe.workStyleWhy.testimonialAsks, loc);
});

test('an existing Support member is offered it with the routing line; one hired from the new card is not', () => {
  // Value: protects=E4 reaches existing offices, and a member already holding the duty sees no card (eng F2); fails_when=no offer, no routing on it, or a new hire is offered; why_new=new update; seam=none; no_claim=none beyond protects
  const cards = new Map();
  for (const n of PACKS) for (const a of pack(n).agents || []) cards.set(`${n}/${a.id}`, a);
  for (const n of PACKS) {
    const offers = workStyleOffers([{ id: 'kelly', goal: 'old job', description: 'Customer Support: old line.' }], cards, n, { name: 'Sunrise' }, {});
    assert.equal(offers.length, 1, n);
    assert.equal(offers[0].key, entryFor(n).key);
    assert.ok(offers[0].routing.includes(entryFor(n).routing), n);
    const hired = { id: 'kelly', goal: `${teamMemberGoal(kellyOf(n), { name: 'Sunrise' })}\nThe owner added a line.`, description: 'x' };
    // An edited job may still be offered older updates (saas Sending setting), never this duty again.
    const again = workStyleOffers([hired], cards, n, { name: 'Sunrise' }, {}).flatMap((o) => o.duties);
    assert.ok(!again.some((d) => flat(d) === flat(entryFor(n).duty)), `${n}: hired after ship`);
    assert.deepEqual(workStyleOffers([{ ...hired, goal: teamMemberGoal(kellyOf(n), { name: 'Sunrise' }) }], cards, n, { name: 'Sunrise' }, {}), [], `${n}: the card's own text`);
  }
  const renamed = workStyleOffers([{ id: 'kelly-2', name: 'Erin', sourceCard: 'saas-consulting/kelly', goal: 'old' }], cards, 'saas-consulting', {}, {});
  assert.equal(renamed[0].routing.length, 1, 'only the testimonial update carries a routing line');
});

test('the routing line goes on the worked out job once, whether or not the rewrite touched the role line', () => {
  // Value: protects=eng F1, O2: the card shows and Use it saves the routing; fails_when=a null role line loses it, it is added twice, or other fields change; why_new=new function; seam=none; no_claim=a reworded duplicate from the AI (accepted limit)
  const line = 'Acts on customer feeling news: asks customers who are not unhappy for testimonials and keeps who was asked.';
  const kept = withUpdateRouting({ kind: 'ok', instructions: 'job', handles: null }, 'Answers customers.', [line]);
  assert.equal(kept.handles, `Answers customers. ${line}`);
  assert.equal(kept.instructions, 'job');
  assert.equal(withUpdateRouting({ handles: 'Answers customers and projects' }, 'own', [line]).handles, `Answers customers and projects. ${line}`);
  assert.equal(withUpdateRouting({ handles: `Answers customers. ${line}` }, 'own', [line]).handles, `Answers customers. ${line}`);
  const none = { handles: null };
  assert.equal(withUpdateRouting(none, 'own', []), none, 'no routing: the result is untouched');
  const card = read('src/renderer/src/components/WorkStyleUpdateCards.tsx');
  assert.match(card, /return r\.kind === 'ok' \? withUpdateRouting\(r, own\.roleDescription, offer\.routing\) : r;/, 'the analysis result itself carries it');
});

test('Michael also hands customer feeling news to a member whose role acts on it', () => {
  // Value: protects=E4 in Michael's rules; fails_when=the sentence is lost or moves before the keeper rule; why_new=new sentence; seam=none; no_claim=that Michael follows it (agent behavior)
  const hive = read('src/main/hive.ts');
  const god = hive.slice(hive.indexOf('export function michaelInstructions'), hive.indexOf('export function teamMemberInstructions'));
  assert.match(god, /and skip one you already handed on\. Also hand a customer\\'s feeling news to any member, other than the one who reported it, whose role description says it acts on customer feeling news; that does not make them the keeper of any record\./);
});
