# Settle up

Settle up shows the transfers that clear the trip, on the summary page.

## Sub-features

- `settle-even` shows that nobody needs to pay when the trip has no expenses.
- `settle-transfer` shows the person who didn't pay sending half of a shared bill to the person who did.

## How to get to it (user POV)

- On an open trip, choose `Summary`.

## Driving it with edge.mjs

Preconditions:

- The doctor prints `OK`.
- For `settle-even`, `Harbor weekend` has `Mali` and `Noi` and no expenses.
- For `settle-transfer`, that trip also has the `Ferry` expense from [add-expense](./add-expense.md): Mali paid ฿100, split across Mali and Noi, and nobody is marked `Me`.

- **Open summary.** `edge.mjs click "Summary"`. The heading is `Summary` and a section named `Settle up` is on the page.
- **Even trip.** With no expenses, the section says `All even. No transfers needed.`
- **After Ferry.** With that expense saved, the section shows `Noi`, then `Mali`, and `฿50.00`. Noi is the one who pays.
- **Confirm the same numbers in storage.** `edge.mjs storage` to `artifacts/settle-up/storage.json`. The Ferry expense is still `thb` 100, payer Mali, split across both member ids. Do not compute a private total in the page; the visible `฿50.00` is the proof, checked against that stored expense.
- **Proof.** `edge.mjs snapshot` to `artifacts/settle-up/result.aria.txt` and `edge.mjs screenshot` to `artifacts/settle-up/result.png` while the `฿50.00` transfer is visible.

## Gotchas

- If someone chose `That's me`, the summary says `You` instead of that person's name. The recipe assumes `Not now`, so the names stay `Mali` and `Noi`.
- `All settled. Nothing left to pay.` means a payment was already recorded. That is not the even state, and it is not this recipe.
- The transfer is not on the trip home page. `Summary` is the entry point.
- Do not mark the transfer paid. A recorded payment removes the row and changes the proof.
