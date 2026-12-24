# Create a trip

Create a trip lets a person name a trip, optionally pick its dates, and see that trip on the list and on its own page.

## Sub-features

- `create-open` opens a blank trip form from the trip list.
- `create-save` stores a named trip. Dates are optional.
- `create-list` shows that trip again after returning home.

## How to get to it (user POV)

- On the trip list, choose `New trip`.

## Driving it with edge.mjs

Preconditions:

- Doctor prints `OK` for the port in the launch READY line.
- `edge.mjs open` of that URL has finished, and a snapshot shows `New trip` and `No trips yet`.
- No trip is named `Harbor weekend`.

- **Open the form.** Choose `New trip`. `edge.mjs click "New trip"`. A dialog named `New trip` appears with a textbox named `Trip name`.
- **Name it.** `edge.mjs fill "Trip name" "Harbor weekend"`. The field shows that name.
- **Start date.** `edge.mjs click "Start date"`, then `edge.mjs click "Today"`. The start control no longer says `Choose a date`, and the end-date popover opens.
- **End date.** `edge.mjs click "Today"`. The end control no longer says `Choose a date`. The hint `Dates are optional. You can add them later.` is gone once the start is set.
- **Create.** `edge.mjs click "Create trip"`. The address becomes `/trips/<id>` and the heading is `Harbor weekend`.
- **Confirm persistence.** `edge.mjs click "Back"`, then `edge.mjs storage` to `artifacts/create-trip/storage.json`. The list shows a link whose name contains `Harbor weekend`, and the stored JSON contains `"name":"Harbor weekend"`.
- **Proof.** `edge.mjs snapshot` to `artifacts/create-trip/result.aria.txt` and `edge.mjs screenshot` to `artifacts/create-trip/result.png`, after Back. The snapshot and the storage file both contain `Harbor weekend`. Write `artifacts/create-trip/note.txt` with feature id `create-trip` and entry point `New trip`.

## Gotchas

- `Create trip` stays disabled until the name is non-empty. Dates are optional. An end date before the start date shows `The end date is before the start date` and also blocks save.
- A new trip needs only a name. The start and end date steps below are optional.
- Picking the start date opens the end-date popover on its own. Click `Today` once more for the end. Do not click `Create trip` while a calendar is still open.
- The visible shell can be Thai until `khidngern.locale` is `"en"`. The names in this file are the English ones.
- A heading on the new trip page is not enough. The list after `Back` and the stored JSON have to show the same name.
- `New trip` is the only entry point. Do not create the trip by writing `localStorage`.
