import { useStore } from '@/store/store';
import { cardCentered, dockCentered } from '@/shell/wideCenter';

/** A long Needs you card is wide in the center right now (needs-you-card-wide.md). */
export function useCardCentered(): boolean {
  return useStore((s) => cardCentered(s));
}

/** The 1:1 with Michael is wide in the center right now (shell/wideCenter.ts).
 *  A panel counts as open only where the column shows: the office or a file tab. */
export function useDockCentered(): boolean {
  return useStore((s) => dockCentered({
    dockOpen: s.dockOpen,
    dockWide: s.dockWide,
    dockSideForNow: s.dockSideForNow,
    panelWideOpen: s.panelWide && s.rightColumn === 'person' && !!s.selectedId && (s.floorView === 'office' || s.floorView === 'file'),
    claim: s.centerClaim,
    cardCentered: cardCentered(s)
  }));
}
