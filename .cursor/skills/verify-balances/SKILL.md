---
name: verify-balances
description: Exhaustively check Khidngern trip balances and settlement (calcTrip, expenseShares, and settle) over a bounded set of trips. Use when a change touches src/lib/calc.ts, src/lib/split.ts, fund leftover, recorded payments, or who owes whom.
---

# Verify balances

A person who paid more than their share is owed that difference, and settlement names the transfers that clear it. A wrong transfer takes money from the wrong friend. Hand-written tests cover a few bills. This check runs the real functions on every case inside a fixed bound.

## When a change touches it

The covered code is:

- `calcTrip` and `settle` in `src/lib/calc.ts`
- `expenseShares` in `src/lib/split.ts`

A change to those functions, or to a caller that depends on their results (`TripHero`, `MyBalance`, `SettleSection`, `summary/page.tsx`), needs this check. A change only to copy, layout, or the share Worker does not.

Sync commit: `1af2a978b3f21190ce0e9e76776ff04d28ad31ff`

That is the commit at which those three functions last matched this check. If `git diff 1af2a978b3f21190ce0e9e76776ff04d28ad31ff -- src/lib/calc.ts src/lib/split.ts` is not empty, the check is stale. Re-read the functions, update the check so it still describes them, run it, and only then move the sync commit in this file and in `check.test.ts`.

## Run

From the repo root:

```text
node --test .cursor/skills/verify-balances/check.test.ts
```

Node 24 runs the TypeScript the same way as `npm test`. No extra install. The run should finish in a few seconds. Exit 0 means every case in the bound passed. Exit 1 means a case failed. The assertion names the net or the expense that failed.

## What a failure means

The property, in the code's words:

- `expenseShares` parts add up to the expense's `thb`.
- `calcTrip` nets add up to zero. Positive means that person is owed. Negative means they owe. Recorded payments and leftover fund cash are already inside those nets. An expense with `paidBack: true` is in `total` and `byCategory` only. It is not in `paid`, `share`, `fundOut`, or `net`.
- `settle` turns those nets into transfers. Applying a transfer (add the amount to `from`, subtract it from `to`, which is what a recorded payment does in `calcTrip`) leaves every person within 2 satang of zero, and the amounts moved match what was owed.

A failure is a real bug when the inputs are a trip the app can store: members `a` `b` `c`, expenses with `thb`, `payer`, and `split`, optional `splitMode: "shares"`, optional fund top-up, optional payment. Read the assertion, then open `calcTrip` or `settle` at the step it names. Do not loosen the tolerance or drop the case to make the command pass.

A failure is a modeling error only when the case could not occur in the app (a net that does not come from `calcTrip` and does not sum to zero, or a transfer whose ids are not members). The grid cases are built so the three nets sum to zero. If one of those fails, `settle` is wrong for that net even if no current trip form produces it.

## The check has to be able to fail

`settleWithoutTransfers` in `check.test.ts` is `settle` with the payment loop removed. The test `a settle that records no transfers fails the same grid` asserts that this broken function leaves a balance. If that test starts passing, the check no longer detects a missing settlement. Fix the check.

To confirm the check watches the real file, not only that copy: make `settle` return `[]` before its loop, run the command, see the grid or trip test fail, then restore `settle` and see the command pass again. Do not leave that edit in the tree.

## Scope

Checked: 3 members; every net on a 0.5 baht step from -20 to 20 that sums to zero; trips with 0–2 expenses of 30 or 100 baht, equal splits or a 2:1 share, one optional 60 baht top-up with the first expense paid by the fund, and one optional 10 baht payment from `b` to `a`.

Not checked: exchange rates other than THB, more than 3 members, more than 2 expenses, percent or amount split modes, PromptPay, the share Worker, and the screen that renders the transfer. A pass is the bound, not every trip a person can type.

TypeScript in this repo has no model checker or proof tool. This command runs `calcTrip`, `expenseShares`, and `settle` themselves, so the result is about that code rather than a separate model of it.

After a change that should have re-run this check and did not, use `/maintain-formal-verification-skill`.
