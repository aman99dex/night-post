/**
 * Does the work for every item, at most `limit` at the same time.
 * The results have the order of the items. The first failure is the failure of the whole.
 */
export async function mapLimit<T, R>(items: readonly T[], limit: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0, failed = false;

  async function crane(): Promise<void> {
    while (next < items.length && !failed) {
      const i = next++;
      try { results[i] = await work(items[i], i); } catch (e) { failed = true; throw e; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, crane));
  return results;
}
