import { useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

/**
 * Speak instead of typing in a chat box with Michael (issue 855). The app does
 * no speech to text of its own and never asks for the microphone: on a Mac the
 * button opens the system's own Dictation in the box (main sends the standard
 * Start Dictation command), the same as pressing Fn twice. Windows has voice
 * typing too, but the app can't start it, so the button points to Win+H.
 * Linux has no system dictation, so there is no button.
 *
 *   click ─► box focused (caret kept, or at the end) ─► Mac: Dictation opens
 *                                                    └► Windows: the Win+H line shows for a few seconds
 */
export function DictateButton({ box, style }: { box: () => HTMLTextAreaElement | null | undefined; style?: CSSProperties }) {
  const { t } = useTranslation();
  const platform = window.cth.platform;
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(false), 6000);
    return () => clearTimeout(id);
  }, [hint]);
  if (platform !== 'darwin' && platform !== 'win32') return null;

  const start = (): void => {
    const el = box();
    if (el && document.activeElement !== el) {
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }
    if (platform === 'darwin') void window.cth.startDictation().catch(() => false);
    else setHint(true);
  };

  return (
    <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <button
        type="button"
        // Keep the caret where the owner left it in the box.
        onMouseDown={(e) => e.preventDefault()}
        onClick={start}
        aria-label={t('dictate.start')}
        title={t('dictate.start')}
        style={{
          width: 32, height: 32, padding: 0, border: 'none', borderRadius: 9, background: 'transparent',
          color: 'var(--cth-ink-3)', cursor: 'pointer', display: 'grid', placeItems: 'center', ...style
        }}
      >
        <Icon name="mic" />
      </button>
      {hint && (
        <span role="status" style={{
          position: 'absolute', bottom: '100%', right: 0, marginBottom: 6, whiteSpace: 'nowrap', zIndex: 2,
          padding: '5px 9px', borderRadius: 8, background: 'var(--cth-ink)', color: 'var(--cth-bg)',
          fontFamily: 'var(--cth-font-ui)', fontSize: 12, lineHeight: '16px'
        }}>{t('dictate.windowsHint')}</span>
      )}
    </span>
  );
}
