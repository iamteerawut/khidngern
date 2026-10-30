/**
 * PromptPay (Thai QR Payment) credit-transfer payloads, EMVCo format.
 * A banking app that scans the resulting QR opens a transfer with the receiver
 * and amount filled in. Nothing here talks to a bank.
 */

const AID = "A000000677010111"; // PromptPay application id

const tlv = (tag: string, value: string) => tag + String(value.length).padStart(2, "0") + value;

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as the spec requires. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function validNationalId(d: string) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(d[12]);
}

/**
 * Normalise what a person typed into the digits we store, or null if it isn't a valid ID.
 * Accepts a mobile number (081-234-5678, +66 81 234 5678), a 13-digit national ID, or a 15-digit e-wallet ID.
 */
export function parsePromptPayId(input: string): string | null {
  const d = input.replace(/[\s-]/g, "");
  const intl = d.match(/^\+?66(\d{9})$/);
  if (intl) return "0" + intl[1];
  if (/^0\d{9}$/.test(d)) return d;
  if (/^\d{13}$/.test(d)) return validNationalId(d) ? d : null;
  if (/^\d{15}$/.test(d)) return d;
  return null;
}

/** Show enough to recognise an ID without spelling it out: 081-•••-5678. */
export function maskPromptPayId(id: string) {
  return id.length === 10 ? `${id.slice(0, 3)}-•••-${id.slice(6)}` : `••••${id.slice(-4)}`;
}

/** Payload for the QR. `id` must come from `parsePromptPayId`. With an amount, the code is single-use. */
export function promptPayPayload(id: string, amount?: number): string {
  const target = id.length === 10 ? tlv("01", "0066" + id.slice(1)) : id.length === 13 ? tlv("02", id) : tlv("03", id);
  const body =
    tlv("00", "01") +
    tlv("01", amount ? "12" : "11") +
    tlv("29", tlv("00", AID) + target) +
    // Same field order as the widely deployed promptpay-qr library, which every Thai banking app accepts.
    tlv("58", "TH") +
    tlv("53", "764") + // THB
    (amount ? tlv("54", amount.toFixed(2)) : "") +
    "6304";
  return body + crc16(body);
}

/** Group digits the way people write them: 081-234-5678, 1-1017-00230-70-8. */
export function formatPromptPayId(id: string) {
  if (id.length === 10) return `${id.slice(0, 3)}-${id.slice(3, 6)}-${id.slice(6)}`;
  if (id.length === 13) return `${id[0]}-${id.slice(1, 5)}-${id.slice(5, 10)}-${id.slice(10, 12)}-${id[12]}`;
  return id;
}
