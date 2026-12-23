# Add people

Add people puts the friends who share a trip onto that trip so expenses can name a payer.

## Sub-features

- `people-open` opens the people form from a trip that has nobody yet.
- `people-add` stores a person and shows them on the trip.

## How to get to it (user POV)

- On a trip with nobody, choose `Add people`.
- After someone is already on the trip, choose the people row at the bottom of the balance card (avatars and `1 person`, accessible name `People: 1 person`).

## Driving it with edge.mjs

Preconditions:

- A trip named `Harbor weekend` exists and is open. Create it with [create-trip](./create-trip.md) if the list is empty.
- The doctor prints `OK`.
- The trip has no person named `Mali`.

- **Open people from the empty state.** `edge.mjs click "Add people"`. A dialog named `People` appears with a textbox named `Name`.
- **Add Mali.** `edge.mjs fill "Name" "Mali"`, then `edge.mjs click "Add"`. The dialog lists `Mali`. The textbox is empty again.
- **Close.** `edge.mjs click "Close"`. The trip page shows a row reading `1 person`.
- **Dismiss the identity prompt.** If a section named `Which one are you?` is showing, `edge.mjs click "Not now"`. The section is gone. This is not the people-add proof.
- **Confirm persistence.** `edge.mjs storage` to `artifacts/add-people/storage.json`. The JSON for `Harbor weekend` includes a member named `Mali`.
- **Second entry.** `edge.mjs click "People"`. The same dialog lists `Mali`. `edge.mjs click "Close"`.
- **Proof.** `edge.mjs snapshot` to `artifacts/add-people/result.aria.txt` and `edge.mjs screenshot` to `artifacts/add-people/result.png`. The snapshot and the storage file both contain `Mali`.

## Gotchas

- `Add expense` on a trip with no people does not open the expense form. It opens this people dialog instead. That is a different entry from `Add people`, and it is not a proof of the expense feature.
- `Add` does nothing while `Name` is blank.
- After the first person, `Which one are you?` appears. Skipping it with `Not now` is required before the later expense recipe, unless that recipe is checking the prompt itself.
- Renaming or removing `Mali` is not this recipe. Leave `Mali` on the trip for the expense and settle recipes.
