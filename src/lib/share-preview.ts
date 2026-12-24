import { parseTripJson } from "./trip-json.ts";
import { tripSyncUrl } from "./remote.ts";

export interface SharePreview {
  title: string;
  description: string;
}

/** Title and description for a shared trip link. Null when the link has no public copy. */
export async function sharePreview(id: string, fetchImpl: typeof fetch = fetch): Promise<SharePreview | null> {
  try {
    const res = await fetchImpl(tripSyncUrl(id), { method: "GET", cache: "no-store", signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return null;
    const parsed = parseTripJson(await res.text());
    if (!parsed.ok || parsed.trip.id !== id || !parsed.trip.name.trim()) return null;
    const name = parsed.trip.name.trim();
    return { title: `${name} · Khidngern`, description: `View-only trip · ${name}` };
  } catch {
    return null;
  }
}
