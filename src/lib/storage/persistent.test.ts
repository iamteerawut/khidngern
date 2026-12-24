import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "./persistent.ts";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem(key: string) {
      return key in data ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
  };
}

test("a missing entry reads as the fallback and is not marked damaged", () => {
  const storage = memoryStorage();
  const store = createStore("khidngern.trips", [] as string[], undefined, storage);
  assert.deepEqual(store.get(), []);
  assert.equal(store.damaged(), false);
  assert.equal(store.raw(), null);
});

test("broken JSON is reported as damaged and the raw text is kept", () => {
  const storage = memoryStorage({ "khidngern.trips": "{not json" });
  const store = createStore("khidngern.trips", [] as string[], undefined, storage);
  assert.equal(store.damaged(), true);
  assert.equal(store.raw(), "{not json");
  assert.deepEqual(store.get(), []);
});

test("a damaged entry is not overwritten by a later save", () => {
  const storage = memoryStorage({ "khidngern.trips": "{not json" });
  const store = createStore("khidngern.trips", [] as string[], undefined, storage);
  assert.equal(store.set(["new"]), false);
  assert.equal(storage.data["khidngern.trips"], "{not json");
});

test("a quota error is reported and the previous value stays", () => {
  const storage = memoryStorage({ "khidngern.trips": "[]" });
  storage.setItem = () => {
    throw new Error("QuotaExceededError");
  };
  const store = createStore("khidngern.trips", [] as string[], undefined, storage);
  assert.equal(store.set(["x"]), false);
  assert.equal(storage.data["khidngern.trips"], "[]");
});
