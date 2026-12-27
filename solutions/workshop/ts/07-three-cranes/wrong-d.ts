/**
 * Does the work for every item, at most `limit` at the same time.
 * The results have the order of the items. The first failure is the failure of the whole.
 */
export async function mapLimit<T, R>(items: readonly T[], limit: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`limit must be a whole number of at least 1, not ${limit}`);
  const results: R[] = [], queue = items.map((item, i) => ({ item, i }));
  let failed = false;
  async function crane(): Promise<void> {
    let one;
    while (!failed && (one = queue.shift()) && one.item) {
      try { results[one.i] = await work(one.item, one.i); } catch (e) { failed = true; throw e; }
    }
  }
  await Promise.all(Array.from({ length: limit }, crane));
  return results;
}
