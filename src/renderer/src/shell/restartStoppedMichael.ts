import { useStore } from '@/store/store';
import type { AgentProvider } from '@shared/agentProvider';

/** Move the saved floor recipes to this provider and restart every live member
 *  on it. Used after an engine switch or after its sign-in becomes ready. */
export function restartOfficeForProvider(provider: AgentProvider): void {
  const now = Date.now();
  const before = useStore.getState();
  before.setOfficeEngineProvider(provider);
  const state = useStore.getState();
  for (const agent of state.agents) {
    if (agent.ptyId && !agent.archived) state.setPendingRestart(agent.id, { at: now, reason: 'engine', now: true });
  }
  const stopped = Object.values(state.stopped).some((member) => member.isMichael);
  if (state.godStatus === 'failed' || stopped) state.requestMichaelStart();
}
