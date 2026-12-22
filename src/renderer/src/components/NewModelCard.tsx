/**
 * "A newer model is here": Michael's card on Needs you (owner, 2026-12-21:
 * owners won't find a new model by looking in Michael's panel, so a card lists
 * each member with the model they are on and the owner decides).
 *
 * The app makes this card, like the team upgrade card (CliUpdateNotice):
 * nothing goes in tasks.json, so no agent can write it or answer it. Nobody is
 * moved without the owner's click.
 */
import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { NEW_HIRES, newModelsShown, type NewModelOffer, type NewModelsView } from '@shared/newModels';
import { useResolvedGodName } from '@/hooks/useResolvedGodName';
import { useStore } from '@/store/store';
import { notNowNewModels, upgradeModels } from '@/shell/newModels';
import { AgentAvatar } from './AgentAvatar';
import { PixelButton } from './PixelButton';

const keyOf = (o: NewModelOffer): string => `${o.id} ${o.to}`;

export function NewModelCard({ view }: { view: NewModelsView }) {
  const { t, i18n } = useTranslation();
  const godName = useResolvedGodName();
  const agents = useStore((s) => s.agents);
  const state = useStore((s) => s.modelUpgrade);
  // Every row starts ticked; only what the owner unticks is kept here.
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  if (!newModelsShown(view)) return null;

  const { offers, failed } = view;
  // Its line belongs to the rows it was about.
  const upgrade = offers.length ? state : null;
  const checking = upgrade?.phase === 'checking';
  const ticked = offers.filter((o) => !off.has(keyOf(o)));
  const unticked = offers.filter((o) => off.has(keyOf(o)));
  const nameOf = (id: string): string => (id === NEW_HIRES ? t('newModels.newHires') : agents.find((a) => a.id === id)?.name ?? id);
  const models = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(upgrade?.labels ?? []);
  const title = t(offers.length ? 'newModels.title' : 'newModels.switching');
  const toggle = (o: NewModelOffer): void => setOff((was) => {
    const next = new Set(was);
    if (!next.delete(keyOf(o))) next.add(keyOf(o));
    return next;
  });

  return (
    <section aria-label={title} data-askme-id="new-models" style={card}>
      <div style={{ fontSize: 13, fontWeight: 600, lineHeight: '18px', letterSpacing: '-0.01em', color: 'var(--cth-ink)' }}>{title}</div>
      {/* From Michael, like every ask: only Michael speaks to the owner. */}
      <div style={{ marginTop: 6 }}>
        <span style={personChip}><AgentAvatar id={agents.find((a) => a.isGod)?.id} name={godName} size={16} />{godName}</span>
      </div>
      {offers.length > 0 && (
        <ul style={list}>
          {offers.map((o) => (
            <li key={keyOf(o)}>
              <label style={row}>
                <input type="checkbox" checked={!off.has(keyOf(o))} disabled={checking} onChange={() => toggle(o)} />
                <span dir="auto" style={who}>{nameOf(o.id)}</span>
                <span style={{ flexShrink: 0, color: 'var(--cth-ink-2)' }}>{t('newModels.change', { from: o.fromLabel, to: o.toLabel })}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {failed.map((f) => (
        <p key={f.id} role="status" style={{ ...line, color: 'var(--cth-coral-text)' }}>{t('newModels.failed', { name: nameOf(f.id), model: f.label })}</p>
      ))}
      {offers.length > 0 && <p style={{ ...line, color: 'var(--cth-ink-3)' }}>{t('newModels.how')}</p>}
      {/* Always there, so a screen reader hears the line when it fills. */}
      <div role="status" style={upgrade ? { ...line, color: checking ? 'var(--cth-ink-3)' : 'var(--cth-coral-text)' } : undefined}>
        {upgrade && t(`newModels.${upgrade.phase}`, { model: models })}
        {upgrade?.phase === 'refused' && upgrade.others && ` ${t('newModels.untick')}`}
      </div>
      {offers.length > 0 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 12 }}>
          <PixelButton variant="secondary" size="sm" disabled={checking} onClick={() => { void notNowNewModels(offers); }}>{t('newModels.notNow')}</PixelButton>
          <PixelButton variant="primary" size="sm" disabled={checking || ticked.length === 0} onClick={() => { void upgradeModels(ticked, unticked); }}>{t('newModels.upgrade')}</PixelButton>
        </div>
      )}
    </section>
  );
}

const card: CSSProperties = {
  position: 'relative', flexShrink: 0, padding: '13px 14px', borderRadius: 'var(--cth-r-xl)',
  background: 'var(--cth-card)', boxShadow: 'inset 0 0 0 1px var(--cth-line-2), var(--cth-shadow-md)'
};
const personChip: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 9px 0 3px', borderRadius: 'var(--cth-r-pill)',
  background: 'var(--cth-neutral-soft)', fontSize: 11.5, fontWeight: 600, color: 'var(--cth-ink-2)'
};
const list: CSSProperties = { listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 2 };
const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minHeight: 26, fontSize: 12.5, lineHeight: '18px', color: 'var(--cth-ink)' };
const who: CSSProperties = { flex: 1, minWidth: 0, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const line: CSSProperties = { margin: '8px 0 0', fontSize: 12, lineHeight: '17px' };
