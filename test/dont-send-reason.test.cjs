'use strict';

/**
 * Don't send with a reason (docs/designs/dont-send-reason.md, owner
 * 2026-12-21). The owner may say why on Don't send; the reason reaches the
 * member as an ordinary request with what was declined, handled like any
 * message from the owner. No reason: everything as before.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { decisionMessage, memoryLine, whatsappMessage, whatsappMemoryLine } = loadTs('src/shared/mailProposals.ts');
const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

const email = { id: 'mp_1', agentId: 'pam', mailbox: 'hello', to: 'jyoti@example.org', subject: 'Re: Thanks for your time today', body: 'Hi Jyoti,\nJust checking in.', createdAt: 1, state: 'waiting' };
const group = { ...email, id: 'mp_g', to: '', people: [{ name: 'Ana', email: 'ana@one.com' }, { email: 'bo@two.com' }], body: 'Hi {name}' };
const chat = { id: 'mp_w', agentId: 'pam', mailbox: 'whatsapp', channel: 'whatsapp', to: '+15551112222', contact: { key: '+15551112222', phone: '+15551112222', name: 'Dana' }, subject: '', body: 'See you at 3', createdAt: 1, state: 'waiting' };

test('no reason: the decline stays the same inform and memory line, word for word', () => {
  // Value: protects=Don't send without a reason behaves exactly as before; fails_when=an empty or blank reason turns into a request or changes the wording; why_new=the reason box makes the reason optional; seam=none
  for (const note of ['', '   ']) {
    assert.deepEqual(decisionMessage(email, 'decline', '', note), {
      act: 'inform',
      subject: 'Email not sent',
      body: 'The owner chose not to send your email to jyoti@example.org, "Re: Thanks for your time today". Nothing was sent; do not send it another way.'
    });
    assert.equal(memoryLine(email, 'decline', '', note, '2026-12-21'), '- From the owner (2026-12-21): do not send your email to a recipient at example.org, "Re: Thanks for your time today".\n');
    assert.equal(whatsappMessage(chat, 'decline', '', note).act, 'inform');
    assert.match(whatsappMemoryLine(chat, 'decline', '', note, '2026-12-21'), /: do not send your WhatsApp reply/);
  }
});

test('a reason: a request with the email as proposed and the reason, acted on like any owner message', () => {
  // Value: protects=the owner's why reaches the member with its context and may ask for a later send (D2, D3); fails_when=the reason goes as a bare note, the draft is missing, the email subject leaks into the logged subject, or the text forbids any later send; why_new=dont-send-reason.md; seam=none
  const m = decisionMessage(email, 'decline', '', 'Not a fit after our call');
  assert.equal(m.act, 'request');
  assert.equal(m.subject, 'Email not sent, with the owner\'s reason');
  assert.doesNotMatch(m.subject, /Thanks/, 'the email subject stays out of the logged subject (D14)');
  assert.equal(m.body, [
    'The owner chose not to send your email to jyoti@example.org, "Re: Thanks for your time today". Nothing was sent. Do not send it another way unless the owner\'s reason says to.',
    'The owner\'s reason: Not a fit after our call',
    'The email as you proposed it (your draft, not the owner\'s words):',
    'Subject: Re: Thanks for your time today',
    'Body:',
    'Hi Jyoti,\nJust checking in.',
    'If the reason asks for it to go later or in another form, propose it again; this one itself can no longer be sent.',
    'Act on this as you would on any message from the owner.'
  ].join('\n'));
  assert.equal(memoryLine(email, 'decline', '', '  Not a fit\nafter our call ', '2026-12-21'), '- From the owner (2026-12-21): chose not to send your email to a recipient at example.org, "Re: Thanks for your time today". Their reason: Not a fit after our call\n');
  assert.doesNotMatch(m.body, /never contact|stop following|close them|Michael/, 'no wording for kinds of reason and no new route (owner: generic)');
});

test('a group email names its people; a WhatsApp reply carries the reply text and suggest_reply', () => {
  // Value: protects=each channel's reasoned decline keeps its own context; fails_when=a group's people or a chat's reply text are missing, or WhatsApp is told to propose an email; why_new=dont-send-reason.md; seam=none
  const g = decisionMessage(group, 'decline', '', 'Wrong list');
  assert.equal(g.act, 'request');
  assert.match(g.body, /\nTo: Ana, ana@one\.com; bo@two\.com\nSubject: Re: Thanks for your time today\nBody:\nHi \{name\}\n/);
  const w = whatsappMessage(chat, 'decline', '', 'She already called back');
  assert.equal(w.act, 'request');
  assert.equal(w.subject, 'WhatsApp reply not sent, with the owner\'s reason');
  assert.match(w.body, /The owner's reason: She already called back\nThe reply as you suggested it \(your draft, not the owner's words\):\nSee you at 3\n/);
  assert.match(w.body, /suggest it again with suggest_reply/);
  assert.equal(whatsappMemoryLine(chat, 'decline', '', 'She already called back', '2026-12-21'), '- From the owner (2026-12-21): chose not to send your WhatsApp reply in a chat (\u20262222). Their reason: She already called back\n');
  for (const text of [g.body, w.body, decisionMessage(email, 'decline', '', 'x').body]) assert.doesNotMatch(text, /[\u2013\u2014]| - /, 'no dashes in owner readable agent text');
});

test('both cards open an optional reason box on Don\'t send and send only its words with the decline', () => {
  // Value: protects=the reason box is wired: Don't send asks first, the reason travels with the decline, the Ask for changes note never does, and a withdrawn card keeps a typed reason; fails_when=Don't send declines at once, the card drops the reason, or the two notes mix; why_new=D1; seam=source pins (renderer not run)
  const mail = read('src/renderer/src/components/MailProposalCards.tsx');
  assert.match(mail, /onClick=\{\(\) => setAsking\('decline'\)\}>\{t\('askMe\.mailDecline'\)\}/, 'Don\'t send opens the box first');
  assert.match(mail, /disabled=\{busy\} onClick=\{\(\) => void decide\('decline', whyNot\.trim\(\)\)\}/, 'the confirm sends the reason and works with an empty box');
  assert.match(mail, /decision === 'changes' \|\| decision === 'decline' \? changeNote : undefined/, 'the card forwards the note for decline');
  assert.match(mail, /!!note\.trim\(\) \|\| !!whyNot\.trim\(\)/, 'a typed reason counts as edits for a withdrawn card');
  const wa = read('src/renderer/src/components/WhatsAppSuggestionCard.tsx');
  assert.match(wa, /onClick=\{\(\) => setAsking\('decline'\)\}>\{t\('askMe\.mailDecline'\)\}/);
  assert.match(wa, /how === 'changes' \? note : how === 'decline' \? whyNot\.trim\(\) : undefined/);
  assert.match(wa, /!!note\.trim\(\) \|\| !!whyNot\.trim\(\)/);
  for (const src of [mail, wa]) assert.match(src, /placeholder=\{t\('askMe\.mailWhyNot'\)\}/);
  assert.equal(JSON.parse(read('src/renderer/src/i18n/locales/en.json')).askMe.mailWhyNot, 'Why not? Optional');
});
