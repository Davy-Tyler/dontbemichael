import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Agent } from '@/store/store';
import { MiniButton, TriggerCard } from './triggers/ui';

/**
 * The commands the owner said a member may always run (Always allow on a
 * member's ask, docs/designs/member-asks-to-run.md E1), each with Remove.
 * Shown only when there is one.
 */
export function AlwaysAllowedCard({ agent }: { agent: Agent }) {
  const { t } = useTranslation();
  const [rules, setRules] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const read = (): void => { void window.cth.memberAskRules?.(agent.id).then((r) => { if (live) setRules(Array.isArray(r) ? r : []); }).catch(() => { /* keep the last list */ }); };
    read();
    const off = window.cth.onMemberAsksUpdated?.(read);
    return () => { live = false; off?.(); };
  }, [agent.id]);
  if (!rules.length) return null;
  const remove = async (words: string): Promise<void> => {
    setFailed(false);
    try {
      const res = await window.cth.removeMemberAskRule(agent.id, words);
      if (!res.ok) setFailed(true);
      else setRules((r) => r.filter((x) => x !== words));
    } catch { setFailed(true); }
  };
  return (
    <div data-always-allowed-group>
      <TriggerCard title={t('memberAsk.rulesTitle')} blurb={t('memberAsk.rulesInfo')} summary={rules.length}>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {rules.map((r) => (
            <li key={r} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '4px 0', borderTop: '1px solid var(--cth-line)' }}>
              <span style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 12 }} dir="ltr">{r}</span>
              <MiniButton tone="danger" label={`${t('memberAsk.remove')} ${r}`} onClick={() => void remove(r)}>{t('memberAsk.remove')}</MiniButton>
            </li>
          ))}
        </ul>
        {failed && <div role="alert" style={{ fontSize: 12, color: 'var(--cth-coral-text)' }}>{t('memberAsk.failed')}</div>}
      </TriggerCard>
    </div>
  );
}
