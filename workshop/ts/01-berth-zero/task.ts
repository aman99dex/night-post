export type Cargo = string | string[] | { crates: number; of: string } | null;

/** What hangs on the board for a ship. null: the ship stays outside. undefined: nobody has asked yet. */
export function sign(ship: string, berth: number | null | undefined): string {
  if (berth) return `${ship}: berth ${berth}`;
  return `${ship}: outside`;
}

/** The cargo in a few words. */
export function cargo(load: Cargo): string {
  if (typeof load === 'object') return load.join(', ');
  return load;
}

/** How many minutes the pilot waits. 15, when the captain has not said anything. */
export function waits(minutes?: number | null): number {
  return minutes || 15;
}
