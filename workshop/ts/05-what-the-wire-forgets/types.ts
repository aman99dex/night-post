import { fill, overTheWire, type Draft, type Params, type Wire } from './task.ts';

type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
/** Writes a computed type out, so that two ways to build the same thing are the same. */
type Flat<T> = T extends object ? { [K in keyof T]: Flat<T[K]> } : T;
const sure = <T extends true>(): T | void => {};

type Ship = { id: number; name: string; berth: number | null };
// say: Draft<Ship> should be { id: number; name?: string; berth?: number | null }. Everything may be missing, only id must be there.
sure<Same<Flat<Draft<Ship>>, { id: number; name?: string; berth?: number | null }>>();
// say: Draft should be computed from its T. It must also work for a type that is not a ship: { id: string; kilos: number }.
sure<Same<Flat<Draft<{ id: string; kilos: number }>>, { id: string; kilos?: number }>>();

// say: Wire<Date> should be string. JSON has no dates, so a Date leaves as a text and stays one.
sure<Same<Wire<Date>, string>>();
// say: Wire must leave texts, numbers, true, false and null as they are.
sure<Same<Wire<string>, string>>(); sure<Same<Wire<number>, number>>(); sure<Same<Wire<boolean>, boolean>>(); sure<Same<Wire<null>, null>>();
// say: Wire<{ name: string; came: Date }> should be { name: string; came: string }. Look into every field.
sure<Same<Flat<Wire<{ name: string; came: Date }>>, { name: string; came: string }>>();
// say: Wire<{ left: Date | null }> should be { left: string | null }. A union is translated part by part.
sure<Same<Flat<Wire<{ left: Date | null }>>, { left: string | null }>>();
// say: Wire<{ left?: Date }> should be { left?: string }. A field that may be missing may still be missing.
sure<Same<Flat<Wire<{ left?: Date }>>, { left?: string }>>();
// say: Wire<Date[]> should be string[].
sure<Same<Wire<Date[]>, string[]>>();
// say: Wire must go down to every depth: { stops: { at: Date }[] } becomes { stops: { at: string }[] }.
sure<Same<Flat<Wire<{ stops: { at: Date; port: { opened: Date } }[] }>>, { stops: { at: string; port: { opened: string } }[] }>>();
// say: JSON.stringify leaves out a field that holds a function. Wire<{ name: string; ring: () => void }> should be { name: string }, without ring.
sure<Same<Flat<Wire<{ name: string; ring: () => void; call(times: number): string }>>, { name: string }>>();

// say: Params<'/ships/:ship'> should be { ship: string }.
sure<Same<Flat<Params<'/ships/:ship'>>, { ship: string }>>();
// say: Params<'/ships/:ship/crates/:crate'> should be { ship: string; crate: string }.
sure<Same<Flat<Params<'/ships/:ship/crates/:crate'>>, { ship: string; crate: string }>>();
// say: Params<'/ships/:ship/crates'> should be { ship: string }. The name ends at the next slash.
sure<Same<Flat<Params<'/ships/:ship/crates'>>, { ship: string }>>();
// say: A path without names needs no values, so fill('/ships', {}) should compile.
fill('/ships', {});
// say: fill('/ships/:ship', { shp: '7' }) compiles, although the name is written wrongly.
// @ts-expect-error
fill('/ships/:ship', { shp: '7' });

const back = overTheWire({ came: new Date(0) });
// say: After the wire, back.came.getFullYear() still compiles. When it runs, there is only a text.
// @ts-expect-error
back.came.getFullYear();
