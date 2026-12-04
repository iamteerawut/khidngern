# Share and sync (Cloudflare Worker + D1)

Trips still live on the phone first. The Worker holds a **view-only** copy so a share link can open on another phone.

- `GET /api/trips/:id` returns the guest JSON (no owner code, no PromptPay IDs).
- `PUT /api/trips/:id` with `Authorization: Bearer <owner code>` creates or replaces that copy. The Worker strips the secret and PromptPay IDs before saving.
- The app URL `/trips/:id` is what you send. Opening it on a phone that does not have the trip yet loads the view-only copy.

## Deploy the Worker

The handler is `worker/index.ts`. It uses the D1 table in `worker/schema.sql`.

1. Sign in with the [Cloudflare CLI](https://developers.cloudflare.com/cf/get-started/) (`npm i -g cf`, then `cf auth login`).
2. Create a D1 database named `khidngern` and apply `worker/schema.sql`.
3. Bind it as `DB` on a Worker named `khidngern` whose entry is `worker/index.ts`.
4. Set `NEXT_PUBLIC_SYNC_URL` to that Worker origin (no trailing slash) when building the app, for example `https://khidngern.<account>.workers.dev`. Leave it empty only when the app and the Worker share a host.

The Next.js app can keep running where it is until the UI is served from the same Worker. Do not put the owner code in the share URL.
