// The book of the harbour. The real one is a database, so every question takes a moment and can fail.
export type Crate = { label: string; kilos: number };

export interface Book {
  /** Writes the crate down and gives back its number: 1, 2, 3 and so on. */
  add(crate: Crate): Promise<number>;
  /** The crate with this number, or undefined. */
  get(id: number): Promise<Crate | undefined>;
}
