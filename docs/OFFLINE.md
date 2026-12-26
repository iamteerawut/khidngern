# Offline use and storage

Owned trips live in Cloudflare D1. The browser keeps a local copy so the app still opens and can record edits with no signal.

## Where data lives

- **Cloud:** every owned trip is stored in D1 as people, expenses, fund entries, payments, and rates. The owner secret is not stored. Guest copies are a separate view-only projection.
- **This device:** `localStorage` key `khidngern.trips` is the cache the screen reads, through `src/lib/storage/trips.ts`. Every change is applied to what is stored at that moment, so two open tabs don't overwrite each other.
- If that entry cannot be parsed, the home screen says the data is damaged, offers a download of the raw text, and refuses to overwrite it. A failed save (for example a full device) shows an error instead of pretending the trip was stored.
- **Small settings** (language, "who am I" per trip, "add another" switch) stay on this device.

A trip is text only (tens of KB), so the local cache holds many trips. When the phone is online, owned edits upload to D1. If the cloud copy and this phone disagree, the app stops and shows both copies. There is no automatic merge.

A JSON trip backup still restores the same trip, including people, expenses, rates, payments, PromptPay IDs, and the owner code. An owner import is then uploaded to D1. A guest copy is not uploaded as an owner trip. After a cleared browser, open `/trips/:id` and enter the owner code to load the cloud trip.

## Installable app (PWA)

- `src/app/manifest.ts` and the icons (`public/icons`, `src/app/*icon.png`) make the app installable. The home screen has an **Install the app** row until the app is installed: one tap where the browser allows it, otherwise the steps for iPhone (Safari has no install button for web apps) or a pointer to the browser's own menu.
- `public/sw.js` caches the app shell and scripts and keeps a copy of each trip, summary and report page you open, so they open with no signal. A trip created on this phone while offline opens too: the worker builds its page from a saved starter page. Any other page never opened on the device shows a plain "You're offline" screen. Bump `VERSION` in `public/sw.js` to drop old caches. It is registered in production builds only.
