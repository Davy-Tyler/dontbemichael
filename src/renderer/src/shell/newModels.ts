/**
 * Michael's new model card, behind the scenes: who could move to a newer model,
 * and what Upgrade and Not now do (docs/designs/opus-5-6.md, Part B).
 */
import { NEW_HIRES, newModelOffers, type NewModelContext, type NewModelOffer, type NewModelsView } from '@shared/newModels';
import { inferAgentProvider } from '@shared/agentProvider';
import { catalogRows, refreshModelCatalog } from '../store/config';
import { setMemberModel } from '../store/memberModel';
import { useStore } from '../store/store';
import { refreshNewModels } from './useNeedsYou';

const CONTEXT_EVERY_MS = 60_000;
/** Main keeps the online list for six hours; this only asks main again, so an
 *  office left open for days still hears of a new model. */
const CATALOG_EVERY_MS = 60 * 60_000;

let context: NewModelContext | null = null;
let contextAt = 0;
let catalogAt = Date.now();

async function readContext(force: boolean): Promise<NewModelContext | null> {
  if (force || Date.now() - contextAt >= CONTEXT_EVERY_MS) {
    contextAt = Date.now();
    try { context = (await window.cth.newModelContext?.()) ?? null; } catch { /* keep the last value */ }
  }
  return context;
}

export async function readNewModels(force = false): Promise<NewModelsView> {
  if (Date.now() - catalogAt >= CATALOG_EVERY_MS) {
    catalogAt = Date.now();
    void refreshModelCatalog();
  }
  const ctx = await readContext(force);
  const { agents, modelMoves } = useStore.getState();
  const failed = agents.flatMap((a) => (modelMoves[a.id]?.failed ? [{ id: a.id, label: modelMoves[a.id].label }] : []));
  if (!ctx?.ready) return { offers: [], failed };
  const holders = agents
    .filter((a) => !a.isAssistant && !a.archived && inferAgentProvider(a.command, a.provider) === 'claude')
    .map((a) => ({ id: a.id, model: a.model }));
  return { offers: newModelOffers([...holders, { id: NEW_HIRES, model: ctx.newHires }], catalogRows('claude'), ctx.cliVersion, ctx.notNow), failed };
}

/** Put these offers off until a still newer model comes. */
async function putOff(offers: readonly NewModelOffer[]): Promise<void> {
  if (!offers.length) return;
  const ctx = await readContext(true);
  await window.cth.updateConfig({ newModelsNotNow: { ...(ctx?.notNow ?? {}), ...Object.fromEntries(offers.map((o) => [o.id, o.to])) } });
}

export async function notNowNewModels(offers: readonly NewModelOffer[]): Promise<void> {
  useStore.getState().setModelUpgrade(null);
  await putOff(offers).catch((e) => console.error('[new models] Not now was not saved:', e));
  refreshNewModels();
}

/**
 * Upgrade: test each new model once, then save it for the ticked members, who
 * restart as each is free. If any test fails nobody is changed, and the card
 * says why. Unticked rows are put off, like Not now.
 */
export async function upgradeModels(ticked: readonly NewModelOffer[], unticked: readonly NewModelOffer[]): Promise<void> {
  const { modelUpgrade, setModelUpgrade, setModelMove } = useStore.getState();
  if (modelUpgrade?.phase === 'checking' || !ticked.length) return;
  const targets = [...new Map(ticked.map((o) => [o.to, o.toLabel]))];
  setModelUpgrade({ phase: 'checking', labels: targets.map(([, label]) => label) });
  try {
    const results = await Promise.all(targets.map(async ([id, label]) => ({
      label, result: await Promise.resolve(window.cth.testModel?.(id)).catch(() => undefined) ?? 'unchecked'
    })));
    for (const phase of ['refused', 'unchecked'] as const) {
      const labels = results.filter((r) => r.result === phase).map((r) => r.label);
      if (labels.length) { setModelUpgrade({ phase, labels, others: targets.length > labels.length }); return; }
    }
    for (const o of ticked) {
      if (o.id === NEW_HIRES) {
        // Only while it is still the model the card showed.
        if ((await readContext(true))?.newHires === o.from) await window.cth.updateConfig({ defaultModel: o.to });
      } else if (setMemberModel(o.id, o.to, o.from)) setModelMove(o.id, { to: o.to, label: o.toLabel });
    }
    await putOff(unticked);
    setModelUpgrade(null);
  } catch (e) {
    console.error('[new models] Upgrade failed:', e);
    setModelUpgrade({ phase: 'unsaved', labels: [] });
  } finally {
    await readContext(true);
    refreshNewModels();
  }
}
