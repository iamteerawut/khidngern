import { calcTrip } from "./calc.ts";
import { CATEGORIES } from "./constants.ts";
import { localeTag } from "./dates.ts";
import { baht } from "./format.ts";
import type { Locale } from "./i18n";
import type { Dict } from "./i18n/en.ts";
import { formatRange } from "./trip-dates.ts";
import type { Trip } from "./types.ts";

/** Everything the picture says, already formatted. */
export interface SlipImageInput {
  tripName: string;
  dateLabel: string;
  wentWithLabel: string;
  wentWith: string;
  emptyText: string;
  categories: { category: string; amount: string }[];
  totalLabel: string;
  total: string;
  brand: string;
}

/** The slip as shown to the group: real names (not "You"), since the picture gets sent to other people. */
export function slipImageInput(trip: Trip, locale: Locale, t: Dict): SlipImageInput {
  const c = calcTrip(trip);
  return {
    tripName: trip.name,
    dateLabel: trip.startDate ? formatRange(trip.startDate, trip.endDate, localeTag(locale)) : "",
    wentWithLabel: t.wentWith,
    wentWith: trip.members.map((m) => m.name).join(", "),
    emptyText: t.noItems,
    categories: CATEGORIES.flatMap((k) => {
      const amount = c.byCategory[k.id] ?? 0;
      return amount > 0 ? [{ category: t.categories[k.id], amount: baht(amount) }] : [];
    }),
    totalLabel: t.slipTotal,
    total: baht(c.total),
    brand: t.appName,
  };
}

// Logical size in CSS px; the canvas is drawn at SCALE x so the shared picture is crisp (1080px wide).
const W = 360;
const SCALE = 3;
const MARGIN = 16;
const PAD = 22;
const TOOTH = 8;
function token(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

const PAPER = "#ffffff";
const ink = () => token("--color-ink", "#1c1917");
const soft = () => token("--color-ink-soft", "#57534e");
const mist = () => token("--color-mist", "#fff7ed");
const line = () => token("--color-line", "#fed7aa");

/** The font stacks the page is really using (next/font gives them generated names). */
function pageFonts() {
  const probe = (cls: string) => {
    const el = document.createElement("span");
    el.className = cls;
    document.body.appendChild(el);
    const family = getComputedStyle(el).fontFamily;
    el.remove();
    return family;
  };
  return { sans: probe("font-sans"), mono: probe("font-mono") };
}

type Ctx = CanvasRenderingContext2D;

function fit(ctx: Ctx, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

function wrapNames(ctx: Ctx, text: string, maxWidth: number) {
  const parts = text.split(", ");
  const lines: string[] = [];
  let cur = "";
  for (const part of parts) {
    const next = cur ? `${cur}, ${part}` : part;
    if (!cur || ctx.measureText(next).width <= maxWidth) cur = next;
    else {
      lines.push(cur);
      cur = part;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function leader(ctx: Ctx, x1: number, x2: number, y: number) {
  if (x2 - x1 < 8) return;
  ctx.save();
  ctx.strokeStyle = line();
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.setLineDash([0.1, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function dashed(ctx: Ctx, y: number) {
  ctx.save();
  ctx.strokeStyle = line();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(MARGIN + PAD, y);
  ctx.lineTo(W - MARGIN - PAD, y);
  ctx.stroke();
  ctx.restore();
}

/** Draws the whole picture at `top` and returns where it ended, so the same code measures and paints. */
function layout(ctx: Ctx, input: SlipImageInput, fonts: { sans: string; mono: string }, paperTop: number, paint: boolean): number {
  const left = MARGIN + PAD;
  const right = W - MARGIN - PAD;
  const inner = right - left;
  let y = paperTop + TOOTH + 22;

  ctx.font = `400 12px ${fonts.mono}`;
  ctx.textBaseline = "alphabetic";
  const dateW = input.dateLabel ? ctx.measureText(input.dateLabel).width : 0;
  if (paint) {
    ctx.fillStyle = soft();
    ctx.textAlign = "left";
    ctx.fillText(fit(ctx, input.tripName, input.dateLabel ? inner - dateW - 12 : inner), left, y);
    if (input.dateLabel) {
      ctx.textAlign = "right";
      ctx.fillText(input.dateLabel, right, y);
    }
  }
  y += 12;
  if (paint) dashed(ctx, y);

  if (input.wentWith) {
    y += 24;
    ctx.font = `500 13px ${fonts.sans}`;
    if (paint) {
      ctx.fillStyle = soft();
      ctx.textAlign = "left";
      ctx.fillText(input.wentWithLabel, left, y);
    }
    ctx.font = `700 16px ${fonts.sans}`;
    const nameLines = wrapNames(ctx, input.wentWith, inner);
    for (const line of nameLines) {
      y += 22;
      if (paint) {
        ctx.fillStyle = ink();
        ctx.textAlign = "left";
        ctx.fillText(fit(ctx, line, inner), left, y);
      }
    }
  }

  y += 16;
  if (paint) dashed(ctx, y);

  if (input.categories.length === 0) {
    y += 26;
    ctx.font = `400 15px ${fonts.sans}`;
    if (paint) {
      ctx.fillStyle = soft();
      ctx.textAlign = "left";
      ctx.fillText(fit(ctx, input.emptyText, inner), left, y);
    }
  } else {
    for (const row of input.categories) {
      ctx.font = `500 15px ${fonts.sans}`;
      const wCat = ctx.measureText(row.category).width;
      ctx.font = `600 15px ${fonts.mono}`;
      const wAmt = ctx.measureText(row.amount).width;
      y += 26;
      if (paint) {
        ctx.font = `500 15px ${fonts.sans}`;
        ctx.fillStyle = ink();
        ctx.textAlign = "left";
        ctx.fillText(fit(ctx, row.category, inner - wAmt - 16), left, y);
        ctx.font = `600 15px ${fonts.mono}`;
        ctx.textAlign = "right";
        ctx.fillText(row.amount, right, y);
        leader(ctx, left + Math.min(wCat, inner - wAmt - 16) + 8, right - wAmt - 8, y - 3);
      }
    }
  }

  y += 18;
  if (paint) dashed(ctx, y);
  y += 26;
  if (paint) {
    ctx.font = `400 13px ${fonts.sans}`;
    ctx.fillStyle = soft();
    ctx.textAlign = "left";
    ctx.fillText(input.totalLabel, left, y);
    ctx.font = `600 15px ${fonts.mono}`;
    ctx.fillStyle = ink();
    ctx.textAlign = "right";
    ctx.fillText(input.total, right, y);
  }
  return y + 22 + TOOTH;
}

function paperPath(ctx: Ctx, top: number, bottom: number) {
  const x0 = MARGIN;
  const x1 = W - MARGIN;
  const n = Math.round((x1 - x0) / (TOOTH * 2));
  const tw = (x1 - x0) / n;
  ctx.beginPath();
  ctx.moveTo(x0, top + TOOTH);
  for (let i = 0; i < n; i++) {
    ctx.lineTo(x0 + i * tw + tw / 2, top);
    ctx.lineTo(x0 + (i + 1) * tw, top + TOOTH);
  }
  ctx.lineTo(x1, bottom - TOOTH);
  for (let i = n; i > 0; i--) {
    ctx.lineTo(x0 + i * tw - tw / 2, bottom);
    ctx.lineTo(x0 + (i - 1) * tw, bottom - TOOTH);
  }
  ctx.closePath();
}

/** The trip recap as a PNG, ready to send in a chat. */
export async function renderSlipPng(input: SlipImageInput): Promise<Blob> {
  const fonts = pageFonts();
  await Promise.all([
    document.fonts.load(`700 16px ${fonts.sans}`, "ฟกา฿Aa0"),
    document.fonts.load(`500 15px ${fonts.sans}`, "ฟกา฿Aa0"),
    document.fonts.load(`400 13px ${fonts.sans}`, "ฟกา฿Aa0"),
    document.fonts.load(`600 15px ${fonts.mono}`, "฿0123"),
  ]);

  const paperTop = MARGIN;
  const measure = document.createElement("canvas").getContext("2d")!;
  const paperBottom = layout(measure, input, fonts, paperTop, false);
  const height = Math.ceil(paperBottom + MARGIN + 28);

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);

  ctx.fillStyle = mist();
  ctx.fillRect(0, 0, W, height);

  ctx.save();
  ctx.shadowColor = "rgba(23, 33, 43, 0.14)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  paperPath(ctx, paperTop, paperBottom);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.restore();

  layout(ctx, input, fonts, paperTop, true);

  ctx.font = `500 12px ${fonts.sans}`;
  ctx.fillStyle = soft();
  ctx.textAlign = "center";
  ctx.fillText(input.brand, W / 2, paperBottom + 28);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}
