import { groupBy, logged, pluck } from './task.ts';

/** true only when both types are the same. any is the same as nothing but any. */
type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
const sure = <T extends true>(): T | void => {};

type Ship = { name: string; tons: number; sunk: boolean };
declare const ships: Ship[];
declare const fixed: readonly Ship[];

// say: pluck(ships, 'name') should be string[]. The compiler has to know which field was asked for.
const names = pluck(ships, 'name'); sure<Same<typeof names, string[]>>();
// say: pluck(ships, 'tons') should be number[], and not a list of everything that a ship can hold.
const tons = pluck(ships, 'tons'); sure<Same<typeof tons, number[]>>();
// say: pluck(ships, 'colour') compiles, but a ship has no colour. The second parameter must be a name that the items have.
// @ts-expect-error
pluck(ships, 'colour');
// say: pluck refuses a list that is readonly. It only reads, so its parameter can be readonly T[].
pluck(fixed, 'name');

// say: groupBy(ships, s => s.sunk) should be Map<boolean, Ship[]>.
const bySunk = groupBy(ships, s => s.sunk); sure<Same<typeof bySunk, Map<boolean, Ship[]>>>();
// say: groupBy(ships, s => s.name) should be Map<string, Ship[]>.
const byName = groupBy(ships, s => s.name); sure<Same<typeof byName, Map<string, Ship[]>>>();
// say: groupBy(ships, s => s.colour) compiles, but a ship has no colour. The function should know what kind of item it gets.
// @ts-expect-error
groupBy(ships, s => s.colour);
// say: groupBy refuses a list that is readonly. It only reads, so its parameter can be readonly T[].
groupBy(fixed, s => s.name);

const toll = logged((ship: Ship, night: boolean) => ship.tons * (night ? 2 : 1), () => {});
// say: logged should give back a function of the same shape: here (ship: Ship, night: boolean) => number.
sure<Same<Parameters<typeof toll>, [ship: Ship, night: boolean]>>(); sure<Same<ReturnType<typeof toll>, number>>();
// say: The wrapped function was (ship, night). After logged, a call without the second argument still compiles.
// @ts-expect-error
toll(ships[0]);
// say: The wrapped function wants a boolean. After logged, a text is accepted there.
// @ts-expect-error
toll(ships[0], 'yes');
// say: logged should also work for a function without parameters.
const bell = logged(() => 'dong', () => {}); sure<Same<ReturnType<typeof bell>, string>>(); bell();
