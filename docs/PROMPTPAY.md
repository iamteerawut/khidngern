# PromptPay QR and payments

- Each person can have an optional **PromptPay ID**: a mobile number, a 13-digit national ID, or a 15-digit e-wallet ID. On Summary, the **Pay** button on a settle-up row shows a QR for exactly that transfer; scanning it in a Thai banking app opens the transfer with the receiver and amount filled in.
- The ID is stored with the trip on this phone only, and the UI masks it (`081-•••-5678`). It leaves the phone inside the QR code you show someone to scan, and inside a JSON trip backup (needed to restore the trip). A view-only file omits PromptPay IDs. Guests cannot add an ID or mark a transfer paid.
- The QR is generated in the browser (`src/lib/promptpay.ts`). The app can't see whether a transfer happened. **Mark as paid** records a payment that counts toward both people's balance, so the remaining transfers shrink; **Undo** removes it. This works after a trip is closed too.
- It hasn't been scanned with a real banking app yet. Try a small amount first.
