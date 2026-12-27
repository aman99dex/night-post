/**
 * Does the work for every item, at most `limit` at the same time.
 * The results have the order of the items. The first failure is the failure of the whole.
 */
export async function mapLimit<T, R>(items: readonly T[], limit: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`limit must be a whole number of at least 1, not ${limit}`);
  const results: R[] = [];
  for (let i = 0; i < items.length; i += limit)
    results.push(...await Promise.all(items.slice(i, i + limit).map((item, k) => work(item, i + k))));
  return results;
}
