import assert from "node:assert/strict";
import { test } from "node:test";
import { crc16, maskPromptPayId, parsePromptPayId, promptPayPayload } from "./promptpay.ts";

/** Independent reader: splits TLV fields and checks lengths and the CRC the way a scanner would. */
function decode(payload: string) {
  const top: Record<string, string> = {};
  for (let i = 0; i < payload.length; ) {
    const tag = payload.slice(i, i + 2), len = Number(payload.slice(i + 2, i + 4));
    assert.ok(Number.isInteger(len), `bad length at ${i}`);
    top[tag] = payload.slice(i + 4, i + 4 + len);
    assert.equal(top[tag].length, len, `field ${tag} truncated`);
    i += 4 + len;
  }
  assert.equal(top["63"], crc16(payload.slice(0, -4)), "CRC matches");
  return top;
}

test("CRC-16/CCITT-FALSE matches the standard check value", () => {
  assert.equal(crc16("123456789"), "29B1");
});

test("mobile number with amount produces a dynamic, single-use code", () => {
  const f = decode(promptPayPayload("0812345678", 970.5));
  assert.equal(f["00"], "01");
  assert.equal(f["01"], "12");
  assert.equal(f["29"], "0016A00000067701011101130066812345678");
  assert.equal(f["53"], "764");
  assert.equal(f["54"], "970.50");
  assert.equal(f["58"], "TH");
});

test("without an amount the code is static", () => {
  const f = decode(promptPayPayload("0812345678"));
  assert.equal(f["01"], "11");
  assert.equal(f["54"], undefined);
});

test("national ID and e-wallet ids use their own tags", () => {
  assert.match(decode(promptPayPayload("1101700230708", 1))["29"], /02131101700230708$/);
  assert.match(decode(promptPayPayload("004999000123456", 1))["29"], /0315004999000123456$/);
});

test("amounts are formatted to the satang with no thousands separator", () => {
  assert.equal(decode(promptPayPayload("0812345678", 1234567.891))["54"], "1234567.89");
  assert.equal(decode(promptPayPayload("0812345678", 0.1 + 0.2))["54"], "0.30");
});

test("parsePromptPayId accepts what people actually type", () => {
  assert.equal(parsePromptPayId("081-234-5678"), "0812345678");
  assert.equal(parsePromptPayId("081 234 5678"), "0812345678");
  assert.equal(parsePromptPayId("+66 81 234 5678"), "0812345678");
  assert.equal(parsePromptPayId("66812345678"), "0812345678");
  assert.equal(parsePromptPayId("1-1017-00230-70-8"), "1101700230708");
  assert.equal(parsePromptPayId("004999000123456"), "004999000123456");
});

test("parsePromptPayId rejects typos", () => {
  assert.equal(parsePromptPayId("08123456"), null);
  assert.equal(parsePromptPayId("1101700230709"), null, "national ID check digit");
  assert.equal(parsePromptPayId("hello"), null);
  assert.equal(parsePromptPayId(""), null);
});

test("masking hides the middle of a number", () => {
  assert.equal(maskPromptPayId("0812345678"), "081-•••-5678");
  assert.equal(maskPromptPayId("1101700230708"), "••••0708");
});

import { formatPromptPayId } from "./promptpay.ts";

test("formatting round-trips through parsing", () => {
  for (const id of ["0812345678", "1101700230708", "004999000123456"]) assert.equal(parsePromptPayId(formatPromptPayId(id)), id);
  assert.equal(formatPromptPayId("0812345678"), "081-234-5678");
});
