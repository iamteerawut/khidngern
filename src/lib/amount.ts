/** One keypress on the amount pad: digits, ".", or "⌫". Keeps at most 10 characters and 2 decimals. */
export function nextAmount(amount: string, key: string) {
  if (key === "⌫") return amount.slice(0, -1);
  if (key === ".") return amount.includes(".") ? amount : `${amount || "0"}.`;
  if (amount.includes(".") && amount.split(".")[1].length >= 2) return amount;
  if (amount.length >= 10) return amount;
  return amount === "0" ? key : amount + key;
}
