/** The weight of all crates together, in kilos. */
export function total(weights: number[]): number {
  let sum: any = 0;
  for (const weight in weights) sum += weight;
  return sum;
}
