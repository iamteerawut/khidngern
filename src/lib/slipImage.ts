import { calcTrip, settle } from "./calc";
import { localeTag } from "./dates";
import { baht } from "./format";
import type { Locale } from "./i18n";
import type { Dict } from "./i18n/en";
import type { Trip } from "./types";

/** Everything the picture says, already formatted. */
export interface SlipImageInput {
  tripName: string;
  dateLabel: string;
  title: string;
  rows: { from: string; to: string; amount: string }[];
  emptyText: string;
  paidTitle: string;
  paid: { from: string; to: string; amount: string }[];
  totalLabel: string;
  total: string;
  brand: string;
}

/** The slip as shown to the group: real names (not "You"), since the picture gets sent to other people. */
export function slipImageInput(trip: Trip, locale: Locale, t: Dict): SlipImageInput {
  const c = calcTrip(trip);
  const name = (id: string) => trip.members.find((m) => m.id === id)?.name ?? "?";
  return {
    tripName: trip.name,
    dateLabel: new Date().toLocaleDateString(localeTag(locale), { day: "numeric", month: "short", year: "numeric" }),
    title: t.settleUp,
    rows: settle(trip.members, c.net).map((x) => ({ from: name(x.from), to: name(x.to), amount: baht(x.amount) })),
    emptyText: trip.payments.length ? t.allSettled : t.nothingToSettle,
    paidTitle: t.paidSection,
    paid: trip.payments.slice().sort((a, b) => a.ts - b.ts).map((p) => ({ from: name(p.from), to: name(p.to), amount: baht(p.amount) })),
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
const INK = "#1c1c1e";
const SOFT = "#636366";
const JADE = "#0e7d57";
const PAPER = "#ffffff";
const BG = "#f2f2f7";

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

function arrow(ctx: Ctx, x: number, cy: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x + 13, cy);
  ctx.moveTo(x + 8, cy - 4.5);
  ctx.lineTo(x + 13, cy);
  ctx.lineTo(x + 8, cy + 4.5);
  ctx.stroke();
}

function leader(ctx: Ctx, x1: number, x2: number, y: number) {
  if (x2 - x1 < 8) return;
  ctx.save();
  ctx.strokeStyle = "#aeb9b4";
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
  ctx.strokeStyle = "#b8c2bd";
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

  // header: trip name and date
  ctx.font = `400 12px ${fonts.mono}`;
  ctx.textBaseline = "alphabetic";
  const dateW = ctx.measureText(input.dateLabel).width;
  if (paint) {
    ctx.fillStyle = SOFT;
    ctx.textAlign = "right";
    ctx.fillText(input.dateLabel, right, y);
    ctx.textAlign = "left";
    ctx.fillText(fit(ctx, input.tripName, inner - dateW - 12), left, y);
  }
  y += 12;
  if (paint) dashed(ctx, y);
  y += 30;

  // title
  ctx.font = `700 20px ${fonts.sans}`;
  if (paint) {
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.fillText(input.title, left, y);
  }
  y += 14;

  const drawRow = (row: { from: string; to: string; amount: string }, opts: { soft?: boolean; check?: boolean }) => {
    const nameFont = `${opts.soft ? 500 : 700} 16px ${fonts.sans}`;
    const amtFont = `600 16px ${fonts.mono}`;
    const indent = opts.check ? 26 : 0;
    ctx.font = nameFont;
    const wFrom = ctx.measureText(row.from).width;
    const wTo = ctx.measureText(row.to).width;
    ctx.font = amtFont;
    const wAmt = ctx.measureText(row.amount).width;
    const namesW = wFrom + 10 + 13 + 10 + wTo;
    const oneLine = indent + namesW + 24 + wAmt <= inner;
    const color = opts.soft ? SOFT : INK;

    const names = (baseline: number) => {
      if (!paint) return;
      ctx.font = nameFont;
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      const room = (inner - indent - 36) / 2;
      const from = fit(ctx, row.from, oneLine ? wFrom : room);
      const to = fit(ctx, row.to, oneLine ? wTo : room);
      let x = left + indent;
      ctx.fillText(from, x, baseline);
      x += ctx.measureText(from).width + 10;
      arrow(ctx, x, baseline - 5, opts.soft ? SOFT : INK);
      x += 13 + 10;
      ctx.fillText(to, x, baseline);
      if (opts.check) {
        ctx.fillStyle = JADE;
        ctx.beginPath();
        ctx.arc(left + 9, baseline - 5, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(left + 5, baseline - 5);
        ctx.lineTo(left + 8, baseline - 2);
        ctx.lineTo(left + 13.5, baseline - 8);
        ctx.stroke();
      }
    };
    const amount = (baseline: number) => {
      if (!paint) return;
      ctx.font = amtFont;
      ctx.fillStyle = color;
      ctx.textAlign = "right";
      ctx.fillText(row.amount, right, baseline);
    };

    y += 28;
    if (oneLine) {
      names(y);
      amount(y);
      if (paint) leader(ctx, left + indent + namesW + 10, right - wAmt - 10, y - 3);
    } else {
      names(y);
      y += 26;
      amount(y);
      if (paint) leader(ctx, left + indent, right - wAmt - 10, y - 3);
    }
    y += 4;
  };

  if (input.rows.length === 0) {
    y += 26;
    ctx.font = `400 15px ${fonts.sans}`;
    if (paint) {
      ctx.fillStyle = SOFT;
      ctx.textAlign = "left";
      ctx.fillText(fit(ctx, input.emptyText, inner), left, y);
    }
    y += 6;
  } else {
    for (const r of input.rows) drawRow(r, {});
  }

  if (input.paid.length > 0) {
    y += 18;
    if (paint) dashed(ctx, y);
    y += 24;
    ctx.font = `500 13px ${fonts.sans}`;
    if (paint) {
      ctx.fillStyle = SOFT;
      ctx.textAlign = "left";
      ctx.fillText(input.paidTitle, left, y);
    }
    y -= 8;
    for (const r of input.paid) drawRow(r, { soft: true, check: true });
  }

  // total
  y += 20;
  if (paint) dashed(ctx, y);
  y += 26;
  if (paint) {
    ctx.font = `400 13px ${fonts.sans}`;
    ctx.fillStyle = SOFT;
    ctx.textAlign = "left";
    ctx.fillText(input.totalLabel, left, y);
    ctx.font = `600 15px ${fonts.mono}`;
    ctx.fillStyle = INK;
    ctx.textAlign = "right";
    ctx.fillText(input.total, right, y);
  }
  return y + 22 + TOOTH; // paper bottom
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

/** The settle-up slip as a PNG, ready to send in a chat. */
export async function renderSlipPng(input: SlipImageInput): Promise<Blob> {
  const fonts = pageFonts();
  await Promise.all([
    document.fonts.load(`700 20px ${fonts.sans}`, "ฟกา฿Aa0"),
    document.fonts.load(`500 16px ${fonts.sans}`, "ฟกา฿Aa0"),
    document.fonts.load(`600 16px ${fonts.mono}`, "฿0123"),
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

  ctx.fillStyle = BG;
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
  ctx.fillStyle = SOFT;
  ctx.textAlign = "center";
  ctx.fillText(input.brand, W / 2, paperBottom + 28);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}
