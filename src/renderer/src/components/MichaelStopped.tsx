import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '@/store/store';
import { useResolvedGodName } from '@/hooks/useResolvedGodName';
import { Dialog } from '@/shell/Dialog';
import { OpeningCard } from './OpeningCard';
import { PixelButton } from './PixelButton';
import { GetMichaelReady } from './GetMichaelReady';

/**
 * Michael's terminal ended by itself (owner, 2026-10-30: a first time owner's
 * Michael exited at once on an unknown option, and nothing outside his Work
 * tab said so). The floor says he stopped, with the line his terminal printed,
 * until he starts again. The opening's card, in amber, so it reads as the same
 * office telling you what happened.
 *
 * Claude Code that could not be started at all (issue 836: Windows said the
 * command "is not recognized", for a member and background calls at once)
 * gets the same card for any member, in plain words, with the check that can
 * find and fix Claude Code: Start again alone would fail the same way.
 */
export function MichaelStopped({ show }: { show: boolean }) {
  const { t } = useTranslation();
  const godName = useResolvedGodName();
  const all = useStore((s) => s.stopped);
  const agents = useStore((s) => s.agents);
  const michael = Object.values(all).find((m) => m.isMichael);
  const member = michael ? undefined : Object.values(all).find((m) => !m.isMichael && m.cause === 'command-not-found');
  const stopped = michael ?? member;
  // His engine never started at all (missing, signed out, crashed at once):
  // the same card, with the reason main gave (design review, DT5), never
  // "Your office is empty".
  const failed = useStore((s) => s.godStatus === 'failed');
  const startError = useStore((s) => s.godStartError);
  // Start again is under way: the clocking in card takes over.
  const starting = useStore((s) => s.godStatus === 'booting');
  const [checking, setChecking] = useState(false);
  const [ready, setReady] = useState(false);
  if (!show || (!stopped && !failed) || (starting && !member)) return null;
  const name = member ? agents.find((a) => a.id === member.agentId)?.name ?? member.agentId : godName;
  const title = t('office.stopped.title', { name });
  // An engine crash ends on a crash report link, never a reason (#814).
  const crashed = stopped?.cause === 'engine-crash';
  const missing = stopped?.cause === 'command-not-found';
  const line = stopped?.line ?? (failed ? startError ?? undefined : undefined);
  const close = (): void => { setChecking(false); setReady(false); };
  return (
    <>
      <OpeningCard tone="amber" title={title} say={missing ? `${title}. ${t('office.stopped.engineMissing', { name })}` : title}
        line={crashed ? t('office.stopped.engineCrash', { name })
          : missing ? t('office.stopped.engineMissing', { name })
          : line
            ? <span dir="ltr" style={{ fontFamily: 'var(--cth-font-mono)', unicodeBidi: 'isolate' }}>{line}</span>
            : t(stopped ? 'office.stopped.noLine' : 'office.stopped.notStarted', { name })}
        actions={<>
          {missing && <PixelButton variant="primary" size="sm" onClick={() => { setReady(false); setChecking(true); }}>{t('office.stopped.checkClaude')}</PixelButton>}
          {!member && <PixelButton variant={missing ? 'secondary' : 'primary'} size="sm" onClick={() => useStore.getState().requestMichaelStart()}>{t('office.stopped.startAgain')}</PixelButton>}
          {stopped && <PixelButton variant="secondary" size="sm" onClick={() => useStore.getState().openAgentWork(stopped.agentId)}>{t('office.stopped.seeWork')}</PixelButton>}
        </>} />
      {checking && (
        <Dialog
          title={t('engineSetup.title', { godName })}
          onClose={close}
          footer={<PixelButton variant="primary" size="md" onClick={close}>{ready ? t('engineSetup.done') : t('common.close')}</PixelButton>}
        >
          <GetMichaelReady manage onReadyChange={setReady} />
        </Dialog>
      )}
    </>
  );
}
