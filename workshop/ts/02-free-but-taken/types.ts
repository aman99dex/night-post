import type { Berth } from './task.ts';

// Every wrong berth below must be refused by the compiler, and every right one accepted.
// say: These are the three right shapes: { state: 'free' }, { state: 'taken', ship, since } and { state: 'closed', reason }. Berth refuses one of them.
export const right: Berth[] = [
  { state: 'free' },
  { state: 'taken', ship: 'Tern', since: 6 },
  { state: 'closed', reason: 'the crane fell in' },
];

// say: A berth can still be free and have a ship at the same time. The type should not allow that sentence.
// @ts-expect-error
export const ghost: Berth = { state: 'free', ship: 'Tern' };
// say: A berth can still be taken without saying by which ship.
// @ts-expect-error
export const nameless: Berth = { state: 'taken', since: 6 };
// say: A berth can still be taken without saying since when.
// @ts-expect-error
export const timeless: Berth = { state: 'taken', ship: 'Tern' };
// say: A berth can still be closed without a reason.
// @ts-expect-error
export const silent: Berth = { state: 'closed' };
// say: A berth can have any text as its state. Only free, taken and closed exist.
// @ts-expect-error
export const typo: Berth = { state: 'fre' };
