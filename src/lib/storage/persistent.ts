export interface Codec<T> {
  parse: (raw: string) => T;
  stringify: (value: T) => string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const json = <T>(): Codec<T> => ({ parse: JSON.parse, stringify: JSON.stringify });

/**
 * A value kept in localStorage. `get` never throws (a missing or broken entry gives `fallback`).
 * A broken entry is `damaged`: `set` refuses to overwrite it, so a later save cannot wipe the raw text.
 * `subscribe` lets React re-render when it changes, here or in another tab.
 */
export function createStore<T>(key: string, fallback: T, codec: Codec<T> = json<T>(), storage?: StorageLike) {
  const listeners = new Set<() => void>();
  const backend = () => storage ?? localStorage;

  const read = () => {
    try {
      const raw = backend().getItem(key);
      if (raw === null) return { raw, value: fallback, damaged: false };
      return { raw, value: codec.parse(raw), damaged: false };
    } catch {
      let raw: string | null = null;
      try {
        raw = backend().getItem(key);
      } catch {
        raw = null;
      }
      return { raw, value: fallback, damaged: raw !== null };
    }
  };

  return {
    get(): T {
      return read().value;
    },
    damaged() {
      return read().damaged;
    },
    raw() {
      return read().raw;
    },
    set(value: T) {
      if (read().damaged) return false;
      try {
        backend().setItem(key, codec.stringify(value));
      } catch {
        return false;
      }
      listeners.forEach((fn) => fn());
      return true;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
  };
}
