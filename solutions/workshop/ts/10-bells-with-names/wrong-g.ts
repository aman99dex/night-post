type Listener<Values extends unknown[]> = (...values: Values) => void;

/** Bells with names. Whoever is interested listens, and whoever has news rings. */
export class Bells<Events extends { [K in keyof Events]: unknown[] }> {
  // The lists are never changed, only replaced. So a bell that is ringing keeps the list it began with.
  #listeners: { [K in keyof Events]?: Listener<Events[K]>[] } = Object.create(null);

  /** Calls the listener every time the bell rings. Gives back a function that takes exactly this listener away again. */
  on<K extends keyof Events>(name: K, listener: Listener<Events[K]>): () => void {
    const mine: Listener<Events[K]> = (...values) => listener(...values);
    this.#listeners[name] = [...(this.#listeners[name] ?? []), mine];
    return () => { this.#listeners[name] = this.#listeners[name]?.filter(l => l !== mine); };
  }

  /** Like on, but for one time only. */
  once<K extends keyof Events>(name: K, listener: Listener<Events[K]>): () => void {
    let done = false;
    const off = this.on(name, (...values) => {
      if (done) return;
      done = true;
      off();
      listener(...values);
    });
    return off;
  }

  /** Calls all listeners in the order they came. Gives back how many. */
  ring<K extends keyof Events>(name: K, ...values: Events[K]): number {
    const list = this.#listeners[name] ?? [], errors: unknown[] = [];
    for (const listener of list) {
      try { listener(...values); } catch (e) { console.error(e instanceof Error ? e.message : e); }
    }
    if (errors.length) throw new AggregateError(errors, `${errors.length} listeners of ${String(name)} failed`);
    return list.length;
  }
}
