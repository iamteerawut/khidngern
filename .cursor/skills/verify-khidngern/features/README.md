# Khidngern verification map

This directory is the maintained source for verifying the user-facing behavior of Khidngern. Read the index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch with `node .cursor/skills/verify-khidngern/scripts/launch.mjs 4173`. Drive the URL that command prints. This Next.js allows one dev server per checkout, so the URL may be an already-running server.
- Doctor that port before any click. The command is in `SKILL.md`.
- `edge.mjs open` uses `.cursor/skills/verify-khidngern/scratch/edge-profile` and sets `khidngern.locale` to `"en"`. That profile starts empty.
- The trip list starts empty unless the feature file says otherwise.

## Driving conventions

- Start every recipe from the baseline state unless its preconditions say otherwise.
- Prefer the accessible names in the feature file over CSS selectors or screen coordinates.
- Run browser actions through `edge.mjs`, which is `node .cursor/skills/verify-khidngern/scripts/edge.mjs`. It matches the accessible name. There are no snapshot uids.
- Restore the empty trip list after a mutation by removing `khidngern.trips` in that profile only. Do not remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof includes an ARIA snapshot and a screenshot with the trip name visible.
- A save proof includes `localStorage["khidngern.trips"]` read back after leaving the form.
- Record the feature id and entry point used with every artifact.
- Report an unreachable path with the attempted control and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with edge.mjs` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

## Features

- [Create a trip](./create-trip.md) covers the empty-list button, required dates, and the trip showing on the list after a return home.
- [Add people](./add-people.md) covers the empty-trip prompt and adding a person who then appears on the trip.
- [Add an expense](./add-expense.md) covers logging a shared cost after people exist, and the row that remains after the form closes.
- [Settle up](./settle-up.md) covers the summary transfer for a one-sided expense, and the even state when nobody has spent.
- [Import a trip](./import-trip.md) covers pasting trip JSON onto an empty list and opening the imported trip.
