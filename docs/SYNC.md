# Share and sync (Cloudflare Worker + D1)

Trips still live on the phone first. The Worker holds a **view-only** copy so a share link can open on another phone.

- `GET /api/trips/:id` returns the guest JSON: no owner code, and a PromptPay ID only for people with **Show QR on the shared link** turned on. Anyone with the link can read those IDs.
- `PUT /api/trips/:id` with `Authorization: Bearer <owner code>` creates or replaces that copy. The Worker strips the secret and the other PromptPay IDs before saving.
- The app URL `/trips/:id` is what you send. Opening it on a phone that does not have the trip yet loads the view-only copy.
- After **Copy view-only link**, that phone republishes the trip by itself whenever it changes, and retries when it is back online. A second phone that claimed the trip publishes only after it sends the link too; the server keeps whichever copy arrived last.
- A view-only phone checks for a newer copy when the trip is opened, when the app returns to the screen, and when it reconnects. It shows when its copy was published.

The Worker builds the guest copy itself, so deploy it again after changing `guestView` (`src/lib/access.ts`).

## Deploy the Worker

The handler is `worker/index.ts`. Config lives in `worker/` so `cf` never takes over the Next.js app. D1 is bound as `DB` to a Worker named `khidngern`. The table is in `worker/schema.sql` and `worker/migrations/0001_trips.sql`.

From the repo root:

```bash
npm install --prefix worker
cd worker
cf auth login
cf deploy
cf d1 list
cf d1 migrations apply <DATABASE_ID> --dir migrations
```

`cf deploy` can create the `khidngern` D1 database when the binding has a name and no id. Apply the migration after the first deploy (or after `cf d1 create --name khidngern`).

Live origin: `https://khidngern.justforfluke.workers.dev`. D1 database id `87e3267c-efb4-422e-9c96-e234ef74d747`. Set `NEXT_PUBLIC_SYNC_URL` to that origin (no trailing slash) when building the app. Leave it empty only when the app and the Worker share a host.

Do not run `cf init`, `cf dev`, `cf build`, or `cf deploy` from the Next.js root. Use `npm run worker:deploy` or run those commands inside `worker/`.

The Next.js app can keep running where it is until the UI is served from the same Worker. Do not put the owner code in the share URL.
