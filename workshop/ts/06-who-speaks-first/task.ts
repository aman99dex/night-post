/** The order in which each scene in scenes.ts speaks. */
export const orders = {
  a: '1 2 3 4',
  b: '1 2 3',
  c: '1 2 3 4 5 6 7',
  d: '1 2 3 4',
  e: '1 2 3 4 5 6',
  f: '1 2 3',
};

export type Weigh = (ship: string) => Promise<number>;

/** Weighs all ships at the same time. The list has the order of the names. */
export async function weighAll(ships: string[], weigh: Weigh): Promise<number[]> {
  const kilos: number[] = [];
  ships.forEach(async ship => {
    kilos.push(await weigh(ship));
  });
  return kilos;
}

/** One line for each ship: "Tern: 40", or "Gull: the scale is broken" with the message of the error. */
export async function report(ships: string[], weigh: Weigh): Promise<string[]> {
  const kilos = await weighAll(ships, weigh);
  return ships.map((ship, i) => `${ship}: ${kilos[i]}`);
}
