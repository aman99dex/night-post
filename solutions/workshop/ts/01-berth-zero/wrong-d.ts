export type Cargo = string | string[] | { crates: number; of: string } | null;

/** What hangs on the board for a ship. null: the ship stays outside. undefined: nobody has asked yet. */
export function sign(ship: string, berth: number | null | undefined): string {
  if (berth === undefined) return `${ship}: ask again`;
  if (berth === null) return `${ship}: outside`;
  return `${ship}: berth ${berth}`;
}

/** The cargo in a few words. */
export function cargo(load: Cargo): string {
  if (load === null) return 'nothing';
  if (typeof load === 'string') return load || 'nothing';
  if (Array.isArray(load)) return load ? load.join(', ') : 'nothing';
  return load.crates === 0 ? 'nothing' : `${load.crates} x ${load.of}`;
}

/** How many minutes the pilot waits. 15, when the captain has not said anything. */
export function waits(minutes?: number | null): number {
  return minutes ?? 15;
}
