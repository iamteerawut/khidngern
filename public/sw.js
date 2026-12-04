/* Khidngern service worker: keeps the app usable without signal.
 *
 * - /_next/static/* and icons never change for a given URL: cache first.
 * - Pages: network first (so a new deploy shows up), falling back to the last copy we saw.
 *   The page of a trip created on this phone (announced with a "trip" message) may not be cached yet;
 *   it is built from another trip's saved page with the id swapped, since trip pages draw from local data.
 * - Anything else goes straight to the network and is never cached.
 *
 * Trip data is not handled here: the app keeps it in localStorage.
 * Bump VERSION to drop old caches. PAGES must match the name used in src/lib/offline.ts.
 */
const TRIP_PAGE = /^\/trips\/([0-9a-f-]{36})(\/(?:summary|report))?$/;
const VERSION = "v1";
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== STATIC && key !== PAGES) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

const OFFLINE_PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline</title><body style="font-family:system-ui,sans-serif;background:#fff7ed;color:#1c1917;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">
<main style="padding:24px"><h1 style="font-size:20px">You're offline</h1><p style="color:#57534e">This page hasn't been saved on your phone yet.<br>Reconnect and try again.</p>
<p><button onclick="location.reload()" style="font:inherit;font-weight:700;padding:12px 20px;border:0;border-radius:14px;background:#c2410c;color:#fff">Try again</button></p></main></body></html>`;

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

/** The same kind of page for another trip, with that trip's id replaced by the one asked for. */
async function otherTripPage(cache, request) {
  const want = new URL(request.url).pathname.match(TRIP_PAGE);
  if (!want || !(await cache.match(`/__trip/${want[1]}`))) return null;
  for (const key of await cache.keys()) {
    const have = new URL(key.url).pathname.match(TRIP_PAGE);
    if (!have || have[1] === want[1] || have[2] !== want[2]) continue;
    const res = await cache.match(key);
    if (!res) continue;
    const html = (await res.text()).split(have[1]).join(want[1]);
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
  }
  return null;
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = (await cache.match(request, { ignoreVary: true })) ?? (await otherTripPage(cache, request));
    return hit ?? new Response(OFFLINE_PAGE, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  }
});

// The page asks us to save another page for offline use, together with the scripts and styles it needs.
self.addEventListener("message", (event) => {
  if (event.data?.type === "trip" && typeof event.data.id === "string") {
    event.waitUntil(caches.open(PAGES).then((cache) => cache.put(`/__trip/${event.data.id}`, new Response(""))));
    return;
  }
  if (event.data?.type !== "precache" || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      const assets = await caches.open(STATIC);
      for (const path of event.data.urls) {
        try {
          const res = await fetch(path, { credentials: "same-origin" });
          if (!res.ok) continue;
          const html = await res.clone().text();
          await pages.put(new Request(path), res);
          const found = new Set();
          for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s)<>]+/g)) found.add(m[0]);
          for (const m of html.matchAll(/(?<![\/\w])static\/(?:chunks|css|media)\/[^"'\\\s)<>]+/g)) found.add(`/_next/${m[0]}`);
          await Promise.all([...found].map((u) => assets.match(u).then((hit) => hit ?? assets.add(u)).catch(() => {})));
        } catch {
          /* offline or blocked: skip */
        }
      }
    })(),
  );
});
