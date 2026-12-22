import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useResolvedGodName } from '@/hooks/useResolvedGodName';
import type { EngineSetupStatus } from '@shared/engineSetup';
import { Dialog } from '@/shell/Dialog';
import { refreshNeedsYou } from '@/shell/useNeedsYou';
import { restartOfficeForProvider } from '@/shell/restartStoppedMichael';
import { PixelButton } from './PixelButton';
import { GetMichaelReady } from './GetMichaelReady';
import { GetCodexReady } from './GetCodexReady';

/**
 * Michael can't start yet (docs/designs/get-michael-ready.md): on Ask me while
 * his configured engine is missing or signed out, so an owner who chose Set up
 * later, or whose sign-in went away, is never left with an office that silently
 * does nothing. It opens the same engine-specific setup rows as onboarding.
 */
export function EngineSetupCard({ status }: { status: EngineSetupStatus | null }) {
  const { t } = useTranslation();
  const godName = useResolvedGodName();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  if (!status?.applies || (!status.needed && !open)) return null;

  const done = () => {
    setOpen(false);
    refreshNeedsYou();
  };
  // Michael on another engine: the card speaks for the team members on Claude.
  const title = status.forTeam ? t('engineSetup.cardTitleTeam') : t('engineSetup.cardTitle', { godName });

  return (
    <>
      <section aria-label={title} style={{
        position: 'relative', flexShrink: 0, padding: '13px 14px', borderRadius: 'var(--cth-r-xl)', background: 'var(--cth-card)',
        boxShadow: 'inset 0 0 0 1px var(--cth-line-2), var(--cth-shadow-md)'
      }}>
        <div style={{ fontSize: 13, fontWeight: 600, lineHeight: '18px', color: 'var(--cth-ink)' }}>{title}</div>
        <div style={{ marginTop: 2, fontSize: 12.5, lineHeight: '18px', color: 'var(--cth-ink-2)' }}>
          {status.installed ? t('engineSetup.cardSignedOut') : t('engineSetup.cardNotInstalled')}
        </div>
        <div style={{ marginTop: 10 }}>
          <PixelButton variant="primary" size="sm" onClick={() => setOpen(true)}>{t('engineSetup.cardAction', { godName })}</PixelButton>
        </div>
      </section>
      {open && (
        <Dialog
          title={t('engineSetup.title', { godName })}
          onClose={done}
          footer={<PixelButton variant="primary" size="md" onClick={done}>{ready ? t('engineSetup.done') : t('common.close')}</PixelButton>}
        >
          {status.provider === 'codex'
            ? <GetCodexReady onReadyChange={setReady} onSignInComplete={() => restartOfficeForProvider('codex')} />
            : <GetMichaelReady provider={status.provider} onReadyChange={(next) => {
                setReady(next);
                if (next && status.provider) restartOfficeForProvider(status.provider);
              }} />}
        </Dialog>
      )}
    </>
  );
}
