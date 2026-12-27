/** Waits for some milliseconds. When the signal is aborted, it is rejected at once with signal.reason. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    if (signal?.aborted) return fail(signal.reason);
    const stop = () => { clearTimeout(timer); fail(signal?.reason); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', stop); done(); }, ms);
    signal?.addEventListener('abort', stop, { once: true });
  });
}

/**
 * Does the work, but not for longer than ms, and not after `outer` was aborted.
 * The work gets a signal that tells it when to stop. It may ignore it.
 */
export async function withLimit<T>(work: (signal: AbortSignal) => Promise<T>, ms: number, outer?: AbortSignal): Promise<T> {
  const time = AbortSignal.timeout(ms), signal = outer ? AbortSignal.any([time, outer]) : time;
  signal.throwIfAborted();
  const over = new Promise<never>((_, fail) => signal.addEventListener('abort', () => fail(signal.reason), { once: true }));
  return Promise.race([over, work(signal)]);
}

/** Asks all offices at the same time. The first good answer wins, and the others are told to stop. */
export async function fastest<T>(offices: string[], ask: (office: string, signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  try {
    return await Promise.race(offices.map(office => ask(office, controller.signal)));
  } finally {
    controller.abort();
  }
}
