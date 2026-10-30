"use client";

import QRCode from "qrcode";
import { useMemo } from "react";

const QUIET = 4; // modules of white margin; scanners need it

/** Draws a QR code as SVG so it stays sharp at any size and needs no image request. */
export function QrCode({ value, label, size = 232 }: { value: string; label: string; size?: number }) {
  const { path, dim } = useMemo(() => {
    const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
    let d = "";
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
    return { path: d, dim: modules.size + QUIET * 2 };
  }, [value]);

  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${dim} ${dim}`} shapeRendering="crispEdges" data-qr={value}>
      <rect width={dim} height={dim} fill="#fff" />
      <path d={path} fill="#1c1c1e" />
    </svg>
  );
}
