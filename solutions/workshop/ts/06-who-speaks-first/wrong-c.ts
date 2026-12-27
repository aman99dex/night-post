/** The order in which each scene in scenes.ts speaks. */
export const orders = {
  a: '1 4 3 2',
  b: '1 3 2',
  c: '1 4 7 2 5 3 6',
  d: '4 1 2 3',
  e: '6 1 2 5 4 3',
  f: '2 3',
};

export type Weigh = (ship: string) => Promise<number>;

/** Weighs all ships at the same time. The list has the order of the names. */
export async function weighAll(ships: string[], weigh: Weigh): Promise<number[]> {
  const started = ships.map(ship => weigh(ship)), kilos: number[] = [];
  for (const one of started) kilos.push(await one);
  return kilos;
}

/** One line for each ship: "Tern: 40", or "Gull: the scale is broken" with the message of the error. */
export function report(ships: string[], weigh: Weigh): Promise<string[]> {
  return Promise.all(ships.map(async ship => {
    try { return `${ship}: ${await weigh(ship)}`; } catch (e) { return `${ship}: ${e instanceof Error ? e.message : e}`; }
  }));
}
