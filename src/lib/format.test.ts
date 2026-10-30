import assert from "node:assert/strict";
import { test } from "node:test";
import { baht, fmt, initial, pctLabel, readableBg } from "./format.ts";

test("money has two decimals, thousands separators and a leading minus before the baht sign", () => {
  assert.equal(fmt(1234.5), "1,234.50");
  assert.equal(baht(0), "฿0.00");
  assert.equal(baht(-4418.84), "-฿4,418.84");
  assert.equal(baht(0.005), "฿0.01");
});

test("an avatar initial skips Thai vowels written before the consonant", () => {
  assert.equal(initial("เทียนทอง"), "ท");
  assert.equal(initial("ปรเมศวร์"), "ป");
  assert.equal(initial("bow"), "B");
  assert.equal(initial("เ"), "เ", "a lone vowel is better than nothing");
  assert.equal(initial("  "), "?");
});

test("a percent is never shown as 0% for something that exists", () => {
  assert.equal(pctLabel(0), "0%");
  assert.equal(pctLabel(0.4), "<1%");
  assert.equal(pctLabel(91.4), "91%");
});

const luminance = (rgb: string) => {
  const [r, g, b] = (rgb.match(/\d+/g) ?? []).map((v) => { const c = Number(v) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test("an avatar colour is darkened until white text on it has 4.5:1 contrast", () => {
  for (const hex of ["#d8a62b", "#e98a3a", "#4c8ddb", "#f5b63d", "#ffffff"]) {
    assert.ok(1.05 / (luminance(readableBg(hex)) + 0.05) >= 4.5, hex);
  }
  assert.equal(readableBg("#0b1020"), "rgb(11 16 32)", "an already dark colour is left alone");
});
