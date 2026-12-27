// Small helpers for check.ts. The same file lies in every exercise of this track.
import { writeSync } from 'node:fs';
import { inspect, isDeepStrictEqual } from 'node:util';

// On Windows, output into a pipe is written later, and a program that stops would lose it.
type Pipe = { _handle?: { setBlocking?: (on: boolean) => void } };
(process.stdout as Pipe)._handle?.setBlocking?.(true);

export const look = (value: unknown): string => inspect(value, { depth: 6, compact: true, breakLength: 110, maxArrayLength: 12, maxStringLength: 300 });

/** Say what is wrong and stop. */
export function stop(...lines: string[]): never {
  writeSync(1, lines.join('\n') + '\n');
  process.exit(3); // kit.py knows: everything was said
}
export function need(ok: unknown, ...say: string[]): asserts ok {
  if (!ok) stop(...say);
}
/** Compares the content, like == in Python. */
export function same(got: unknown, want: unknown, call: string, ...why: string[]): void {
  if (!isDeepStrictEqual(got, want)) stop(`${call}\n  gives     ${look(got)}\n  should be ${look(want)}`, ...why);
}

export const pause = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms));
/** Lets everything that is ready run, without waiting for a time. */
export async function settle(rounds = 5): Promise<void> {
  for (let i = 0; i < rounds; i++) await new Promise(done => setImmediate(done));
}
/** The result of a promise, or a message when it takes too long. */
export function within<T>(work: Promise<T>, ms: number, ...say: string[]): Promise<T> {
  const limit = setTimeout(() => stop(...say), ms);
  return work.finally(() => clearTimeout(limit));
}
/** The error of a promise that should be rejected. */
export async function refusal(work: Promise<unknown>, ...say: string[]): Promise<unknown> {
  let value: unknown;
  try { value = await work; } catch (e) { return e; }
  return stop(...say, `It gave ${look(value)}.`);
}

process.on('uncaughtException', e => stop(
  `An error came out of ${(e instanceof Error && /\btask\.ts:\d+/.exec(e.stack ?? '')?.[0]) || 'task.ts'}, and nobody caught it:`,
  `  ${e instanceof Error ? `${e.name}: ${e.message}` : look(e)}`,
));
