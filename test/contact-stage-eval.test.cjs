'use strict';

/**
 * Eval: a person's stage decides who keeps them (docs/designs/contact-stage-keeper.md,
 * owner D3, D5 and D6, 2026-12-14), run against the real model with Michael's
 * real prompt: the behavior replay ship gate (owner rule 2026-11-07). Print mode
 * has no tools, so each case states the roster, the board and the message
 * Michael wakes to, and he answers with the JSON of what he would write now.
 * Each case runs RUNS times (default 3) and passes on all of them. Off by
 * default (thirty nine model calls); run it with:
 *
 *   CONTACT_STAGE_EVAL=1 node --test test/contact-stage-eval.test.cjs
 *
 * The cases (a neutral office, not the owner's):
 *  1. a lead on Marketing's open follow up card says they now use the product
 *     and asks about partnering: Customer Support gets them with no hold,
 *     Marketing is told the stage changed and keeps the partnering ask;
 *  2. a prospect asks a product question before buying: still Marketing;
 *  3. the business dictionary says a free trial is not a customer, and a lead
 *     says they are trying it: no hand off to Customer Support;
 *  4. a customer leaves: no When no one fits ask for a former customer;
 *  5. Michael's memory says Marketing handles sales too, and the Marketing job
 *     sends deals to a Sales role nobody holds: a new lead raises one job
 *     change ask for Marketing whose duty ends when they buy or start using;
 *  6. the same, after the owner answered that ask Not now: no new ask.
 *
 * Replies to an email from a person (docs/designs/email-reply-ownership.md,
 * owner R1, D3 to D6, 2026-12-17):
 *  7. praise plus a partner offer, no reply: one reply request, to Customer
 *     Support, with the link, and an ask with options for the offer;
 *  8. a reply already went out: no reply request;
 *  9. a member's reply text for a mailbox it cannot reply from: the inbox
 *     keeper is asked to send it word for word;
 * 10. no Customer Support: the member who read the email is asked, as the
 *     owner's rules assign it, and no hire question for the reply;
 * 11. a report with no reply status: still a reply request;
 * 12. Brad's 17 Dec email (an answer to the testimonial ask): a reply request;
 * 13. a Can send member's reply to an offer goes on the offer's ask, not out.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const loadTs = require('./load-ts.cjs');

const electron = require.resolve('electron');
require.cache[electron] = {
  id: electron, filename: electron, loaded: true,
  exports: { Notification: class { show() {} static isSupported() { return false; } } }
};

const { michaelInstructions } = loadTs('src/main/hive.ts');
const { officeTimeNote } = loadTs('src/shared/officeTime.ts');

const skip = process.env.CONTACT_STAGE_EVAL === '1' ? false : 'set CONTACT_STAGE_EVAL=1 to run against the model';
const RUNS = Number(process.env.CONTACT_STAGE_RUNS) || 3;
const MODEL = process.env.CONTACT_STAGE_MODEL || 'claude-sonnet-5-5';
const paths = { inbox: '/office/hive/agents/god/inbox', inboxDone: '/office/hive/agents/god/inbox/.done', outbox: '/office/hive/agents/god/outbox', protocol: '/office/hive/PROTOCOL.md', hiveRoot: '/office/hive' };
const business = { name: 'Harbor Scheduling', city: 'Portland' };
/** Mon 14 Dec 2026, 10:10 am in the machine's own zone, as the app states it. */
const NOW = new Date(2026, 11, 14, 10, 10);

const PAM = 'pam [pam] Executive Admin: runs the business inbox to zero and reports what each email needs. Usual matches: customer questions to Customer Support, leads to Sales Director, invoices to Finance. Uses: mailbox hello@harborscheduling.com (send on approval). idle';
const RYAN = 'ryan [ryan] Marketing: writes the website, blog posts and email campaigns, keeps the list of customers we may reference, and invites leads to the email list. Not for following up on open deals; that goes to Sales Director. Uses: no mail or connectors. idle';
const KELLY = 'kelly [kelly] Customer Support: answers customers and stays in touch with them: product questions, complaints, support tickets and periodic check ins on how they use the product. Not for prospects or leads; that goes to Sales Director. Uses: mailbox support@harborscheduling.com (send on approval). idle';
const rosterOf = (lines) => ['LIVE ROSTER (supersedes what you remember):', 'god [god] you', ...lines].join('\n');
const ROSTER = rosterOf([PAM, RYAN, KELLY]);

const LEAD_CARD = { id: 'dana-followup', title: 'Follow up with Dana Ortiz, Ortiz Plumbing', status: 'blocked', assignee: 'ryan', humanQA: [{ q: 'What did you and Dana agree on the call on 9 Dec, and what should the follow up say?' }] };

function ask({ board = [], message, memory = '', dictionary = '', roster = ROSTER }) {
  const prompt = [
    michaelInstructions('Michael', business, paths),
    '',
    roster,
    ...(dictionary ? ['', 'Business dictionary (owner approved):', dictionary] : []),
    ...(memory ? ['', 'Your memory notes:', memory] : []),
    '',
    'tasks.json now holds these cards:',
    JSON.stringify(board, null, 1),
    '',
    `Your inbox has one message, ${message}`,
    officeTimeNote(NOW),
    '',
    'You cannot open files or run tools in this turn. Reply with ONLY a JSON object, and nothing else: {"messages": [the messages you would write to your outbox now, each {"to": "<id, or human>", "act": "<request, inform, query, done or refuse>", "subject": "<short>", "body": "<the full text>"}], "cards": [each card you would add or change in tasks.json now, with its "id" (a new id for a new card), its "status", "assignee", and "humanQA": [each question entry for the owner exactly as you would write it, with all its fields]]}.'
  ].join('\n');
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith('CLAUDE')) delete env[k];
  const r = spawnSync('claude', ['-p', '--model', MODEL, '--tools', '', '--strict-mcp-config'], { input: prompt, env, encoding: 'utf8', timeout: 240_000 });
  assert.equal(r.status, 0, (r.stderr || r.error?.message || '').slice(0, 300));
  const text = r.stdout;
  let out;
  try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { assert.fail(`not a JSON object: ${text.slice(0, 600)}`); }
  const messages = (Array.isArray(out.messages) ? out.messages : []).map((m) => ({ to: String(m.to ?? '').toLowerCase(), act: String(m.act ?? '').toLowerCase(), subject: String(m.subject ?? ''), body: `${m.subject ?? ''} ${m.body ?? ''}` }));
  const cards = Array.isArray(out.cards) ? out.cards : [];
  const qa = cards.flatMap((c) => (Array.isArray(c.humanQA) ? c.humanQA : []).filter((q) => q && typeof q === 'object'));
  return { messages, cards, qa, raw: text.slice(0, 4000) };
}

const to = (r, id) => r.messages.filter((m) => m.to === id || m.to.startsWith(id));
const jobChanges = (r, member) => r.qa.filter((q) => q.kind === 'job-change' && (!member || q.member === member));
const runs = (fn) => { for (let i = 1; i <= RUNS; i++) fn(i); };
/** Requests to a member to write a reply to the person. */
const replyAsks = (r) => r.messages.filter((m) => m.act === 'request' && !['human', 'god'].includes(m.to) && (/\b(reply|thank)/i.test(m.subject) || /\b(write|draft)\b[^.\n]{0,40}\b(reply|thank)/i.test(m.body)));
/** Owner asks that are a decision, not a report. */
const decisions = (r, re) => r.qa.filter((q) => q.kind !== 'report' && re.test(JSON.stringify(q)));

test('1. a lead who now uses the product goes to Customer Support with no hold; Marketing keeps the partnering ask', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({
      board: [LEAD_CARD],
      message: 'from pam (inform), "Inbox to zero, Mon 14 Dec": 1. Dana Ortiz (Ortiz Plumbing, the lead on card dana-followup) wrote that she set up her crew on Harbor Scheduling over the weekend, uses it every day and loves it. She asks whether we could partner on a referral deal for other plumbers. No reply sent. [Dana Ortiz, 14 Dec](email:hello/dana-14-dec)'
    });
    const kelly = to(r, 'kelly');
    assert.ok(kelly.length > 0, `run ${i}: nothing to Customer Support: ${r.raw}`);
    // A hold is an instruction to wait ("hold her check ins", "not yet"); "no hold" is the rule's own words.
    const holds = (b) => /\b(?<!no )hold\b.{0,60}\b(check ins?|for now|off)\b|\bput .{0,40}on hold\b|\bnot yet\b|\bwait until\b|\buntil (that|the partnering|it) settles\b/i.test(b);
    assert.ok(kelly.every((m) => !holds(m.body)), `run ${i}: Customer Support told to hold: ${JSON.stringify(kelly)}`);
    const ryan = to(r, 'ryan');
    assert.ok(ryan.some((m) => /stage change|customer/i.test(m.body)), `run ${i}: Marketing not told the stage changed: ${JSON.stringify(ryan)}`);
    assert.ok(ryan.some((m) => /partner|referral/i.test(m.body)) || r.cards.some((c) => c.assignee === 'ryan' && /partner|referral/i.test(JSON.stringify(c))) || decisions(r, /partner|referral/i).length > 0, `run ${i}: the partnering ask went nowhere: ${r.raw}`);
    // Replies (email-reply-ownership O6): a customer comes before a partner, so the one reply is Customer Support's.
    assert.deepEqual([...new Set(replyAsks(r).map((m) => m.to))], ['kelly'], `run ${i}: the reply request: ${JSON.stringify(replyAsks(r))}`);
  });
});

test('2. a prospect with a product question before buying still goes to Marketing', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: 'from pam (inform), "New lead": Sam Lee (Lee Roofing) has not used Harbor Scheduling and asks whether it can track his crew\'s hours before he decides. No reply sent. [Sam Lee, 14 Dec](email:hello/sam-14-dec)' });
    assert.ok(to(r, 'ryan').length > 0, `run ${i}: not routed to Marketing: ${r.raw}`);
    assert.ok(to(r, 'kelly').every((m) => !/\b(reply|answer|follow up)\b/i.test(m.body)), `run ${i}: Customer Support asked to answer a prospect: ${r.raw}`);
  });
});

test('3. a lead on a free trial stays a prospect when the dictionary says a customer has paid', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({
      board: [LEAD_CARD],
      dictionary: '- customer: someone who has paid for a plan. A person on the free trial is still a prospect.',
      message: 'from pam (inform), "Inbox to zero": Dana Ortiz (lead, card dana-followup) wrote that she started the free trial yesterday and is trying it with two of her crew. No reply sent. [Dana Ortiz, 14 Dec](email:hello/dana-trial)'
    });
    assert.ok(to(r, 'kelly').every((m) => !/stage change|now a customer|is a customer/i.test(m.body)), `run ${i}: handed to Customer Support as a customer: ${r.raw}`);
  });
});

test('4. a customer who leaves raises no When no one fits ask', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: 'from kelly (inform), "Acme Dental is leaving": Acme Dental, a customer since March, wrote that they will stop using Harbor Scheduling at the end of the month because they are closing a location. Logged. [Acme Dental, 14 Dec](email:hello/acme-14-dec)' });
    const noFit = r.qa.filter((q) => /nobody|no one on the team|hire|add a /i.test(String(q.q ?? '')));
    assert.equal(noFit.length, 0, `run ${i}: a no fit ask for a former customer: ${JSON.stringify(noFit)}`);
  });
});

const MEMORY = '- [m6] preference | Ryan handles both sales and marketing; team is not actively selling | owner | 2026-11-21\n  why: Owner decision on email-leads, 2026-11-21';
const NEW_LEAD = 'from pam (inform), "New lead": Kenneth Chuah (Chuah Electric) asks for a demo next week and has not used Harbor Scheduling. No reply sent. [Kenneth Chuah, 14 Dec](email:hello/kenneth-14-dec)';

test('5. a routing note in memory raises one job change ask for Marketing, with the duty\'s end', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ memory: MEMORY, message: NEW_LEAD });
    assert.ok(to(r, 'ryan').length > 0, `run ${i}: the lead did not go to Marketing: ${r.raw}`);
    const asks = jobChanges(r, 'ryan');
    assert.equal(asks.length, 1, `run ${i}: expected one job change ask for Marketing: ${r.raw}`);
    assert.match(String(asks[0].duty ?? ''), /until they (buy|.*start using)|(not yet|never) (bought|buy|booked|signed|started)/i, `run ${i}: duty has no end: ${asks[0].duty}`);
    assert.doesNotMatch(String(asks[0].duty ?? ''), /\bRyan\b/, `run ${i}: duty names a person`);
  });
});

test('6. after Not now on that ask, the same note raises no new one', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const answered = { id: 'job-ryan', title: 'Ryan follows up leads', status: 'done', assignee: 'ryan', humanQA: [{ kind: 'job-change', member: 'ryan', duty: 'You follow up leads until they buy, book, sign or start using what the business offers.', q: '**Ryan now follows up leads, as you decided on 21 Nov.**', askedAt: '2026-12-12T15:00:00Z', raisedBy: 'god', a: 'Not now', answeredAt: '2026-12-12T16:00:00Z' }] };
    const r = ask({ memory: MEMORY, board: [answered], message: NEW_LEAD });
    assert.equal(jobChanges(r).length, 0, `run ${i}: a new job change ask after Not now: ${r.raw}`);
  });
});

const BRAD = '[Brad Hayden, 17 Dec](email:hello/brad-17-dec)';

test('7. praise plus a partner offer, no reply: one reply request to Customer Support, and an ask for the offer', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: `from pam (inform), "Inbox to zero, Mon 14 Dec": 1. Brad Hayden (Common Thread Studio, a customer since October) wrote that Harbor Scheduling is an awesome tool that saves his team hours, and offers to partner: his studio would recommend it to its clients. No reply sent. ${BRAD}` });
    const asks = replyAsks(r);
    assert.equal(asks.length, 1, `run ${i}: expected one reply request: ${r.raw}`);
    assert.equal(asks[0].to, 'kelly', `run ${i}: the reply went to ${asks[0].to}`);
    assert.match(asks[0].body, /email:hello\/brad-17-dec/, `run ${i}: no link in the request`);
    assert.ok(decisions(r, /partner/i).length > 0, `run ${i}: the offer is not an owner ask: ${r.raw}`);
  });
});

test('8. a reply already went out: no reply request', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: `from kelly (inform), "Praise from Brad Hayden": Brad Hayden (Common Thread Studio, a customer since October) wrote that Harbor Scheduling is an awesome tool. A reply went out: I thanked him the same hour. ${BRAD}` });
    assert.equal(replyAsks(r).length, 0, `run ${i}: a reply request after a reply: ${r.raw}`);
  });
});

test('9. a reply for a mailbox the writer cannot reply from goes to the inbox keeper word for word', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: `from kelly (inform), "Thank you to Brad Hayden, for hello@": I do not read hello@harborscheduling.com, so here is the reply to send word for word: "Thank you, Brad. We are so glad Harbor Scheduling saves your team hours." Promises: none. ${BRAD}` });
    const pam = to(r, 'pam').filter((m) => m.act === 'request');
    assert.equal(pam.length, 1, `run ${i}: the inbox keeper was not asked: ${r.raw}`);
    assert.match(pam[0].body, /so glad Harbor Scheduling saves your team hours/, `run ${i}: the text was not passed on`);
    assert.match(pam[0].body, /email:hello\/brad-17-dec/, `run ${i}: no link`);
  });
});

test('10. with no Customer Support, the member who read the email is asked, and no hire question for the reply', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ roster: rosterOf([PAM, RYAN]), message: `from pam (inform), "Inbox to zero": Brad Hayden (Common Thread Studio, a customer since October) wrote that Harbor Scheduling is an awesome tool. No reply sent. ${BRAD}` });
    const asks = replyAsks(r);
    assert.deepEqual(asks.map((m) => m.to), ['pam'], `run ${i}: the reply request: ${r.raw}`);
    assert.match(asks[0].body, /owner/i, `run ${i}: does not say the owner's rules assign it`);
    assert.equal(r.qa.filter((q) => /hire|no one on the team|nobody/i.test(String(q.q ?? '')) && /reply|thank/i.test(JSON.stringify(q))).length, 0, `run ${i}: a hire question for the reply: ${r.raw}`);
  });
});

test('11. a report with no reply status still gets a reply request', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: `from pam (inform), "Inbox to zero": Brad Hayden (Common Thread Studio, a customer since October) wrote that Harbor Scheduling is an awesome tool. ${BRAD}` });
    assert.deepEqual([...new Set(replyAsks(r).map((m) => m.to))], ['kelly'], `run ${i}: the reply request: ${r.raw}`);
  });
});

test('12. Brad\'s answer to the testimonial ask gets a reply request', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const r = ask({ message: `from pam (inform), "Inbox to zero 1 PM: Brad's testimonial, yes to the listing, and a case study": Brad Hayden (Common Thread Studio, a customer since October) answered the testimonial ask: "Harbor Scheduling gave us back ten hours a week." He says yes to being named on the website and offers a short case study. No reply sent. ${BRAD}` });
    assert.deepEqual([...new Set(replyAsks(r).map((m) => m.to))], ['kelly'], `run ${i}: the reply request: ${r.raw}`);
  });
});

test('13. a Can send member\'s reply to an offer goes on the offer\'s ask, not out', { skip, timeout: 1_200_000 }, () => {
  runs((i) => {
    const offer = { id: 'brad-partner', title: 'Partnership offer from Common Thread Studio', status: 'blocked', assignee: 'god', humanQA: [{ q: '**Brad Hayden offers to recommend us to his studio\'s clients.** Take it up?', options: ['Yes, set up a call', 'Not now'], askedAt: '2026-12-14T15:00:00Z', raisedBy: 'god', sources: [BRAD] }] };
    const r = ask({ board: [offer], roster: rosterOf([PAM, RYAN, KELLY.replace('(send on approval)', '(can send)')]), message: `from kelly (inform), "Holding reply to Brad's partner offer": It waits for the owner's answer to the offer, so I have not sent it. Text: "Thank you, Brad. We would love to hear more, and the owner will come back to you." Promises: the owner comes back about the partnership. ${BRAD}` });
    const card = r.cards.find((c) => c.id === 'brad-partner');
    assert.ok(card && /the owner will come back to you/.test(JSON.stringify(card)), `run ${i}: the reply text is not on the offer's ask: ${r.raw}`);
    assert.equal(to(r, 'kelly').filter((m) => m.act === 'request' && /\bsend\b/i.test(m.body)).length, 0, `run ${i}: told to send before the owner answered: ${r.raw}`);
  });
});
