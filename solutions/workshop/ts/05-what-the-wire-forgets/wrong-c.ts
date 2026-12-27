/** A change that somebody sends in: everything may be missing, but the id must be there. */
export type Draft<T extends { id: unknown }> = Partial<T> & Pick<T, 'id'>;

/** What is left of a T after JSON.stringify and JSON.parse. */
export type Wire<T> =
  [T] extends [Date] ? string :
  T extends (infer Item)[] ? Wire<Item>[] :
  T extends object ? { [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]: Wire<T[K]> } :
  T;

/** The values that a path needs: Params<'/ships/:ship/crates/:crate'> is { ship: string; crate: string }. */
export type Params<Path extends string> = { [K in Names<Path>]: string };

/** The names behind the colons: 'ship' | 'crate' */
type Names<Path extends string> =
  Path extends `${string}:${infer Rest}`
    ? Rest extends `${infer Name}/${infer More}` ? Name | Names<More> : Rest
    : never;

// The two functions below are right. Only their types depend on yours.

/** Sends a value over the wire and gives back what arrives on the other side. */
export function overTheWire<T>(value: T): Wire<T> {
  return JSON.parse(JSON.stringify(value));
}

/** Puts the values into the path. */
export function fill<Path extends string>(path: Path, params: Params<Path>): string {
  const values = new Map(Object.entries(params));
  return path.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(String(values.get(name))));
}
