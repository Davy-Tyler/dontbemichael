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
 *
 * Also when Claude quit saying it is signed out while its check says otherwise
 * (#869): the words and the fix of a sign in stop (OfficeBreakNotice), since
 * only a fresh sign in or a new key settles it.
 */
export function EngineSetupCard({ status }: { status: EngineSetupStatus | null }) {
  const { t } = useTranslation();
  const godName = useResolvedGodName();
  const [open, setOpen] = useState(false);
  // Kept from when it opened: the fix stays the same while the status moves.
  const [fix, setFix] = useState<'signin' | 'key' | undefined>();
  const [ready, setReady] = useState(false);
  if (!status?.applies || (!status.needed && !open)) return null;

  const done = () => {
    setOpen(false);
    refreshNeedsYou();
  };
  // Michael on another engine: the card speaks for the team members on Claude.
  const again = status.signInAgain ? (status.method === 'apiKey' ? 'key' : 'signin') : undefined;
  const title = status.forTeam ? t('engineSetup.cardTitleTeam') : t('engineSetup.cardTitle', { godName });

  return (
    <>
      <section aria-label={title} style={{
        position: 'relative', flexShrink: 0, padding: '13px 14px', borderRadius: 'var(--cth-r-xl)', background: 'var(--cth-card)',
        boxShadow: 'inset 0 0 0 1px var(--cth-line-2), var(--cth-shadow-md)'
      }}>
        <div style={{ fontSize: 13, fontWeight: 600, lineHeight: '18px', color: 'var(--cth-ink)' }}>{title}</div>
        <div style={{ marginTop: 2, fontSize: 12.5, lineHeight: '18px', color: 'var(--cth-ink-2)' }}>
          {again ? t(again === 'key' ? 'officeStop.keyStopped' : 'officeStop.signIn')
            : status.installed ? t('engineSetup.cardSignedOut') : t('engineSetup.cardNotInstalled')}
        </div>
        <div style={{ marginTop: 10 }}>
          <PixelButton variant="primary" size="sm" onClick={() => { setReady(false); setFix(again); setOpen(true); }}>
            {again ? t(again === 'key' ? 'officeStop.changeKey' : 'officeStop.signInAction') : t('engineSetup.cardAction', { godName })}
          </PixelButton>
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
            : <GetMichaelReady fix={fix} manage={!!fix} provider={status.provider} onReadyChange={(next) => {
                setReady(next);
                if (next && status.provider) restartOfficeForProvider(status.provider);
              }} />}
        </Dialog>
      )}
    </>
  );
}
