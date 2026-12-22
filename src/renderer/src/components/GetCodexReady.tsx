import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CODEX_ENGINE_INSTALL_PTY, CODEX_ENGINE_SIGNIN_PTY, engineSetupPhase, engineSetupPhaseOpensOffice, type EngineSetupStatus } from '@shared/engineSetup';
import { providerPreset } from '@shared/agentProvider';
import { Icon } from './Icon';
import { PixelButton } from './PixelButton';
import { ProviderLogo } from './ProviderLogo';
import { PtyTerminalView } from './PtyTerminalView';

const SIGNIN_POLL_MS = 2000;

/** Install Codex and complete its own ChatGPT/API-key sign-in in visible
 *  terminals before the owner opens an office that depends on it. */
export function GetCodexReady({ onReadyChange, onSignInComplete, autoInstall = true, manage = false }: {
  onReadyChange?: (ready: boolean) => void;
  /** A signed-in Codex owner can resume Michael if his office was stopped. */
  onSignInComplete?: () => void;
  /** Onboarding/Needs you install automatically; Settings waits for a click. */
  autoInstall?: boolean;
  /** Show an action to reopen Codex sign-in after setup. */
  manage?: boolean;
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<EngineSetupStatus | undefined>();
  const [statusFailed, setStatusFailed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installFailed, setInstallFailed] = useState(false);
  const [browser, setBrowser] = useState(false);
  const [signInStuck, setSignInStuck] = useState(false);
  const [details, setDetails] = useState(false);
  const reads = useRef(0);
  const inFlight = useRef(false);
  const autoInstalled = useRef(false);
  const signInCompletionReported = useRef(false);
  // A fresh login starts signed out; a Settings re-login can start while
  // already authenticated. Keep the browser visible for the latter until the
  // CLI exits, but let a newly authenticated owner leave the waiting state as
  // soon as `codex login status` reports success.
  const signInStartedSignedIn = useRef(false);

  const read = useCallback(async (): Promise<EngineSetupStatus | undefined> => {
    const mine = ++reads.current;
    try {
      const next = await window.cth.engineSetupStatus('codex');
      if (mine === reads.current) {
        setStatus(next);
        setStatusFailed(false);
      }
      return next;
    } catch {
      if (mine === reads.current) setStatusFailed(true);
      return undefined;
    }
  }, []);

  const reportSignInComplete = useCallback(() => {
    if (signInCompletionReported.current) return;
    signInCompletionReported.current = true;
    onSignInComplete?.();
  }, [onSignInComplete]);

  const install = useCallback(async () => {
    setInstallFailed(false);
    setInstalling(true);
    const result = await window.cth.engineSetupInstall('codex').catch(() => ({ ok: false }));
    if (!result.ok) { setInstalling(false); setInstallFailed(true); return; }
    void read().then((next) => {
      if (next?.installed) { setInstalling(false); setInstallFailed(false); }
    });
  }, [read]);

  const checkSignIn = useCallback(() => {
    signInCompletionReported.current = false;
    void read().then((next) => {
      if (next?.signedIn === true) reportSignInComplete();
    });
  }, [read, reportSignInComplete]);

  const signIn = useCallback(async () => {
    setSignInStuck(false);
    signInCompletionReported.current = false;
    signInStartedSignedIn.current = status?.signedIn === true;
    const result = await window.cth.engineSetupSignIn('codex').catch(() => ({ ok: false }));
    setBrowser(result.ok);
    if (!result.ok) {
      signInStartedSignedIn.current = false;
      setSignInStuck(true);
    }
  }, [status?.signedIn]);

  useEffect(() => {
    void read().then((next) => {
      if (autoInstall && next && next.applies && !next.installed && !autoInstalled.current) {
        autoInstalled.current = true;
        void install();
      }
    });
  }, [autoInstall, read, install]);

  useEffect(() => window.cth.onEngineSetupChanged((event) => {
    if (event.id !== CODEX_ENGINE_INSTALL_PTY && event.id !== CODEX_ENGINE_SIGNIN_PTY) return;
    void read().then((next) => {
      if (!next) return;
      if (event.id === CODEX_ENGINE_INSTALL_PTY) {
        setInstalling(false);
        setInstallFailed(!next.installed);
      } else {
        signInStartedSignedIn.current = false;
        setBrowser(false);
        const stuck = next.signedIn === false;
        setSignInStuck(stuck);
        if (next.signedIn === true) reportSignInComplete();
      }
    });
  }), [read, reportSignInComplete]);

  useEffect(() => {
    if (!browser) return;
    const timer = setInterval(() => {
      if (inFlight.current) return;
      inFlight.current = true;
      void read().then((next) => {
        if (next?.signedIn === true && !signInStartedSignedIn.current) {
          setBrowser(false);
          setSignInStuck(false);
          reportSignInComplete();
        }
      }).finally(() => { inFlight.current = false; });
    }, SIGNIN_POLL_MS);
    return () => clearInterval(timer);
  }, [browser, read, reportSignInComplete]);

  const phase = browser && signInStartedSignedIn.current
    ? 'browser'
    : engineSetupPhase(status, { installing, installFailed, browser, statusFailed });
  const ready = engineSetupPhaseOpensOffice(phase);
  useEffect(() => { onReadyChange?.(ready); }, [ready, onReadyChange]);

  const installTerminal = phase === 'installing' || phase === 'installFailed';
  const signInTerminal = phase === 'browser';
  const terminal = (id: string) => details && (
    <div style={{ marginTop: 8, height: 168, borderRadius: 'var(--cth-r-md)', overflow: 'hidden', boxShadow: 'inset 0 0 0 1px var(--cth-line)' }}>
      <PtyTerminalView key={id} ptyId={id} embedded />
    </div>
  );
  const detailsToggle = (
    <PixelButton variant="ghost" size="sm" onClick={() => setDetails((value) => !value)}>
      {details ? t('engineSetup.hideDetails') : t('engineSetup.showDetails')}
    </PixelButton>
  );
  const codexPath = providerPreset('codex').docsUrl;

  return (
    <div role="group" aria-label={t('engineSetup.codexTitle')} aria-busy={phase === 'checking' || phase === 'installing'} style={{ display: 'flex', flexDirection: 'column', borderRadius: 'var(--cth-r-lg)', boxShadow: 'inset 0 0 0 1px var(--cth-line)' }}>
      <div style={rowStyle}>
        <span style={iconStyle}><ProviderLogo provider="codex" size={18} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={labelStyle}>{t('engineSetup.codex')}</div>
          {phase === 'checking' && <div style={statusStyle}>{t('engineSetup.checking')}</div>}
          {phase === 'checkFailed' && <div role="alert" style={badStatusStyle}>{t('engineSetup.codexCheckFailed')}</div>}
          {phase === 'missing' && <div style={statusStyle}>{t('engineSetup.codexNotFound')}</div>}
          {phase === 'installing' && <div style={statusStyle}>{t('engineSetup.installing')}</div>}
          {phase === 'installFailed' && <div role="alert" style={badStatusStyle}>{t('engineSetup.installFailed')}</div>}
          {phase === 'ready' && <div style={statusStyle}>{t('engineSetup.installed')}</div>}
          {phase === 'signin' && <div style={statusStyle}>{signInStuck ? t('engineSetup.signInStuck') : t('engineSetup.codexSignInWhy')}</div>}
          {phase === 'browser' && <div style={statusStyle}>{t('engineSetup.inBrowser')}</div>}
          {phase === 'unknown' && <div style={statusStyle}>{t('engineSetup.codexUnknown')}</div>}
          <div style={actionStyle}>
            {phase === 'checkFailed' && <PixelButton variant="primary" size="sm" onClick={() => { setStatusFailed(false); void read(); }}>{t('engineSetup.tryAgain')}</PixelButton>}
            {phase === 'missing' && <PixelButton variant="primary" size="sm" onClick={() => { setDetails(false); void install(); }}>{t('engineSetup.install')}</PixelButton>}
            {phase === 'installFailed' && <PixelButton variant="primary" size="sm" onClick={() => { setDetails(false); void install(); }}>{t('engineSetup.tryAgain')}</PixelButton>}
            {phase === 'signin' && <>
              <PixelButton variant="primary" size="sm" onClick={() => void signIn()}>{t('engineSetup.codexSignIn')}</PixelButton>
              <PixelButton variant="secondary" size="sm" onClick={checkSignIn}>{t('engineSetup.tryAgain')}</PixelButton>
            </>}
            {phase === 'browser' && <PixelButton variant="secondary" size="sm" onClick={() => void signIn()}>{t('engineSetup.openBrowserAgain')}</PixelButton>}
            {phase === 'unknown' && <>
              <PixelButton variant="primary" size="sm" onClick={() => { setStatusFailed(false); void read(); }}>{t('engineSetup.tryAgain')}</PixelButton>
              <PixelButton variant="secondary" size="sm" onClick={() => void signIn()}>{t('engineSetup.codexSignIn')}</PixelButton>
            </>}
            {phase === 'ready' && manage && <PixelButton variant="secondary" size="sm" onClick={() => void signIn()}>{t('engineSetup.codexChangeSignIn')}</PixelButton>}
            {(phase === 'installing' || phase === 'installFailed' || phase === 'signin' || phase === 'browser') && detailsToggle}
            {phase === 'installFailed' && codexPath && <PixelButton variant="ghost" size="sm" onClick={() => void window.cth.openExternal(codexPath)}>{t('onboarding.orchestrator.installInstructions')}</PixelButton>}
          </div>
          {installTerminal && terminal(CODEX_ENGINE_INSTALL_PTY)}
          {signInTerminal && terminal(CODEX_ENGINE_SIGNIN_PTY)}
        </div>
      </div>
      <div style={{ borderTop: '1px solid var(--cth-line)' }} />
      <div style={{ ...rowStyle, opacity: status?.installed ? 1 : 0.65 }}>
        <span style={iconStyle}><Icon name={status?.signedIn === true ? 'check' : 'arrow-right'} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={labelStyle}>{t('engineSetup.codexAccount')}</div>
          <div style={statusStyle}>
            {status?.signedIn === true ? t('engineSetup.codexSignedIn')
              : !status?.installed ? t('engineSetup.codexWaitingInstall')
                : browser ? t('engineSetup.inBrowser')
                  : t('engineSetup.codexAccountHelp')}
          </div>
        </div>
      </div>
    </div>
  );
}

const rowStyle: React.CSSProperties = { display: 'flex', gap: 12, alignItems: 'flex-start', padding: 14 };
const iconStyle: React.CSSProperties = { width: 26, height: 26, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: 'var(--cth-r-md)', background: 'var(--cth-neutral-soft)', color: 'var(--cth-ink-2)' };
const labelStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--cth-ink)' };
const statusStyle: React.CSSProperties = { fontSize: 12, lineHeight: '18px', marginTop: 2, color: 'var(--cth-ink-3)' };
const badStatusStyle: React.CSSProperties = { ...statusStyle, color: 'var(--cth-coral-text)' };
const actionStyle: React.CSSProperties = { display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' };
