/**
 * A team member from the window's list, waiting for one that is briefly out
 * of it. At launch main archives every member whose session is not running
 * yet and the window brings each back as its session starts, so a job update
 * card that works itself out the moment it opens could look a member up in
 * that gap and fail with "gave no answer", logging nothing (2026-12-17).
 * Takes the store, so it tests without the window.
 */

/** How long a card waits for its member before it says it failed. */
export const MEMBER_WAIT_MS = 30_000;

interface ListStore<A> {
  getState(): { agents: A[] };
  subscribe(listener: (state: { agents: A[] }) => void): () => void;
}

export function memberWhenListed<A extends { id: string }>(store: ListStore<A>, id: string, ms = MEMBER_WAIT_MS): Promise<A | undefined> {
  const now = store.getState().agents.find((a) => a.id === id);
  if (now) return Promise.resolve(now);
  return new Promise((resolve) => {
    let done = false;
    let unsubscribe: () => void = () => undefined;
    const finish = (a: A | undefined) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      unsubscribe();
      resolve(a);
    };
    const timer = setTimeout(() => finish(undefined), ms);
    unsubscribe = store.subscribe((s) => {
      const a = s.agents.find((x) => x.id === id);
      if (a) finish(a);
    });
  });
}
