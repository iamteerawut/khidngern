---
name: verify-khidngern
description: Drive the Khidngern web app (trip list, people, expenses, and settle-up) in a disposable browser against a local Next.js dev server and capture proof. Use when a change affects those screens and the user path has to be shown working.
---

# Verify Khidngern

Khidngern is a local-first trip expense web app. The primary surface is the browser UI at `/` and `/trips/[id]`. Balances, who owes whom, and trip history stay on the trip page. Trip share is a Cloudflare Worker on the same host and is not part of this harness. Unit tests (`npm test`) do not drive the UI.

Read `features/README.md` before a proof, then follow one feature file. A proof that uses a different entry point from the one the map lists is not a proof of that entry point.

## Launch

From the repo root:

```text
node .cursor/skills/verify-khidngern/scripts/launch.mjs 4173
```

The script runs the local Next binary the same way as `npm run dev -- --hostname 127.0.0.1 --port 4173`. This Next.js allows one `next dev` per checkout. When another is already running, launch does not start a second one and does not stop the existing one. It prints `READY borrowed url=<url> pid=<pid>` and writes `run/<that port>.json` with `"borrowed": true`. Otherwise it prints `READY url=http://127.0.0.1:4173 pid=<pid>` and writes `run/4173.json`. It refuses to start when port 4173 itself is already taken.

Drive only the URL in that READY line. Doctor that port, not 4173, when the line says borrowed.

Ready for clicks means a browser snapshot of that URL shows `New trip` (English). An HTTP 200 alone is only the document shell. The page hides its UI until the locale is known, and an empty trip list shows a pulse with `aria-busy` until `localStorage` has been read.

No database and no seed. `edge.mjs open` uses a fresh profile at `.cursor/skills/verify-khidngern/scratch/edge-profile`, sets `khidngern.locale` to the JSON string `"en"`, and reloads. That profile is empty even when the borrowed server is `http://localhost:3000`. localhost and 127.0.0.1 are different origins. `khidngern.trips` is a JSON array of trips. Do not open the user's normal browser profile.

## Doctor

Run this before driving whenever the page looks wrong. Pass the port from the READY line. It checks that the recorded pid still owns the port and that the document is Khidngern. It does not click anything.

```text
node .cursor/skills/verify-khidngern/scripts/doctor.mjs 3000
```

A healthy run prints `OK url=<url> pid=<pid> port=<port>`. Anything else is `FAIL`. Do not drive a failed instance.

## Drive

The harness is `node .cursor/skills/verify-khidngern/scripts/edge.mjs`. It drives headless Edge over the debugging port. Feature files name this command `edge.mjs`. Match controls by accessible name (`aria-label`, otherwise visible text). There are no snapshot uids.

```text
node .cursor/skills/verify-khidngern/scripts/edge.mjs open http://localhost:3000
node .cursor/skills/verify-khidngern/scripts/edge.mjs click "New trip"
node .cursor/skills/verify-khidngern/scripts/edge.mjs fill "Trip name" "Harbor weekend"
node .cursor/skills/verify-khidngern/scripts/edge.mjs snapshot .cursor/skills/verify-khidngern/artifacts/create-trip/result.aria.txt
node .cursor/skills/verify-khidngern/scripts/edge.mjs screenshot .cursor/skills/verify-khidngern/artifacts/create-trip/result.png
node .cursor/skills/verify-khidngern/scripts/edge.mjs storage .cursor/skills/verify-khidngern/artifacts/create-trip/storage.json
```

`open` takes the READY url, prints `OPEN <url>`, and stays running until Edge exits. Leave that process up. `close` stops Edge, and `open` then returns. `click` and `fill` take the English name from the feature file. `eval` runs a JavaScript expression. A missing control prints `FAIL` and exits 1.

Do not drive a production host. Do not type into a field while a date popover is open unless the feature file says to.

## Evidence

Write proof under `.cursor/skills/verify-khidngern/artifacts/<feature-id>/`. Cleanup must not delete that directory.

Every proof includes the action and the state after it:

- An ARIA snapshot after the user-visible result (`edge.mjs snapshot` to `artifacts/<feature-id>/result.aria.txt`).
- A screenshot of that same screen (`edge.mjs screenshot` to `artifacts/<feature-id>/result.png`).
- For a saved trip, person, or expense, `edge.mjs storage` writes `localStorage["khidngern.trips"]` to `artifacts/<feature-id>/storage.json`. The on-screen toast is not proof of a save.
- The feature id and the entry point from the feature file, in `artifacts/<feature-id>/note.txt`.

Exercise the real buttons and fields. Do not call `createTrip`, `tripsStore.set`, or other app functions from the console. Do not point the browser at the Worker API to fake a trip.

## Cleanup

Close Edge first. Then stop only a server this run started. A borrowed server stays up. Leave `artifacts/` in place.

```text
node .cursor/skills/verify-khidngern/scripts/edge.mjs close
node .cursor/skills/verify-khidngern/scripts/cleanup.mjs
```

`edge.mjs close` stops the Edge pid in `scratch/edge.json`. `cleanup.mjs` with no port reads every `run/*.json`. A file with `"borrowed": true` is not killed. Any other recorded pid is stopped with `taskkill` on that pid. It then deletes `run/` and `scratch/`. It never kills by process name. A port argument stops only that instance file and leaves `scratch/` in place, so close Edge before a port-only cleanup if you also want the profile gone. After cleanup, confirm `artifacts/<feature-id>/` still has the snapshot, screenshot, and storage file.

## Helpers

- `node .cursor/skills/verify-khidngern/scripts/launch.mjs [port]` starts or borrows the dev server and writes `run/<port>.json`.
- `node .cursor/skills/verify-khidngern/scripts/doctor.mjs [port]` checks that instance.
- `node .cursor/skills/verify-khidngern/scripts/edge.mjs` opens, clicks, fills, and captures.
- `node .cursor/skills/verify-khidngern/scripts/cleanup.mjs [port]` stops what this run started and removes run state, not artifacts.

Keep the feature map honest as the UI changes with `/maintain-verification-skill`.
