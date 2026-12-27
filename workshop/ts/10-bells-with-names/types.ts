import { Bells } from './task.ts';

// An interface on purpose: it does not fit Record<string, unknown[]>, because it has no index signature.
interface Harbour { arrived: [ship: string, berth: number]; storm: []; left: [ship: string] }
type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
const sure = <T extends true>(): T | void => {};

// say: new Bells<Harbour>() should compile, also when Harbour is an interface. If you wrote Record<string, unknown[]>, see the last hint.
const bells = new Bells<Harbour>();
// say: In bells.on('arrived', (ship, berth) => ...) the compiler should know that ship is a string and berth a number.
bells.on('arrived', (ship, berth) => { sure<Same<typeof ship, string>>(); sure<Same<typeof berth, number>>(); });
// say: once should know the same types as on.
bells.once('arrived', (ship, berth) => { sure<Same<typeof ship, string>>(); sure<Same<typeof berth, number>>(); });
// say: These calls are right and should compile: a listener may ignore values, and the storm has none.
bells.on('arrived', () => {}); bells.ring('arrived', 'Tern', 4); bells.ring('storm');
// say: bells.on('arived', ...) compiles. A bell with a typing mistake is never rung, and nobody finds out why.
// @ts-expect-error
bells.on('arived', () => {});
// say: bells.once('arived', ...) compiles, although there is no such bell.
// @ts-expect-error
bells.once('arived', () => {});
// say: bells.ring('strom') compiles, although there is no such bell.
// @ts-expect-error
bells.ring('strom');
// say: bells.ring('arrived', 'Tern') compiles, but the berth is missing.
// @ts-expect-error
bells.ring('arrived', 'Tern');
// say: bells.ring('arrived', 'Tern', '4') compiles, but a berth is a number.
// @ts-expect-error
bells.ring('arrived', 'Tern', '4');
// say: bells.ring('storm', 'Tern') compiles, but the storm has no values.
// @ts-expect-error
bells.ring('storm', 'Tern');
// say: A listener for 'left' that wants a number as the ship should be refused.
// @ts-expect-error
bells.on('left', (ship: number) => {});
