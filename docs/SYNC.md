# Share and sync (Cloudflare Worker + D1)

Owned trips live in D1. The same Worker also holds a **view-only** copy so a share link can open on another phone. Optional private backups are stored separately and never served by a trip link.

- `GET/PUT/DELETE /api/owner/trips/:id` with `Authorization: Bearer <owner code>` reads, replaces, or deletes the full owner trip, including PromptPay IDs. The owner secret itself is not stored.
- The browser keeps a local cache and uploads owned edits when it is online. A conflict shows both copies; there is no automatic merge.

- `GET /api/trips/:id` returns the guest JSON: no owner code, and a PromptPay ID only for people with **Show QR on the shared link** turned on. Anyone with the link can read those IDs.
- `PUT /api/trips/:id` with `Authorization: Bearer <owner code>` creates or replaces that copy. The Worker strips the secret and the other PromptPay IDs before saving.
- The app URL `/trips/:id` is what you send. Opening it on a phone that does not have the trip yet loads the view-only copy.
- After **Copy view-only link**, that phone republishes the trip by itself whenever it changes, and retries when it is back online. A second phone that claimed the trip publishes only after it sends the link too; an update based on an older revision is rejected.
- A visible view-only trip subscribes to `/api/trips/:id/live` over WebSocket. The Worker checks the trip exists, then routes guests to one SQLite-backed `TripLive` Durable Object per trip. Hibernation lets idle connections stay open without an application heartbeat.
- After a successful PUT the Worker sends only `changed`. Guests GET the sanitized snapshot on connection and on each notification. Socket messages never contain trip details or grant write access. A failed notification does not undo a save; reconnecting or reopening the trip catches up.
- Hidden or offline guests disconnect. When upgrades fail, the client checks by HTTP and retries with exponential backoff up to approximately once per minute while visible. An open socket does not require continuous polling.

## Conflicts and revocation

- The first PUT requires `If-None-Match: *`. GET and successful PUT responses expose an ETag (a quoted revision number); subsequent PUT and DELETE requests require that tag in `If-Match`. D1 checks the owner and previous revision in the same write. Missing conditions return 428; stale writes return 412.
- Each phone remembers its last acknowledged revision alongside the public snapshot signature. After a lost acknowledgement, an identical server snapshot can safely supply the missing revision. A differing snapshot, including on a legacy device without a revision, pauses publishing until the owner reviews the copies in Share. Download the shared version before explicitly replacing it. There is no automatic merge. Never use the sanitized copy as your only private backup.
- **Stop sharing** requires confirmation and the current revision. It clears the server payload and keeps a tombstone to prevent stale uploads from recreating the link. Subscribers receive a final notification and close; subsequent reads return 410. Copies already saved by guests cannot be recalled. Share again by creating a separate trip with a new ID and owner code.
- Deleting a shared trip from the owner phone first revokes that link. If the revoke fails, the trip stays on the phone. A view-only copy can still be removed from a guest phone without touching the shared link.

## Private cloud backups

In the owner menu, expand Backup and owner code → Private cloud backup. A manual upload encrypts one snapshot (including private payment details, excluding owner credentials) on the device with AES-GCM. Save the recovery code privately: the decryption key is not sent to the server and there is no reset. Anyone with the code can restore or delete the snapshot from Home. Restore creates a new ID and fresh owner credentials; no existing trip is overwritten. Later edits do not update the backup.

The Worker stores ciphertext, a hashed access token and an expiry in D1. GET/DELETE require the token and return 404 after 30 days. Expired records are cleaned up daily at 04:17 UTC and on new uploads. The plaintext limit is 512,000 UTF-8 bytes. The Worker applies separate per-IP rate limits to backup requests (15/min) and trip writes (60/min); these are not a global spending cap.

The Worker builds the guest copy itself, so deploy it again after changing `guestView` (`src/lib/access.ts`).

## Local verification and rollout

Run `npm test` and `npm --prefix worker test` from the root. The Worker suite builds the API locally and uses Miniflare with temporary D1 storage. `npm run preview` serves the OpenNext UI and the same `/api/*` handlers in the Workers runtime. `next dev` still runs the UI locally; owner writes stay in the browser cache and write queue until `/api` is reachable.

For an existing database, apply `0002_trip_revisions.sql`, `0003_backups.sql`, and `0004_owner_trips.sql` **before** deploying the combined Worker. Existing guest rows start at revision 1. Do not roll back to an unconditional writer after revoking a link. Confirm the `TripLive` export, rate-limit bindings and scheduled cleanup are present. Check the account's [Durable Objects limits and pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and Worker/D1 usage before rollout.

## Deploy

The UI and API are one Cloudflare Worker. `custom-worker.ts` sends `/api/*` to `worker/index.ts` and every other request to the OpenNext handler. D1 is bound as `DB`. The complete schema is in `worker/schema.sql`; numbered migrations live in `worker/migrations/`.

From the repo root, after Cloudflare access is available:

```bash
npx wrangler d1 migrations apply khidngern --remote
npm run deploy
```

Documented production host: `https://khidngern.justforfluke.workers.dev`. D1 database id `87e3267c-efb4-422e-9c96-e234ef74d747`. Leave `NEXT_PUBLIC_SYNC_URL` empty so the browser calls that same host. Do not put the owner code in the share URL.

`npm --prefix worker test` still builds the API Worker for Miniflare. Do not deploy that API-only Worker over the combined app.
