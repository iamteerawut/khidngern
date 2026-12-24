# Offline use and storage

The app has no server. Everything is stored on the device, so it works with no signal.

## Where data lives

- **Trips** are one `localStorage` entry (`khidngern.trips`), read and written through `src/lib/storage/trips.ts`. Every change is applied to what is stored at that moment, so two open tabs don't overwrite each other, and the screen follows the store.
- If that entry cannot be parsed, the home screen says the data is damaged, offers a download of the raw text, and refuses to overwrite it. A failed save (for example a full device) shows an error instead of pretending the trip was stored.
- **Small settings** (language, "who am I" per trip, "add another" switch) are separate entries.

A trip is text only (tens of KB), so the roughly 5 MB a browser allows per site holds many trips. If the browser's data is cleared, or Safari clears it after about a week without a visit, the trips are gone. Installing to the Home Screen helps, but doesn't guarantee. Download a **JSON trip backup** from trip options and import it on the home screen to restore the same trip, including people, expenses, rates, payments, PromptPay IDs, and the owner code. The printable report is for reading only: use Print or save as PDF. Trips created on this phone become owned by this device; older trips without a code get one on first load.

## Installable app (PWA)

- `src/app/manifest.ts` and the icons (`public/icons`, `src/app/*icon.png`) make the app installable. The home screen has an **Install the app** row until the app is installed: one tap where the browser allows it, otherwise the steps for iPhone (Safari has no install button for web apps) or a pointer to the browser's own menu.
- `public/sw.js` caches the app shell and scripts and keeps a copy of each trip, summary and report page you open, so they open with no signal. A trip created on this phone while offline opens too: the worker builds its page from a saved starter page. Any other page never opened on the device shows a plain "You're offline" screen. Bump `VERSION` in `public/sw.js` to drop old caches. It is registered in production builds only.
