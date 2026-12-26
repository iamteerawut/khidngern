# Khidngern (คิดเงิน)

Log shared expenses on a trip and see who owes whom. Thai and English UI. It runs in the browser without an account. Owned trips are stored in Cloudflare D1. The browser keeps a local copy so the app still works offline.

- Expenses in any currency (one trip rate per currency, seeded from the market when you create the trip), an optional group fund, and totals by category and by person
- **Unequal splits** by shares, percent or amount, with each person's part shown as you type
- **Trip details:** dates ("Day 3 of 7") and a default currency
- Per expense: optional category and note; the history can be searched and filtered, and a duplicate bill is flagged
- Personal settlement instructions, **PromptPay QR** when available, and manual payment records with Undo
- **Offline and installable (PWA):** works with no signal, including creating a new trip
- "Who am I": pick yourself once per trip to see what *you* owe and pay in one tap
- Faster entry: remembers the last payer and split, reuses recent notes, can stay open to add several in a row
- A printable **report** (save as PDF from the print dialog) and a **JSON trip backup** you can import back; the settle-up receipt as a picture to copy or save
- **Owner code** on this phone: guests can look, not edit or mark paid, until they enter the code
- **Share link**: live view-only updates, QR sharing, stale-write protection and link revocation. Friends see PromptPay QR codes only where you enable them.
- **Private cloud backup** (optional): an encrypted snapshot accessible for 30 days with its recovery code. Restore creates a separate trip.

Built with Next.js (App Router), TypeScript, Tailwind CSS v4 and FontAwesome. The UI and API run together on Cloudflare Workers, with D1 bound on that host.

## Run it

Use Node.js 26. `npm run typecheck` generates Next.js route types first, then runs `tsc`.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint
npm run typecheck
npm test         # unit tests
npm --prefix worker test
```

GitHub Actions runs typecheck, lint, unit tests, the balance check, Worker tests and a production build.

## Structure

```
src/app/               routes: / (trips), /trips/[id], its /summary and /report; globals.css holds the Tailwind theme
src/components/        sheets (add expense, people, top-up, share, pay), page sections, small primitives
src/lib/calc.ts        totals, per-person balances, settle-up (split.ts: who owes what in an unequal split)
src/lib/rates.ts       trip exchange-rate table, market fetch (Frankfurter), migrate + recalculate
src/lib/trip-ops.ts    every change to a trip as a pure function (add an expense, a person, a payment…)
src/lib/expense-form.ts  turns the add-expense form into the stored expense
src/lib/access.ts      owner secret, guest view (no PromptPay), claim, migrate
src/lib/owner-api.ts   owner GET/PUT/DELETE for the full trip in D1
src/lib/trip-api.ts    guest GET/PUT for a view-only trip
src/lib/remote.ts      app client for the guest API
src/lib/owner-remote.ts  app client for the owner API
worker/                Cloudflare API: D1 schema, owner tables, guest share, backups, live updates
custom-worker.ts       one Worker: /api/* plus the OpenNext Next.js app
src/lib/trips-context  local trip cache in React state; owner trips also sync to D1
src/lib/storage/       localStorage cache (trips.ts) and the store helper (persistent.ts)
src/lib/promptpay.ts   PromptPay QR payload and ID validation
src/lib/*.ts           small pure modules, each with tests: trip-dates, duplicates, history-filter, export (CSV), trip-json (backup), expense-defaults, dates, format
src/lib/slipImage.ts   draws the receipt as a PNG
src/lib/i18n/          en.ts is the source of keys; th.ts must match (compile-checked)
src/lib/ui.ts          shared Tailwind class recipes
public/sw.js           service worker
```

Unit tests run on Node's built-in TypeScript support, so files under `src/lib` that they import use `.ts` extensions in their imports.

## Docs

[Offline use and storage](docs/OFFLINE.md) · [PromptPay and payments](docs/PROMPTPAY.md) · [Share and sync](docs/SYNC.md)

## Deploy

The app is one Cloudflare Worker: OpenNext serves the Next.js UI, and the same Worker handles `/api/*` with a D1 binding. Leave `NEXT_PUBLIC_SYNC_URL` empty so the browser calls that same host.

```bash
npm run preview   # local Workers preview after an OpenNext build
npm run deploy    # needs Cloudflare access; do not run this without it
```

Apply D1 migrations from `worker/migrations/` before the first deploy of a schema change. The older `worker/` deploy path remains for the API tests. Do not put the owner code in the share URL.
