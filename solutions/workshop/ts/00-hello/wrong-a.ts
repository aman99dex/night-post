/** The weight of all crates together, in kilos. */
export function total(weights: number[]): number {
  let sum = 0;
  for (const weight in weights) sum += Number(weight);
  return sum;
}
