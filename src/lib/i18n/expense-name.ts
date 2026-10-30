import type { Expense } from "../types.ts";
import { en, type Dict } from "./en.ts";
import { th } from "./th.ts";

const categoryNames = new Set<string>([...Object.values(en.categories), ...Object.values(th.categories)]);

/** Whether the person typed a note, as opposed to none or an old stored category label. */
export const hasOwnNote = (e: Pick<Expense, "name">) => !!e.name && !categoryNames.has(e.name);

/** What to call an expense: its own note, or else its category in the language on screen. */
export const expenseName = (e: Expense, t: Dict) => (hasOwnNote(e) ? e.name : t.categories[e.category]);
