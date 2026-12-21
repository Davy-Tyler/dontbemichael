import type { CSSProperties, ReactNode } from 'react';
import { WideButton } from '@/shell/PanelChrome';

/**
 * Folding for the Ask me cards that are not questions: mail approvals,
 * schedule changes and Work style updates (owner, 2026-11-05). They join the
 * board's one open card rule (DESIGN.md 7.8): folded, a card shows its title
 * and a line or two; open, everything. The board owns which card is open; a
 * card only reports clicks, and focus inside its body pins it open, so a newer
 * card arriving never folds it mid edit.
 *
 * A folded card hides its body instead of dropping it, so typed edits and a
 * running review survive folding.
 */
export interface FoldControl {
  open: boolean;
  /** Open it, or fold it when it is open. */
  toggle: () => void;
  /** Keep it open: focus went into its body. */
  pin: () => void;
  /** Open wide (docs/designs/needs-you-card-wide.md, 1A): only the board sets
   *  it, and only for the long kinds; a card draws the button when given it. */
  wide?: FoldWide;
}

/** A long card's Open wide state: its board key, whether it is in the center
 *  now, and the button's action (wide, or back to the side). */
export interface FoldWide { key: string; on: boolean; toggle: () => void }

/** The card frame: the plain card, `line-2` ring and `shadow-md` when open.
 *  Wide, the card fills the center and scrolls as one page (M2). */
export function foldCardStyle(open: boolean, hide: boolean, wide = false): CSSProperties {
  if (wide) {
    return {
      position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 24px', borderRadius: 'var(--cth-r-xl)',
      background: 'var(--cth-card)', boxShadow: 'inset 0 0 0 1px var(--cth-line-2), var(--cth-shadow-lg)',
      display: 'flex', flexDirection: 'column', gap: 8, fontFamily: 'var(--cth-font-ui)'
    };
  }
  return {
    position: 'relative', flexShrink: 0, padding: '12px 14px', borderRadius: 'var(--cth-r-xl)',
    background: 'var(--cth-card)',
    boxShadow: open ? 'inset 0 0 0 1px var(--cth-line-2), var(--cth-shadow-md)' : 'inset 0 0 0 1px var(--cth-line), var(--cth-shadow-sm)',
    display: hide ? 'none' : 'flex', flexDirection: 'column', gap: 8, fontFamily: 'var(--cth-font-ui)'
  };
}

/** The class the board's hover and focus rules read; wide adds the reading
 *  type (global.css, t-read 14 / 22). */
export function foldCardClass(open: boolean, wide = false): string {
  return `${open ? 'cth-askme-card is-open' : 'cth-askme-card'}${wide ? ' cth-askme-wide' : ''}`;
}

/** The button row: wide, pinned to the bottom of the scrolling card (M3). */
export function foldActionsStyle(wide: boolean): CSSProperties {
  return wide
    ? { position: 'sticky', bottom: 0, zIndex: 1, marginTop: 'auto', padding: '10px 0 14px', background: 'var(--cth-card)', boxShadow: '0 -1px 0 var(--cth-line)' }
    : {};
}

/** The wide header's extras (M1): the person and department, and when it was asked. */
export function WideMeta({ who, dept, at }: { who: string; dept?: string; at?: number | string }) {
  const d = at ? new Date(at) : null;
  const time = d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
  return (
    <>
      <span style={{ display: 'inline-flex', alignItems: 'center', height: 22, padding: '0 8px', borderRadius: 'var(--cth-r-pill)', background: 'var(--cth-card-2)', boxShadow: 'inset 0 0 0 1px var(--cth-line)', fontSize: 11.5, fontWeight: 600, color: 'var(--cth-ink-2)', whiteSpace: 'nowrap' }}>
        {dept ? `${who}, ${dept}` : who}
      </span>
      {time && <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--cth-ink-3)', whiteSpace: 'nowrap' }}>{time}</span>}
    </>
  );
}

/** The header that folds and opens the card: the title row, the summary while
 *  folded, and the chevron. Enter and Space work like a click. */
export function FoldHeader({ open, toggle, title, summary, wide }: { open: boolean; toggle: () => void; title: ReactNode; summary: ReactNode; wide?: FoldWide }) {
  // Wide, the header is pinned at the top of the card and does not fold it:
  // the title, then Back to the side (M1).
  if (wide?.on) {
    return (
      <div style={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '14px 0 12px', background: 'var(--cth-card)', boxShadow: '0 1px 0 var(--cth-line)' }}>
        <div className="cth-askme-head" tabIndex={-1} style={{ flex: 1, minWidth: 0, outline: 'none' }}>{title}</div>
        <WideButton size={28} on onToggle={wide.toggle} />
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}
        className="cth-askme-head"
        style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
      >
        {title}
        {!open && (
          <div dir="auto" style={{
            marginTop: 7, fontSize: 12.5, lineHeight: '18px', color: 'var(--cth-ink-2)', overflowWrap: 'anywhere',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
          }}>{summary}</div>
        )}
      </div>
      <span
        aria-hidden="true"
        onClick={toggle}
        className="cth-askme-chevron"
        style={{ flexShrink: 0, marginTop: -3, marginInlineEnd: -5, width: 24, height: 24, display: 'grid', placeItems: 'center', borderRadius: 6, cursor: 'pointer', color: 'var(--cth-ink-3)' }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"
          style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 160ms var(--cth-ease)' }}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
      {wide && <span style={{ flexShrink: 0, marginTop: -4 }}><WideButton size={24} on={false} onToggle={wide.toggle} /></span>}
    </div>
  );
}

/** The body: shown while open, hidden (still mounted) while folded. Focus in it
 *  pins the card open. */
export function FoldBody({ open, pin, children, wide = false }: { open: boolean; pin: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div onFocusCapture={pin} style={{ display: open ? 'flex' : 'none', flexDirection: 'column', gap: 8,
      // Wide: one reading column, at most 720 px across (t-read, DESIGN.md 4.2).
      ...(wide ? { width: '100%', maxWidth: 720, alignSelf: 'center', flex: '1 0 auto', paddingTop: 6 } : {}) }}>
      {children}
    </div>
  );
}

/** Without a board to fold it (no `fold` given), a card stays open. */
export const ALWAYS_OPEN: FoldControl = { open: true, toggle: () => {}, pin: () => {} };
