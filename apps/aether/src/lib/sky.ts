// Sky helpers Aether needs on top of the Kissmet engine: the slow outer planets,
// retrograde checks, the Moon's phase, and finding the exact dates a planet
// returns to (or squares, or opposes) where it was when you were born.
import * as Astronomy from "astronomy-engine";
import { meanNode, norm360, positionsAt, type Planet } from "@kissmet/engine";

export type Body = Planet | "Uranus" | "Neptune" | "Pluto" | "Node";

const DAY = 86400000;

/** Ecliptic longitude of any body we use, in degrees. */
export function lonOf(body: Body, t: Date): number {
  if (body === "Node") return meanNode(t);
  if (body === "Sun" || body === "Moon") return positionsAt(t)[body];
  return norm360(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body[body], t, true)).elon);
}

/** Signed difference a − b folded into −180…180. */
export const diff = (a: number, b: number) => ((norm360(a - b) + 540) % 360) - 180;

/** True while a planet moves backwards against the stars (seen from Earth). */
export function isRetrograde(body: "Mercury" | "Venus" | "Mars", t: Date): boolean {
  return diff(lonOf(body, new Date(t.getTime() + DAY / 2)), lonOf(body, new Date(t.getTime() - DAY / 2))) < 0;
}

/** Moon minus Sun: 0 new, 90 first quarter, 180 full, 270 last quarter. */
export function moonAngle(t: Date): number {
  const p = positionsAt(t);
  return norm360(p.Moon - p.Sun);
}

export type MoonPhase = "new" | "waxing" | "full" | "waning" | "dark";
export function moonPhase(t: Date): MoonPhase {
  const a = moonAngle(t);
  if (a < 15) return "new";
  if (a < 165) return "waxing";
  if (a < 195) return "full";
  if (a < 330) return "waning";
  return "dark";
}

export interface Crossing {
  /** The first exact date (UTC) the body made this angle. */
  first: Date;
  /** The last pass, when retrograde loops make it cross more than once. */
  last: Date;
  passes: number;
}

/**
 * Every time `body` sits exactly each of `angles`° ahead of `natalLon` between two dates.
 * Passes less than `mergeDays` apart are one event (retrograde loops).
 */
export function crossings(body: Body, natalLon: number, angles: number[], from: Date, to: Date, stepDays = 10, mergeDays = 400): Record<number, Crossing[]> {
  const hits: Record<number, Date[]> = {};
  const fs = angles.map((angle) => {
    const target = norm360(natalLon + angle);
    hits[angle] = [];
    return { angle, f: (lon: number) => diff(lon, target) };
  });
  let t0 = from;
  let l0 = lonOf(body, t0);
  while (t0 < to) {
    const t1 = new Date(Math.min(to.getTime(), t0.getTime() + stepDays * DAY));
    const l1 = lonOf(body, t1);
    for (const { angle, f } of fs) {
      const v0 = f(l0), v1 = f(l1);
      // A real crossing changes sign near zero, not at the ±180 wrap.
      if (v0 !== 0 && Math.sign(v0) !== Math.sign(v1) && Math.abs(v0 - v1) < 90) {
        let a = t0, b = t1, va = v0;
        for (let i = 0; i < 16; i++) {
          const m = new Date((a.getTime() + b.getTime()) / 2);
          const vm = f(lonOf(body, m));
          if (Math.sign(vm) === Math.sign(va)) { a = m; va = vm; } else b = m;
        }
        hits[angle].push(b);
      }
    }
    t0 = t1; l0 = l1;
  }
  const out: Record<number, Crossing[]> = {};
  for (const angle of angles) {
    out[angle] = [];
    for (const h of hits[angle]) {
      const prev = out[angle][out[angle].length - 1];
      if (prev && h.getTime() - prev.last.getTime() < mergeDays * DAY) { prev.last = h; prev.passes++; }
      else out[angle].push({ first: h, last: h, passes: 1 });
    }
  }
  return out;
}

/** Whole years between two dates (an age). */
export const ageAt = (birth: Date, t: Date) => (t.getTime() - birth.getTime()) / (365.2422 * DAY);
