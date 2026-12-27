type Listener = (...values: any[]) => void;

/** Bells with names. Whoever is interested listens, and whoever has news rings. */
export class Bells<Events> {
  #listeners: Record<string, Listener[]> = {};

  /** Calls the listener every time the bell rings. Gives back a function that takes exactly this listener away again. */
  on(name: string, listener: Listener): () => void {
    this.#listeners[name] ??= [];
    this.#listeners[name].push(listener);
    return () => {
      const list = this.#listeners[name];
      list.splice(list.indexOf(listener), 1);
    };
  }

  /** Like on, but for one time only. */
  once(name: string, listener: Listener): () => void {
    const off = this.on(name, (...values) => {
      listener(...values);
      off();
    });
    return off;
  }

  /** Calls all listeners in the order they came. Gives back how many. */
  ring(name: string, ...values: any[]): number {
    const list = this.#listeners[name] ?? [];
    for (const listener of list) listener(...values);
    return list.length;
  }
}
