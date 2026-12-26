const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, if-match, if-none-match",
  "access-control-expose-headers": "ETag",
  "cache-control": "no-store, no-transform",
};

const jsonHeaders = { ...cors, "content-type": "application/json; charset=utf-8" };

export const etag = (revision: number) => '"' + revision + '"';

export function reply(status: number, body?: string, revision?: number) {
  const headers = new Headers(body ? jsonHeaders : cors);
  if (revision !== undefined) headers.set("ETag", etag(revision));
  return new Response(body ?? null, { status, headers });
}

function bytesEqual(left: ArrayBuffer, right: ArrayBuffer): boolean {
  const subtle = crypto.subtle as SubtleCrypto & { timingSafeEqual?: (a: BufferSource, b: BufferSource) => boolean };
  if (typeof subtle.timingSafeEqual === "function") return subtle.timingSafeEqual(left, right);
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export async function hashesEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [left, right] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  return bytesEqual(left, right);
}

export function bearerSecret(request: Request): string | null {
  const raw = request.headers.get("authorization");
  if (!raw) return null;
  const match = raw.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

/** Require a matching If-Match, or If-None-Match: * for a first write. */
export function revisionGate(headers: Headers, current: number | undefined): "ok" | 412 | 428 {
  const match = headers.get("if-match");
  const none = headers.get("if-none-match");
  if (match === null && none === null) return 428;
  if (current !== undefined) return match === etag(current) && none === null ? "ok" : 412;
  return none === "*" && match === null ? "ok" : 412;
}
