/** Not a real trip: its pages are saved so the worker can build the page of a trip created while offline. */
export const STARTER_TRIP_ID = "00000000-0000-4000-8000-000000000000";

/** Pages a trip needs when the phone has no signal. */
export function offlineTripPages(tripId: string) {
  return [`/trips/${tripId}`, `/trips/${tripId}/summary`, `/trips/${tripId}/report`];
}
