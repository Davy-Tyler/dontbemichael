/**
 * When the app ships a better default job description for a pack card, every
 * office that already hired from that card is offered it on Ask me, never
 * given it silently: the owner may have changed the job (owner, 2026-10-03,
 * inbox zero). "See it" previews the new text with the owner's changes
 * reapplied, and "Use it" saves that and adds the card's starter jobs; "Keep
 * mine" keeps everything (work-style-change-request.md, D7).
 * Each update is offered once per team member.
 */
import type { AgentDefinitionV2 } from './agentDefinition';
import { teamMemberGoal, teamMemberName, teamMemberRole } from './teamPlan';
import { appendOnce, splitBindings, swapName } from './hireTemplates';

export interface WorkStyleUpdate {
  /** Stable id, recorded once the owner decides. */
  key: string;
  /** The pack card id it applies to, in every pack unless `packs` names some. */
  cardId: string;
  /** The business types whose card changed, when the others did not: a Kelly
   *  in another pack is offered nothing, since her text is the same. */
  packs?: readonly string[];
  /** Locale key for the one line saying why (behind the card's info icon). */
  whyKey: string;
  /** The duty this update brings, as the change to work into the member's
   *  current job (owner, CEO review D3, 2026-11-07): never the whole new text.
   *  English, like the pack texts. */
  duty: string;
  /** A sentence for the member's role line, which Michael routes by, added
   *  once on "Use it" (testimonial-asks.md E4). The role line is otherwise
   *  the member's own. */
  routing?: string;
}

/** Newest first: a card is offered the first update that matches it, and the
 *  newest text already holds the older changes. */
export const WORK_STYLE_UPDATES: readonly WorkStyleUpdate[] = [
  // Customer Support asks customers who are not unhappy for a testimonial (owner, 2026-12-17,
  // testimonial-asks.md). One entry per wording: client, guest, customer.
  { key: 'kelly-testimonial-asks-pro-2026-12', cardId: 'kelly', packs: ['pro-services'], whyKey: 'askMe.workStyleWhy.testimonialAsks',
    routing: "Acts on customer feeling news: asks clients who are not unhappy for testimonials and keeps who was asked.",
    duty: "Ask clients who are not unhappy for a testimonial: when a thank you, praise or an issue that closed well comes in and their row is new or due, and in the Testimonial asks job. Ask only clients the office has served, never leads. Ask for a few words in their own voice and which uses are fine: their name, their logo, the quote on the website or in social posts. Keep Testimonial asks.csv in your folder (status new, drafted, asking, paused, stopped or done; times asked; last asked; next due; why; source, naming the teammate when their report paused it) with a history file beside it. An ask counts once sent; while one waits as a draft or for approval, write no other. Ask monthly while they are not unhappy; after 3 asks with no reply, stop, and reopen once if they later thank or praise the office. Pause while they are unhappy or have an open issue; a pause from a teammate's report ends only when that teammate says it is settled, so ask them monthly. Stop when they say no, leave, or ask not to be named, until they or the owner say otherwise. Mark the row done when they give one. Send Michael their exact words, where and when they came, the uses they agreed to and the file's path, and keep them in your file until a teammate keeps the list of customers the office may reference; then send that teammate copies. Never mention the client's matter in the ask or the record, because confidentiality is a professional duty." },
  { key: 'kelly-testimonial-asks-home-2026-12', cardId: 'kelly', packs: ['home-services'], whyKey: 'askMe.workStyleWhy.testimonialAsks',
    routing: "Acts on customer feeling news: asks customers who are not unhappy for testimonials and keeps who was asked.",
    duty: "Ask customers who are not unhappy for a testimonial: when a thank you, praise or an issue that closed well comes in and their row is new or due, and in the Testimonial asks job. Ask only customers the office has served, never leads. Ask for a few words in their own voice and which uses are fine: their name, their logo, the quote on the website or in social posts. Keep Testimonial asks.csv in your folder (status new, drafted, asking, paused, stopped or done; times asked; last asked; next due; why; source, naming the teammate when their report paused it) with a history file beside it. An ask counts once sent; while one waits as a draft or for approval, write no other. Ask monthly while they are not unhappy; after 3 asks with no reply, stop, and reopen once if they later thank or praise the office. Pause while they are unhappy or have an open issue; a pause from a teammate's report ends only when that teammate says it is settled, so ask them monthly. Stop when they say no, leave, or ask not to be named, until they or the owner say otherwise. Mark the row done when they give one. Send Michael their exact words, where and when they came, the uses they agreed to and the file's path, and keep them in your file until a teammate keeps the list of customers the office may reference; then send that teammate copies. After a job, the review request goes first: do not ask the same customer for a testimonial in the same week." },
  { key: 'kelly-testimonial-asks-food-2026-12', cardId: 'kelly', packs: ['restaurant-food'], whyKey: 'askMe.workStyleWhy.testimonialAsks',
    routing: "Acts on customer feeling news: asks guests who are not unhappy for testimonials and keeps who was asked.",
    duty: "Ask guests who are not unhappy for a testimonial: when a thank you, praise or an issue that closed well comes in and their row is new or due, and in the Testimonial asks job. Ask only guests the office has served, never leads. Ask for a few words in their own voice and which uses are fine: their name, their logo, the quote on the website or in social posts. Keep Testimonial asks.csv in your folder (status new, drafted, asking, paused, stopped or done; times asked; last asked; next due; why; source, naming the teammate when their report paused it) with a history file beside it. An ask counts once sent; while one waits as a draft or for approval, write no other. Ask monthly while they are not unhappy; after 3 asks with no reply, stop, and reopen once if they later thank or praise the office. Pause while they are unhappy or have an open issue; a pause from a teammate's report ends only when that teammate says it is settled, so ask them monthly. Stop when they say no, leave, or ask not to be named, until they or the owner say otherwise. Mark the row done when they give one. Send Michael their exact words, where and when they came, the uses they agreed to and the file's path, and keep them in your file until a teammate keeps the list of customers the office may reference; then send that teammate copies." },
  { key: 'kelly-testimonial-asks-2026-12', cardId: 'kelly', packs: ['retail-shop', 'saas-consulting'], whyKey: 'askMe.workStyleWhy.testimonialAsks',
    routing: "Acts on customer feeling news: asks customers who are not unhappy for testimonials and keeps who was asked.",
    duty: "Ask customers who are not unhappy for a testimonial: when a thank you, praise or an issue that closed well comes in and their row is new or due, and in the Testimonial asks job. Ask only customers the office has served, never leads. Ask for a few words in their own voice and which uses are fine: their name, their logo, the quote on the website or in social posts. Keep Testimonial asks.csv in your folder (status new, drafted, asking, paused, stopped or done; times asked; last asked; next due; why; source, naming the teammate when their report paused it) with a history file beside it. An ask counts once sent; while one waits as a draft or for approval, write no other. Ask monthly while they are not unhappy; after 3 asks with no reply, stop, and reopen once if they later thank or praise the office. Pause while they are unhappy or have an open issue; a pause from a teammate's report ends only when that teammate says it is settled, so ask them monthly. Stop when they say no, leave, or ask not to be named, until they or the owner say otherwise. Mark the row done when they give one. Send Michael their exact words, where and when they came, the uses they agreed to and the file's path, and keep them in your file until a teammate keeps the list of customers the office may reference; then send that teammate copies." },
  // Marketing keeps the referenceable customers, Sales the customer list (owner, 2026-11-06/07).
  { key: 'ryan-reference-customers-2026-11', cardId: 'ryan', whyKey: 'askMe.workStyleWhy.customerLists',
    duty: "Keep the list of customers we may reference: one row per customer with what they may be named for (name, logo, case study, social post, quote), why, where that came from, who decided and when, and a history of each change. Before naming a customer, check the list and ask the teammates in contact with them for praise in the customer's own words and anything they said about being named. Quote only a customer's exact words, with where they were found. When you can't tell whether a customer may be named, ask Michael." },
  { key: 'dwight-customer-list-2026-11', cardId: 'dwight', whyKey: 'askMe.workStyleWhy.customerLists',
    duty: "Keep the office's customer list: every customer ever won that the office knows by name, one row each with when and where it came from, and tell Michael about each new one." },
  // Replies leave as the Sending setting allows, never "always a draft" (owner, 2026-10-05).
  { key: 'pam-sending-2026-10', cardId: 'pam', whyKey: 'askMe.workStyleWhy.sendingSetting',
    duty: "Send replies the way your Sending setting on the Access tab allows: sent, proposed for the owner's approval, or saved as drafts. Never keep every reply as a draft when the setting allows more." },
  { key: 'kelly-sending-2026-10', cardId: 'kelly', packs: ['saas-consulting'], whyKey: 'askMe.workStyleWhy.sendingSetting',
    duty: "Send replies the way your Sending setting on the Access tab allows: sent, proposed for the owner's approval, or saved as drafts. Never keep every reply as a draft when the setting allows more." },
  { key: 'pam-inbox-zero-2026-10', cardId: 'pam', whyKey: 'askMe.workStyleWhy.pamInboxZero',
    duty: "Keep the inbox at zero: give every email an outcome and move it out of the inbox, and never delete an email." },
  // Facts come from the teammate who has them, Michael only when they can't help (owner, 2026-10-03).
  { key: 'kelly-ask-teammates-2026-10', cardId: 'kelly', packs: ['saas-consulting'], whyKey: 'askMe.workStyleWhy.askTeammates',
    duty: "Ask the teammate whose role holds the answer directly, and go to Michael only when they can't help." },
  { key: 'ryan-ask-teammates-2026-10', cardId: 'ryan', packs: ['retail-shop'], whyKey: 'askMe.workStyleWhy.askTeammates',
    duty: "Ask the teammate whose role holds the answer directly, and go to Michael only when they can't help." }
];

export interface WorkStyleOffer {
  /** The newest update in it: names the card. */
  key: string;
  /** Every update this card brings at once, newest first: the ones newer
   *  than the newest the owner already decided (deciding one decides the
   *  older ones too, eng review E1). */
  keys: string[];
  /** Their duties, oldest first, worked into the member's job together. */
  duties: string[];
  /** Their role line sentences, added once to the worked out job
   *  (withUpdateRouting). */
  routing?: string[];
  whyKey: string;
  agentId: string;
  /** "<businessType>/<card id>", for the starter jobs. */
  sourceCard: string;
  goal: string;
  description: string;
  /** The owner's applied change requests, oldest first, reapplied to the new
   *  text in the preview (work-style-change-request.md, eng D7). */
  changes: string[];
  /** No change list to carry over: the card says earlier edits are replaced
   *  (eng D8). Members changed before the list existed can't be told apart. */
  olderEdits: boolean;
}

/** Where an owner's decision is kept: `${key}:${agentId}`. */
export const decisionId = (key: string, agentId: string): string => `${key}:${agentId}`;

/**
 * The offers due now. `cards` maps "<businessType>/<card id>" to the card. A
 * team member matches by the card it was hired from, else (a member started
 * at setup) by its id in this office's own pack. Nothing is offered when its
 * text is already the new text, or the owner already decided.
 */
export function workStyleOffers(
  agents: Array<{ id: string; name?: string; goal?: string; description?: string; sourceCard?: string; isGod?: boolean; isAssistant?: boolean; jobChanges?: Array<{ text: string }> }>,
  cards: Map<string, AgentDefinitionV2>,
  businessType: string | undefined,
  business: { name?: string; city?: string },
  decided: Record<string, unknown> | undefined
): WorkStyleOffer[] {
  const out: WorkStyleOffer[] = [];
  for (const a of agents) {
    if (a.isGod || a.isAssistant) continue;
    const sourceCard = a.sourceCard ?? (businessType ? `${businessType}/${a.id}` : undefined);
    if (!sourceCard) continue;
    const [pack, cardId] = sourceCard.split('/');
    const mine = WORK_STYLE_UPDATES.filter((u) => u.cardId === cardId && (!u.packs || u.packs.includes(pack)));
    const firstDecided = mine.findIndex((u) => decided?.[decisionId(u.key, a.id)]);
    const pending = firstDecided === -1 ? mine : mine.slice(0, firstDecided);
    const update = pending[0];
    const def = cards.get(sourceCard);
    if (!update || !def) continue;
    // Someone hired from the card under another name gets the text with their
    // own name in it, as hiring does (2026-10-03: Erin, hired from Pam's
    // card, was given "Pam runs the business inbox").
    const cardName = teamMemberName(def);
    const name = a.name?.trim() || cardName;
    const goal = swapName(teamMemberGoal(def, business), cardName, name);
    // The lines a hire binding wrote stay: Michael routes by them, and the new
    // default text knows nothing about them (splitBindings).
    const bindings = splitBindings(a.description ?? '').lines;
    const description = bindings.reduce((d, line) => appendOnce(d, line), swapName(teamMemberRole(def), cardName, name));
    if ((a.goal ?? '').trim() === goal.trim()) continue;
    // A duty already in the job is not offered again: a member hired after
    // the update has it, and an edit since (Edit agent, a job change card)
    // only makes the text differ from the card's (2026-12-11: Ryan, hired
    // with the newer text, was offered it after his job gained a line).
    const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();
    const job = flat(a.goal ?? '');
    const duties = pending.map((u) => swapName(u.duty, cardName, name)).filter((d) => !job.includes(flat(d)));
    if (duties.length === 0) continue;
    const changes = (a.jobChanges ?? []).map((c) => c.text).filter(Boolean);
    const routing = pending.flatMap((u) => (u.routing ? [swapName(u.routing, cardName, name)] : [])).reverse();
    out.push({ key: update.key, keys: pending.map((u) => u.key), duties: duties.reverse(), routing, whyKey: update.whyKey, agentId: a.id, sourceCard, goal, description, changes, olderEdits: changes.length === 0 });
  }
  return out;
}

/**
 * The worked out job with each update's role line sentence added once, on
 * the line the analysis wrote or, when it left the role line alone (null),
 * on the member's own (eng review F1, O2). The card shows the result as a
 * marked role line change, and "Use it" saves exactly that.
 */
export function withUpdateRouting<T extends { handles: string | null }>(result: T, ownRoleLine: string, lines: readonly string[] | undefined): T {
  if (!lines?.length) return result;
  const handles = lines.reduce((h, line) => appendOnce(h, line), result.handles ?? ownRoleLine);
  return { ...result, handles };
}
