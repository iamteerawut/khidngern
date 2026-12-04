# Khidngern (คิดเงิน)

Log shared expenses on a trip and see who owes whom. Thai and English UI. It runs in the browser with no account and no server: trips are stored on the device.

- Expenses in any currency (one trip rate per currency, seeded from the market when you create the trip), an optional group fund, and totals by category and by person
- **Unequal splits** by shares, percent or amount, with each person's part shown as you type
- **Trip details:** dates ("Day 3 of 7") and a default currency
- Per expense: optional payment method; the history can be searched and filtered, and a duplicate bill is flagged
- A settle-up receipt with the fewest transfers, a **PromptPay QR** for each one, and recorded payments as people pay
- **Offline and installable (PWA):** works with no signal, including creating a new trip
- "Who am I": pick yourself once per trip to see what *you* owe and pay in one tap
- Faster entry: remembers the last payer and split, reuses recent notes, can stay open to add several in a row
- A printable **report** (save as PDF from the print dialog), a CSV export, and a **JSON trip backup** you can import back; a **view-only file** for guests (no owner code, no PromptPay IDs); the settle-up receipt as a picture to copy or save
- **Owner code** on this phone: guests can look, not edit or mark paid, until they enter the code
- **Share link** (optional Cloudflare Worker): publishes a view-only copy; opening the trip URL on another phone loads it

Built with Next.js (App Router), TypeScript, Tailwind CSS v4 and FontAwesome.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint
npm run typecheck
npm test         # unit tests
```

## Structure

```
src/app/               routes: / (trips), /trips/[id], its /summary and /report; globals.css holds the Tailwind theme
src/components/        sheets (add expense, people, top-up, share, pay), page sections, small primitives
src/lib/calc.ts        totals, per-person balances, settle-up (split.ts: who owes what in an unequal split)
src/lib/rates.ts       trip exchange-rate table, market fetch (Frankfurter), migrate + recalculate
src/lib/trip-ops.ts    every change to a trip as a pure function (add an expense, a person, a payment…)
src/lib/expense-form.ts  turns the add-expense form into the stored expense
src/lib/access.ts      owner secret, guest view (no PromptPay), claim, migrate
src/lib/trip-api.ts    Worker GET/PUT for a view-only trip (D1 behind worker/index.ts)
src/lib/remote.ts      app client for that API
worker/                Cloudflare Worker: cf config, D1 schema, GET/PUT /api/trips/:id
src/lib/trips-context  the trips on this device in React state; use-trip.ts is one trip by id
src/lib/storage/       localStorage: the trips (trips.ts), the store helper (persistent.ts)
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

The UI can still be imported in Vercel. Trip share/sync is a Cloudflare Worker + D1; see [Share and sync](docs/SYNC.md). Deploy the Worker from `worker/` (`npm run worker:deploy` after `cf auth login`). Set `NEXT_PUBLIC_SYNC_URL` to the Worker origin when they are on different hosts.
