export const fmt = (n: number) =>
  (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const baht = (n: number) => (n < 0 ? "-฿" : "฿") + fmt(Math.abs(n));

// Thai vowels written before their consonant: "เทียนทอง" should be avatar "ท", not "เ".
const LEADING_VOWELS = "เแโใไ";

export function initial(name: string) {
  const chars = Array.from(name.trim());
  const first = chars.length > 1 && LEADING_VOWELS.includes(chars[0]) ? chars[1] : chars[0];
  return (first ?? "?").toUpperCase();
}

/** Darken a member colour until white text on it reaches 4.5:1 (also fixes colours saved earlier). */
export function readableBg(hex: string) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (let k = 1; k >= 0.3; k -= 0.025) {
    const c = rgb.map((v) => Math.round(v * k));
    if (1.05 / (lum(c) + 0.05) >= 4.5) return `rgb(${c.join(" ")})`;
  }
  return "#000";
}

/** Whole-number percent, but never "0%" for something that exists. */
export const pctLabel = (pct: number) => (pct > 0 && pct < 1 ? "<1%" : `${Math.round(pct)}%`);
