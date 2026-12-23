# Add an expense

Add an expense records a shared cost, who paid, and who is in the split, then shows that cost on the trip.

## Sub-features

- `expense-open` opens a blank expense form once the trip has people.
- `expense-save` stores an amount paid by one person and split across the people on the trip.
- `expense-row` shows that expense after the form closes.

## How to get to it (user POV)

- On an open trip that already has people, choose `Add expense`.

## Driving it with edge.mjs

Preconditions:

- `Harbor weekend` is open and includes `Mali` and `Noi`. Add them with [add-people](./add-people.md).
- `Not now` was chosen on `Which one are you?`, so neither person is marked `Me`.
- The doctor prints `OK`.
- The trip has no expense note `Ferry`.

- **Open the form.** `edge.mjs click "Add expense"`. A dialog named `Add expense` appears. The amount reads `0` and `Save` is disabled.
- **Enter 100.** `edge.mjs click "1"`, `edge.mjs click "0"`, `edge.mjs click "0"`. The amount reads `100`. The save button is named `Save · ฿100.00`.
- **Note.** `edge.mjs fill "Note or place" "Ferry"`.
- **Payer.** `edge.mjs click "Mali"`. The payer chip under `Who paid` is the first match. `aria-pressed` is true on that chip.
- **Split.** Leave the `Split with` row closed. It reads `Everyone · ฿50.00 each`. Opening it shows `Mali` and `Noi` pressed, with `Clear all` and `Split unevenly`.
- **Save.** `edge.mjs click "Save · ฿100.00"`. The dialog closes. The trip page shows `Ferry` and `฿100.00`.
- **Confirm persistence.** `edge.mjs storage` to `artifacts/add-expense/storage.json`. The trip's expenses include `"name":"Ferry"` and `"thb":100`.
- **Proof.** `edge.mjs snapshot` to `artifacts/add-expense/result.aria.txt` and `edge.mjs screenshot` to `artifacts/add-expense/result.png`. The snapshot and the storage file both contain `Ferry`.

## Gotchas

- With no people, `Add expense` opens the people dialog and a toast. That does not save an expense.
- Keyboard digits are ignored while the note field is focused. Use the keypad buttons, or leave the note field before typing digits.
- The save label includes the baht amount only after the amount is greater than zero. Matching `Save` alone can hit the disabled button.
- With `Split with` open there are two `Mali` chips. The payer chip is the one in `Who paid`, which comes first.
- `Already paid back` and `Keep open to add another` are under `More options`.
- A toast `Expense saved` is not proof. The row and `khidngern.trips` are.
