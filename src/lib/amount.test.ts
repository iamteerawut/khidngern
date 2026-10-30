import assert from "node:assert/strict";
import { test } from "node:test";
import { nextAmount } from "./amount.ts";

const type = (keys: string) => [...keys].reduce(nextAmount, "");

test("digits build up and a leading zero is replaced", () => {
  assert.equal(type("120"), "120");
  assert.equal(type("05"), "5");
});

test("a decimal point starts at 0 and only one is allowed", () => {
  assert.equal(type("."), "0.");
  assert.equal(type("1.5.2"), "1.52");
});

test("at most two decimals and ten characters", () => {
  assert.equal(type("1.239"), "1.23");
  assert.equal(type("123456789012"), "1234567890");
});

test("backspace removes the last character, and is harmless when empty", () => {
  assert.equal(type("12⌫"), "1");
  assert.equal(nextAmount("", "⌫"), "");
});
