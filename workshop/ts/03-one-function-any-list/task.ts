/** One field of every item: pluck(ships, 'name') is the list of names. */
export function pluck(items: any[], key: string): any[] {
  return items.map(item => item[key]);
}

/** The items in groups. keyOf tells to which group an item belongs. */
export function groupBy(items: any[], keyOf: (item: any) => any): Map<any, any[]> {
  const groups = new Map<any, any[]>();
  for (const item of items) {
    const key = keyOf(item), group = groups.get(key);
    if (group) group.push(item); else groups.set(key, [item]);
  }
  return groups;
}

/** The same function again, but every call writes a line like "toll(40, true)" first. */
export function logged(fn: (...args: any[]) => any, write: (line: string) => void): (...args: any[]) => any {
  return (...args) => {
    write(`${fn.name}(${args.join(', ')})`);
    return fn(...args);
  };
}
