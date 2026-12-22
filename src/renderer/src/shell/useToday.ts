import { useSyncExternalStore } from 'react';
import { todayCardShows, todayHasEvents, type BoardState, type PressResult, type TodayGetArgs, type TodayView } from '@shared/todayEvents';
import { selectedAgent, useStore } from '@/store/store';
import { createTodayStore, type TodaySnapshot, type TodayStore } from './todayStore';

export type { TodaySnapshot };

/** The Needs you column, as the read on open sees it (D1). */
function boardState(): BoardState {
  const s = useStore.getState();
  return {
    open: s.rightColumn !== 'closed',
    minimized: s.columnMinimized,
    floorView: s.floorView,
    rightColumn: s.rightColumn,
    personPicked: !!selectedAgent(s)
  };
}

// Built on first use, so loading this module touches no window API.
let store: TodayStore | null = null;
function today(): TodayStore {
  if (!store) {
    store = createTodayStore({
      todayGet: window.cth?.todayGet,
      doc: document,
      onWindowFocus: window.cth?.onTodayWindowFocus,
      board: { state: boardState, subscribe: (cb) => useStore.subscribe(cb) }
    });
  }
  return store;
}

const subscribe = (l: () => void): (() => void) => today().subscribe(l);
const snapshot = (): TodaySnapshot => today().snapshot();

/** Asks main for the view now. `wait` waits for a read it starts (the first one, closing time). */
export function refreshToday(opts: TodayGetArgs = {}): Promise<TodayView | null> {
  return today().refresh(opts);
}

/** The Refresh button and Try again: reads every connected calendar now (D1, E1). */
export function pressToday(): Promise<PressResult> {
  return today().press();
}

export function useToday(): TodaySnapshot {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
/** The snapshot now, outside React (a press handler after its await). */
useToday.peek = snapshot;

/** The Today card has events to show (todayHasEvents). */
export function useTodayHasEvents(): boolean {
  return useSyncExternalStore(subscribe, () => { const s = snapshot(); return todayHasEvents(s.view, s.now); }, () => false);
}

/** The Today card shows events or a failed read (todayCardShows). */
export function useTodayCardShows(): boolean {
  return useSyncExternalStore(subscribe, () => { const s = snapshot(); return todayCardShows(s.view, s.now); }, () => false);
}
