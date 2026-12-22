import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { rulesPhrase, type MemberAsk } from '@shared/memberAsks';
import { useStore } from '@/store/store';
import { AgentAvatar } from './AgentAvatar';
import type { MemberLook } from './askMeFilter';
import { ALWAYS_OPEN, FoldBody, FoldHeader, foldCardClass, foldCardStyle, type FoldControl } from './AskCardFold';
import { GrowingTextarea } from './GrowingTextarea';
import { PixelButton } from './PixelButton';
import { hint } from './fieldText';

/**
 * A member's "may I run this?" held for the owner (docs/designs/
 * member-asks-to-run.md). Plain words first (D1), then the exact command on
 * the card's face (D4), then where it runs. Allow once, Always allow for a
 * shell command inside the member's limits (E1, never outside them: D3), or
 * Don't allow, with the owner's own words if they want.
 */
export function MemberAskCards({ asks, refresh, look, hiddenIds, fold }: {
  asks: MemberAsk[];
  refresh: () => void;
  look?: (agentId: string) => MemberLook | undefined;
  hiddenIds?: ReadonlySet<string>;
  fold?: (id: string) => FoldControl;
}) {
  return <>{asks.map((a) => <AskCard key={a.id} a={a} refresh={refresh} look={look?.(a.agentId)} hide={!!hiddenIds?.has(a.id)} fold={fold?.(a.id) ?? ALWAYS_OPEN} />)}</>;
}

const FACE_MAX = 120;
const mono: CSSProperties = { fontFamily: 'var(--cth-font-mono)', fontSize: 11.5, lineHeight: '16px', color: 'var(--cth-ink-2)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' };
const field: CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '6px 8px', border: 'none', outline: 'none',
  background: 'var(--cth-card)', color: 'var(--cth-ink)', fontFamily: 'var(--cth-font-ui)', fontSize: 12.5, lineHeight: '18px'
};

function AskCard({ a, refresh, look: lk, hide, fold: f }: { a: MemberAsk; refresh: () => void; look?: MemberLook; hide: boolean; fold: FoldControl }) {
  const { t } = useTranslation();
  const agents = useStore((s) => s.agents);
  const name = agents.find((x) => x.id === a.agentId)?.name ?? a.agentId;
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [details, setDetails] = useState(false);
  const title = t(a.tool === 'Bash' ? 'memberAsk.titleRun' : 'memberAsk.titleTool', { name });
  const words = a.plain || a.says;
  const face = a.command.length > FACE_MAX ? `${a.command.slice(0, FACE_MAX)}…` : a.command;
  const always = !a.outside && !!a.rules?.length;

  const decide = async (decision: 'once' | 'always' | 'deny'): Promise<void> => {
    setBusy(true);
    setFailed(false);
    try {
      const res = await window.cth.decideMemberAsk(a.id, decision, decision === 'deny' ? note : undefined);
      if (!res.ok) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
      refresh();
    }
  };

  return (
    <section
      aria-label={lk ? `${title}, ${lk.dept}` : title}
      data-askme-hidden={hide || undefined}
      className={foldCardClass(f.open)}
      style={foldCardStyle(f.open, hide)}
    >
      <FoldHeader open={f.open} toggle={f.toggle} summary={words} title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 600, lineHeight: '17px', color: 'var(--cth-ink)' }}>
          <AgentAvatar id={a.agentId} name={name} size={17} />
          {title}
        </div>
      } />
      <FoldBody open={f.open} pin={f.pin}>
        {a.outside && (
          <div role="alert" style={{ display: 'flex', gap: 6, fontSize: 12, lineHeight: '17px', fontWeight: 600, color: 'var(--cth-coral-text)' }}>
            <span aria-hidden>⚠</span><span>{t('memberAsk.outside', { name })}</span>
          </div>
        )}
        <div style={{ fontSize: 12.5, lineHeight: '18px', color: 'var(--cth-ink)' }} dir="auto">{words}</div>
        {a.risk && <div style={{ fontSize: 12, lineHeight: '17px', color: 'var(--cth-ink-2)' }} dir="auto">{t('memberAsk.risk', { risk: a.risk })}</div>}
        <div style={mono} dir="ltr">{details ? a.command : face}</div>
        {a.similar && (
          <div style={hint}>{t('memberAsk.similar', { name, count: Math.max(1, Math.round((Date.now() - a.similar.at) / 60_000)) })}</div>
        )}
        <div>
          <button type="button" onClick={() => setDetails((v) => !v)} aria-expanded={details}
            style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontSize: 12, fontWeight: 600, color: 'var(--cth-indigo-text)' }}>
            {details ? t('memberAsk.hideDetails') : t('memberAsk.showDetails')}
          </button>
          {details && (
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 10px', marginTop: 6, fontSize: 11.5, lineHeight: '17px', color: 'var(--cth-ink-2)' }}>
              <span style={{ color: 'var(--cth-ink-3)' }}>{t('memberAsk.folder')}</span>
              <span style={{ ...mono, whiteSpace: 'normal' }} dir="ltr">{a.folder ?? a.cwd}</span>
              {a.plain && a.says && (
                <>
                  <span style={{ color: 'var(--cth-ink-3)' }}>{t('memberAsk.claudeSays')}</span>
                  <span dir="auto">{a.says}</span>
                </>
              )}
            </div>
          )}
        </div>
        {declining && (
          <GrowingTextarea className="cth-input" autoFocus value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} dir="auto"
            placeholder={t('memberAsk.why')} aria-label={t('memberAsk.why')} style={field} />
        )}
        {failed && <div role="alert" style={{ fontSize: 11, lineHeight: '15px', color: 'var(--cth-coral-text)' }}>{t('memberAsk.failed')}</div>}
        <div style={{ display: 'flex', gap: 7, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {declining ? (
            <>
              <PixelButton variant="secondary" size="sm" disabled={busy} onClick={() => setDeclining(false)}>{t('memberAsk.cancel')}</PixelButton>
              <PixelButton variant="primary" size="sm" disabled={busy} onClick={() => void decide('deny')}>{t('memberAsk.deny')}</PixelButton>
            </>
          ) : (
            <>
              <PixelButton variant="secondary" size="sm" disabled={busy} onClick={() => setDeclining(true)}>{t('memberAsk.deny')}</PixelButton>
              {always && (
                <PixelButton variant="secondary" size="sm" disabled={busy} onClick={() => void decide('always')}>
                  {t('memberAsk.always', { rules: rulesPhrase(a.rules!) })}
                </PixelButton>
              )}
              <PixelButton variant="primary" size="sm" disabled={busy} onClick={() => void decide('once')}>{t('memberAsk.once')}</PixelButton>
            </>
          )}
        </div>
      </FoldBody>
    </section>
  );
}
