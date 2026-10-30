import assert from "node:assert/strict";
import { test } from "node:test";
import { withoutTrip, withTrip } from "./trips.ts";
import { newTrip } from "../trip-ops.ts";

const a = newTrip({ name: "A" }, "a", 1);
const b = newTrip({ name: "B" }, "b", 2);

test("a new trip goes first, and a saved one is replaced where it is", () => {
  assert.deepEqual(withTrip([a], b).map((t) => t.id), ["b", "a"]);
  const renamed = { ...a, name: "A2" };
  assert.deepEqual(withTrip([b, a], renamed).map((t) => t.name), ["B", "A2"]);
});

test("a trip is removed by id", () => {
  assert.deepEqual(withoutTrip([a, b], "a").map((t) => t.id), ["b"]);
  assert.equal(withoutTrip([a], "missing").length, 1);
});
