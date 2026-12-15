// Planet positions (tropical, geocentric, true ecliptic of date) via astronomy-engine.
import * as Astronomy from "astronomy-engine";
import type { ResolvedBirth } from "./time.js";

export const PLANETS = [
  "Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn",
] as const;
export type Planet = (typeof PLANETS)[number];
export type Point = Planet | "NorthNode" | "Ascendant";

export const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;
export type Sign = (typeof SIGNS)[number];

export type Element = "fire" | "earth" | "air" | "water";
export const SIGN_ELEMENT: Element[] = ["fire", "earth", "air", "water"];

export const norm360 = (x: number) => ((x % 360) + 360) % 360;
export const signOf = (lon: number): Sign => SIGNS[Math.floor(norm360(lon) / 30)];
export const elementOf = (lon: number): Element => SIGN_ELEMENT[Math.floor(norm360(lon) / 30) % 4];
const rad = Math.PI / 180;

export interface Chart {
  birth: ResolvedBirth;
  /** Ecliptic longitude in degrees for every point we could compute. */
  lon: Partial<Record<Point, number>>;
  /** Whole-sign house (1–12) of each point; only when time and place are known. */
  house?: Partial<Record<Point, number>>;
}

function planetLon(p: Planet, t: Date): number {
  if (p === "Sun") return Astronomy.SunPosition(t).elon;
  if (p === "Moon") return Astronomy.EclipticGeoMoon(t).lon;
  const body = Astronomy.Body[p];
  return Astronomy.Ecliptic(Astronomy.GeoVector(body, t, true)).elon;
}

/** Centuries since J2000.0 (TT ≈ UT here; the difference is far below our needs). */
export const centuries = (t: Date) => (t.getTime() / 86400000 + 2440587.5 - 2451545.0) / 36525;

/** Mean lunar north node (Meeus 47.7). */
export function meanNode(t: Date): number {
  const T = centuries(t);
  return norm360(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T);
}

export function ascendant(t: Date, lat: number, lon: number): number {
  const T = centuries(t);
  const eps = (23.439291 - 0.0130042 * T) * rad;
  const ramc = norm360(Astronomy.SiderealTime(t) * 15 + lon) * rad;
  const asc = Math.atan2(
    Math.cos(ramc),
    -(Math.sin(ramc) * Math.cos(eps) + Math.tan(lat * rad) * Math.sin(eps)),
  );
  return norm360(asc / rad);
}

export function positionsAt(t: Date): Record<Planet, number> {
  const out = {} as Record<Planet, number>;
  for (const p of PLANETS) out[p] = norm360(planetLon(p, t));
  return out;
}

export function buildChart(birth: ResolvedBirth): Chart {
  const lon: Chart["lon"] = { ...positionsAt(birth.utc), NorthNode: meanNode(birth.utc) };
  const { lat, lon: glon } = birth.input;
  let house: Chart["house"];
  if (birth.timeKnown && lat !== undefined && glon !== undefined) {
    const asc = ascendant(birth.utc, lat, glon);
    lon.Ascendant = asc;
    house = {};
    const ascSign = Math.floor(asc / 30);
    for (const [k, v] of Object.entries(lon)) {
      house[k as Point] = ((Math.floor(v! / 30) - ascSign + 12) % 12) + 1;
    }
  }
  return { birth, lon, house };
}

/** Which of chart B's whole-sign houses a longitude from chart A falls in. */
export function houseIn(chart: Chart, lonDeg: number): number | undefined {
  const asc = chart.lon.Ascendant;
  if (asc === undefined) return undefined;
  return ((Math.floor(norm360(lonDeg) / 30) - Math.floor(asc / 30) + 12) % 12) + 1;
}

/** Lahiri ayanamsa (linear approximation, good to ~0.01° over 1900–2100). */
export function lahiriAyanamsa(t: Date): number {
  const years = (t.getTime() / 86400000 + 2440587.5 - 2451545.0) / 365.25;
  return 23.85706 + years * (50.2788 / 3600);
}
