// Web: the 3 MB city list is split into its own file and downloaded only when
// it is about to be needed, so the site's first load stays light.
import type { Packed } from "./cities";

let pending: Promise<Packed> | null = null;

export function loadPacked(): Promise<Packed> {
  pending ??= import("../data/cities.json").then((m) => (m.default ?? m) as unknown as Packed);
  // A failed download (weak signal) can be retried next time.
  pending.catch(() => { pending = null; });
  return pending;
}

/** Starts the download early, e.g. when a birth-details form appears. */
export function prefetchCities() {
  loadPacked().catch(() => {});
}
