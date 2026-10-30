import type { Trip } from "../types.ts";
import { createStore } from "./persistent.ts";

/** Every trip on this device, in one localStorage entry. Nothing leaves the phone. */
export const tripsStore = createStore<Trip[]>("khidngern.trips", []);

/** The list with this trip added, or replaced if one with the same id is there. */
export const withTrip = (trips: Trip[], trip: Trip): Trip[] =>
  trips.some((t) => t.id === trip.id) ? trips.map((t) => (t.id === trip.id ? trip : t)) : [trip, ...trips];

export const withoutTrip = (trips: Trip[], id: string): Trip[] => trips.filter((t) => t.id !== id);
