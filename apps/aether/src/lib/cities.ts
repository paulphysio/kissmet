// Offline world-city search over GeoNames (every place with 5,000+ people,
// ~70k entries, CC BY 4.0). The 3 MB dataset is parsed on first use only.
import { loadPacked } from "./citiesData";

export interface City {
  name: string;
  region: string; // state / province, may be empty
  country: string;
  lat: number;
  lon: number;
  tz: string;
}

export interface Packed {
  tz: string[];
  countries: string[];
  admin: string[];
  data: string;
}

interface Index {
  name: string[];
  key: string[]; // folded name for matching
  region: string[];
  country: string[];
  place: string[]; // folded "region country" for the part after a comma
  lat: Float64Array;
  lon: Float64Array;
  tz: string[];
}

let index: Index | null = null;

/** Lowercase and strip accents, so "sao paulo" finds "São Paulo". */
export function fold(s: string): string {
  let out = s.toLowerCase();
  try {
    out = out.normalize("NFD").replace(/[̀-ͯ]/g, "");
  } catch {
    // normalize unsupported: fall back to plain lowercase
  }
  return out;
}

/** Loads and indexes the city list once; later calls reuse it. */
export async function loadCities(): Promise<Index> {
  if (index) return index;
  // Loaded lazily so the JSON is only parsed when the picker first opens.
  const packed = await loadPacked();
  if (index) return index;
  const lines = packed.data.split("\n");
  const n = lines.length;
  const ix: Index = {
    name: new Array(n), key: new Array(n), region: new Array(n), country: new Array(n),
    place: new Array(n), lat: new Float64Array(n), lon: new Float64Array(n), tz: new Array(n),
  };
  for (let i = 0; i < n; i++) {
    const f = lines[i].split("\t");
    const region = f[3] === "" ? "" : packed.admin[Number(f[3])];
    const country = packed.countries[Number(f[2])];
    ix.name[i] = f[0];
    ix.key[i] = fold(f[1] || f[0]);
    ix.region[i] = region;
    ix.country[i] = country;
    ix.place[i] = fold(`${region} ${country}`);
    ix.lat[i] = Number(f[4]);
    ix.lon[i] = Number(f[5]);
    ix.tz[i] = packed.tz[Number(f[6])];
  }
  index = ix;
  return ix;
}

export const citiesLoaded = () => index !== null;

const at = (ix: Index, i: number): City => ({
  name: ix.name[i], region: ix.region[i], country: ix.country[i],
  lat: ix.lat[i], lon: ix.lon[i], tz: ix.tz[i],
});

/**
 * Search by city name, biggest places first. "lagos, nigeria" or
 * "springfield illinois"-style queries narrow by region or country after a comma.
 */
export function searchCities(query: string, limit = 40): City[] {
  const [rawName, rawPlace = ""] = query.split(",");
  const q = fold(rawName.trim());
  const where = fold(rawPlace.trim());
  const ix = index;
  // Call loadCities() first; until it finishes there is nothing to search.
  if (!q || !ix) return [];
  const starts: number[] = [], words: number[] = [], inside: number[] = [];
  const wordQ = ` ${q}`;
  for (let i = 0; i < ix.key.length && starts.length < limit; i++) {
    const k = ix.key[i];
    if (where && !ix.place[i].includes(where)) continue;
    if (k.startsWith(q)) starts.push(i);
    else if (words.length < limit && (k.includes(wordQ) || k.includes(`-${q}`))) words.push(i);
    else if (q.length >= 4 && inside.length < limit && k.includes(q)) inside.push(i);
  }
  return [...starts, ...words, ...inside].slice(0, limit).map((i) => at(ix, i));
}

/** Shown before the user types: big cities in our launch markets first. */
export const POPULAR: City[] = [
  { name: "Mumbai", region: "Maharashtra", country: "India", lat: 19.073, lon: 72.883, tz: "Asia/Kolkata" },
  { name: "Delhi", region: "Delhi", country: "India", lat: 28.652, lon: 77.231, tz: "Asia/Kolkata" },
  { name: "Bengaluru", region: "Karnataka", country: "India", lat: 12.972, lon: 77.594, tz: "Asia/Kolkata" },
  { name: "Lagos", region: "Lagos", country: "Nigeria", lat: 6.454, lon: 3.395, tz: "Africa/Lagos" },
  { name: "Abuja", region: "FCT", country: "Nigeria", lat: 9.058, lon: 7.489, tz: "Africa/Lagos" },
  { name: "London", region: "England", country: "United Kingdom", lat: 51.509, lon: -0.126, tz: "Europe/London" },
  { name: "New York City", region: "New York", country: "United States", lat: 40.714, lon: -74.006, tz: "America/New_York" },
  { name: "Dubai", region: "Dubai", country: "United Arab Emirates", lat: 25.077, lon: 55.309, tz: "Asia/Dubai" },
];

export const label = (c: City) => [c.name, c.region && c.region !== c.name ? c.region : "", c.country].filter(Boolean).join(", ");
