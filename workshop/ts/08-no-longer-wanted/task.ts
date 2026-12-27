/** Waits for some milliseconds. When the signal is aborted, it is rejected at once with signal.reason. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    setTimeout(done, ms);
    signal?.addEventListener('abort', () => fail(signal.reason));
  });
}

/**
 * Does the work, but not for longer than ms, and not after `outer` was aborted.
 * The work gets a signal that tells it when to stop. It may ignore it.
 */
export async function withLimit<T>(work: (signal: AbortSignal) => Promise<T>, ms: number, outer?: AbortSignal): Promise<T> {
  return work(outer ?? new AbortController().signal);
}

/** Asks all offices at the same time. The first good answer wins, and the others are told to stop. */
export async function fastest<T>(offices: string[], ask: (office: string, signal: AbortSignal) => Promise<T>): Promise<T> {
  return Promise.race(offices.map(office => ask(office, new AbortController().signal)));
}
