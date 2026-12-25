// Phones: the city list ships inside the app and is read from disk on demand.
// (citiesData.web.ts downloads it separately so the website starts faster.)
import type { Packed } from "./cities";

export async function loadPacked(): Promise<Packed> {
  return require("../data/cities.json");
}

/** Nothing to fetch on phones: the data is already on the device. */
export function prefetchCities() {}
