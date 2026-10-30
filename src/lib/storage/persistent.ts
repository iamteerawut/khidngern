export interface Codec<T> {
  parse: (raw: string) => T;
  stringify: (value: T) => string;
}

const json = <T>(): Codec<T> => ({ parse: JSON.parse, stringify: JSON.stringify });

/**
 * A value kept in localStorage. `get` never throws (a missing or broken entry gives `fallback`),
 * and `subscribe` lets React re-render when it changes, here or in another tab.
 */
export function createStore<T>(key: string, fallback: T, codec: Codec<T> = json<T>()) {
  const listeners = new Set<() => void>();
  return {
    get(): T {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : codec.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(value: T) {
      localStorage.setItem(key, codec.stringify(value));
      listeners.forEach((fn) => fn());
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
