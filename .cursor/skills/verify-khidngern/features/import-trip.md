# Import a trip

Import a trip reads trip JSON from the paste sheet and opens that trip on this device.

## Sub-features

- `import-open` opens the paste sheet from the trip list.
- `import-save` stores a pasted trip and opens it.

## How to get to it (user POV)

- On the trip list, choose `Import trip`.

## Driving it with edge.mjs

Preconditions:

- The doctor prints `OK`.
- The trip list is empty. `khidngern.trips` is missing or `[]`.
- The clipboard is empty. A non-empty clipboard can import or prefill before the sheet is checked.
- The paste body is a trip JSON document this app already exports (`version` field included). Use a trip named `Clipboard cape` with no members. If that file is not already in `artifacts/import-trip/sample.json` from a prior export, stop and report the missing sample rather than inventing a shape.

- **Open the sheet.** `edge.mjs click "Import trip"`. A dialog named `Import trip` appears with a textbox named `Paste the trip code or JSON someone sent you.`
- **Paste.** `edge.mjs fill` that textbox with the sample JSON. The `Import trip` button in the dialog becomes enabled.
- **Import.** `edge.mjs click "Import trip"`. The address becomes `/trips/<id>` and the heading is `Clipboard cape`.
- **Confirm persistence.** `edge.mjs click "Back"`. The list shows `Clipboard cape`. `edge.mjs storage` to `artifacts/import-trip/storage.json` contains `"name":"Clipboard cape"`.
- **Proof.** `edge.mjs snapshot` to `artifacts/import-trip/result.aria.txt` and `edge.mjs screenshot` to `artifacts/import-trip/result.png`.

## Gotchas

- If the clipboard already holds valid trip JSON, the list button imports it immediately and never opens the sheet. Clear the clipboard first or the sheet entry point was not driven.
- Replacing an existing id asks `Replace it?`. This recipe starts from an empty list so that confirm sheet must not appear. If it does, stop and report the unexpected trip.
- Invalid JSON shows a toast and stays on the list. Do not treat the toast as a successful import.
- There is no file picker. The only entry point is `Import trip` on the list.
