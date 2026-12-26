# Settle up

Settle up shows the transfers that clear the trip, on the trip page itself.

## Sub-features

- `settle-even` shows that nobody needs to pay when the trip has no expenses.
- `settle-transfer` shows the person who didn't pay sending half of a shared bill to the person who did.

## How to get to it (user POV)

- Open the trip. The `Settle up` section is on that page.

## Driving it with edge.mjs

Preconditions:

- The doctor prints `OK`.
- For `settle-even`, `Harbor weekend` has `Mali` and `Noi` and no expenses.
- For `settle-transfer`, that trip also has the `Ferry` expense from [add-expense](./add-expense.md): Mali paid ฿100, split across Mali and Noi, and nobody is marked `Me`.

- **Open the trip.** Stay on `/trips/<id>` after adding people. A section named `Settle up` is on the page. Do not open a report or a separate summary screen.
- **Even trip.** With no expenses, the section says `All even. No transfers needed.`
- **After Ferry.** With that expense saved, the section shows `Noi`, then `Mali`, and `฿50.00`. Noi is the one who pays. `Per person` lists each person's paid amount, share, and balance.
- **Confirm the same numbers in storage.** `edge.mjs storage` to `artifacts/settle-up/storage.json`. The Ferry expense is still `thb` 100, payer Mali, split across both member ids. Do not compute a private total in the page; the visible `฿50.00` is the proof, checked against that stored expense.
- **Proof.** `edge.mjs snapshot` to `artifacts/settle-up/result.aria.txt` and `edge.mjs screenshot` to `artifacts/settle-up/result.png` while the `฿50.00` transfer is visible.

## Gotchas

- If someone chose `That's me`, the trip says `You` instead of that person's name. The recipe assumes `Not now`, so the names stay `Mali` and `Noi`.
- `All settled. Nothing left to pay.` means a payment was already recorded. That is not the even state, and it is not this recipe.
- The transfer is on the trip page. There is no `Summary` button in the normal flow.
- Do not mark the transfer paid. A recorded payment removes the row and changes the proof.
- The trip list, share sheet, settings sheet, and trip page must not offer `Import trip`, `Report and export`, `Download trip backup (JSON)`, or `Copy backup code (full access)`.
