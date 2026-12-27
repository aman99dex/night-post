/** One field of every item: pluck(ships, 'name') is the list of names. */
export function pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][] {
  return items.map(item => item[key]);
}

/** The items in groups. keyOf tells to which group an item belongs. */
export function groupBy<T>(items: readonly T[], keyOf: (item: T) => unknown): Map<unknown, T[]> {
  const groups = new Map<unknown, T[]>();
  for (const item of items) {
    const key = keyOf(item), group = groups.get(key);
    if (group) group.push(item); else groups.set(key, [item]);
  }
  return groups;
}

/** The same function again, but every call writes a line like "toll(40, true)" first. */
export function logged<A extends unknown[], R>(fn: (...args: A) => R, write: (line: string) => void): (...args: A) => R {
  return (...args) => {
    write(`${fn.name}(${args.join(', ')})`);
    return fn(...args);
  };
}
