/**
 * Which members could move to a newer model: Michael's new model card on Needs
 * you (docs/designs/opus-5-6.md, owner 2026-12-21).
 *
 * The model list says what each model follows (`replaces`) and the oldest
 * Claude Code it needs (`minCli`), so editing the online list is enough for the
 * card to appear for any future model. Nothing here changes a model: the owner
 * decides on the card. Pure, so tests can load it.
 */
import type { CatalogModel } from './modelCatalogPayload';
import { isNewer } from './updateState';

/** The row for the model the next hire starts on. No member id has a colon. */
export const NEW_HIRES = ':new-hires';

export interface ModelHolder {
  id: string;
  /** Absent: it follows the new hires model at its next start, so no row. */
  model?: string;
}

/** What main adds to the list and the team (models:context). */
export interface NewModelContext {
  /** Setup is done; no card before it. */
  ready: boolean;
  cliVersion: string | null;
  /** The model the next hire starts on, when it is a Claude one. */
  newHires?: string;
  /** What the owner put off, holder to model. */
  notNow: Record<string, string>;
}

export interface NewModelOffer {
  id: string;
  from: string;
  fromLabel: string;
  to: string;
  toLabel: string;
}

/** What the card shows: who could move, and who could not be restarted yet. */
export interface NewModelsView {
  offers: NewModelOffer[];
  failed: Array<{ id: string; label: string }>;
}

/** Whether the card is on Needs you: one card, one in the count. */
export function newModelsShown(v: NewModelsView | null): v is NewModelsView {
  return !!v && v.offers.length + v.failed.length > 0;
}

/** The label without the window note ("Opus 5.6 · 1M" reads "Opus 5.6"). */
export function shortModelLabel(label: string): string {
  return label.replace(/\s*·.*$/, '').trim() || label;
}

/** Whether this Claude Code runs the model as meant. A version nobody could
 *  read is no: the card waits rather than offer a model that can't run. */
function runsOn(row: CatalogModel, cliVersion: string | null): boolean {
  if (!row.minCli) return true;
  return !!cliVersion && /\d+\.\d+\.\d+/.test(cliVersion) && !isNewer(row.minCli, cliVersion);
}

/** The newest model that follows `model`, or null. A member can be behind by
 *  several (5.5 when 5.6 and 5.7 are out): one another candidate follows is out. */
export function newestAfter(model: string, rows: readonly CatalogModel[], cliVersion: string | null): (CatalogModel & { id: string }) | null {
  const after = rows.filter((r): r is CatalogModel & { id: string } => !!r.id && !!r.replaces?.includes(model) && runsOn(r, cliVersion));
  return after.find((r) => !after.some((o) => o !== r && o.replaces?.includes(r.id))) ?? null;
}

/**
 * One offer per holder with a newer model. `rows` are the models this app
 * version offers. `notNow` is what the owner put off, holder to model: that
 * offer stays off until a model that is still newer comes.
 */
export function newModelOffers(
  holders: readonly ModelHolder[],
  rows: readonly CatalogModel[],
  cliVersion: string | null,
  notNow: Readonly<Record<string, string>> = {}
): NewModelOffer[] {
  return holders.flatMap(({ id, model }) => {
    const to = model ? newestAfter(model, rows, cliVersion) : null;
    if (!model || !to) return [];
    const put = notNow[id];
    // Put off for this model, or for a newer one this Claude Code no longer runs.
    if (put && (put === to.id || rows.some((r) => r.id === put && r.replaces?.includes(to.id)))) return [];
    const from = rows.find((r) => r.id === model)?.label ?? model;
    return [{ id, from: model, fromLabel: shortModelLabel(from), to: to.id, toLabel: shortModelLabel(to.label) }];
  });
}
