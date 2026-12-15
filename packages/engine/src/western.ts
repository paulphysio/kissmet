// Western synastry: aspects between two charts, house overlays and theme scores.
import { type Chart, type Point, elementOf, houseIn, norm360, signOf } from "./astro.js";

export type AspectName = "conjunction" | "sextile" | "square" | "trine" | "opposition";

export const ASPECTS: { name: AspectName; angle: number; orb: number; tone: number }[] = [
  { name: "conjunction", angle: 0, orb: 8, tone: 0 }, // tone decided by the planets involved
  { name: "sextile", angle: 60, orb: 4.5, tone: 0.7 },
  { name: "square", angle: 90, orb: 7, tone: -1 },
  { name: "trine", angle: 120, orb: 7, tone: 1 },
  { name: "opposition", angle: 180, orb: 8, tone: -0.6 },
];

const HARD_PLANETS = new Set<Point>(["Mars", "Saturn"]);
const SOFT_PLANETS = new Set<Point>(["Venus", "Jupiter", "Moon"]);

export interface Aspect {
  a: Point; // from person A's chart
  b: Point; // from person B's chart
  aspect: AspectName;
  orb: number;
  /** 0–1: 1 when exact. */
  strength: number;
  /** −1 (friction) … +1 (ease). */
  tone: number;
}

export type Theme =
  | "chemistry" | "emotional" | "communication" | "commitment"
  | "karmic" | "luck" | "friction";

/** Which planet pairs feed which theme, and how much. Order inside a pair does not matter. */
const THEME_PAIRS: Record<Theme, [Point, Point, number][]> = {
  chemistry: [["Venus", "Mars", 3], ["Mars", "Mars", 1.5], ["Mars", "Ascendant", 1.5], ["Venus", "Ascendant", 1], ["Sun", "Mars", 1], ["Moon", "Mars", 1]],
  emotional: [["Moon", "Moon", 2.5], ["Sun", "Moon", 3], ["Moon", "Venus", 2], ["Moon", "Ascendant", 1]],
  communication: [["Mercury", "Mercury", 2.5], ["Mercury", "Moon", 1.5], ["Mercury", "Sun", 1.5], ["Mercury", "Venus", 1]],
  commitment: [["Saturn", "Sun", 2], ["Saturn", "Moon", 2], ["Saturn", "Venus", 2], ["Jupiter", "Sun", 1], ["Sun", "Moon", 1.5], ["Jupiter", "Venus", 1]],
  karmic: [["NorthNode", "Sun", 2], ["NorthNode", "Moon", 2], ["NorthNode", "Venus", 2], ["Saturn", "Moon", 1], ["Saturn", "Sun", 1], ["NorthNode", "Ascendant", 1]],
  luck: [["Jupiter", "Sun", 2], ["Jupiter", "Moon", 1.5], ["Jupiter", "Venus", 2], ["Jupiter", "Ascendant", 1], ["Jupiter", "Jupiter", 0.5]],
  friction: [["Mars", "Saturn", 2], ["Mars", "Mars", 1], ["Saturn", "Moon", 1.5], ["Sun", "Mars", 1], ["Mars", "Mercury", 1], ["Saturn", "Venus", 1]],
};

export function conjTone(a: Point, b: Point): number {
  const hard = Number(HARD_PLANETS.has(a)) + Number(HARD_PLANETS.has(b));
  const soft = Number(SOFT_PLANETS.has(a)) + Number(SOFT_PLANETS.has(b));
  return hard > soft ? -0.4 : soft > 0 ? 0.8 : 0.4;
}

export function aspectsBetween(A: Chart, B: Chart): Aspect[] {
  const out: Aspect[] = [];
  for (const [pa, la] of Object.entries(A.lon) as [Point, number][]) {
    for (const [pb, lb] of Object.entries(B.lon) as [Point, number][]) {
      if (pa === "NorthNode" && pb === "NorthNode") continue;
      let sep = Math.abs(norm360(la - lb));
      if (sep > 180) sep = 360 - sep;
      for (const asp of ASPECTS) {
        const orb = Math.abs(sep - asp.angle);
        if (orb <= asp.orb) {
          out.push({
            a: pa, b: pb, aspect: asp.name, orb: +orb.toFixed(2),
            strength: +(1 - orb / asp.orb).toFixed(3),
            tone: asp.name === "conjunction" ? conjTone(pa, pb) : asp.tone,
          });
        }
      }
    }
  }
  return out.sort((x, y) => y.strength - x.strength);
}

const squash = (raw: number, k: number) => Math.round(50 + 50 * Math.tanh(raw / k));

export interface WesternResult {
  score: number; // 0–100 overall
  themes: Record<Theme, number>; // 0–100; friction: higher = more friction
  aspects: Aspect[];
  overlays: { planet: Point; owner: "A" | "B"; house: number }[];
  bigThree: { A: Record<string, string>; B: Record<string, string> };
  elementMatch: { sun: string; moon: string };
}

const ELEMENT_FIT: Record<string, number> = {
  "fire-fire": 1, "earth-earth": 1, "air-air": 1, "water-water": 1,
  "fire-air": 1, "earth-water": 1, "fire-earth": -0.5, "fire-water": -0.7,
  "air-earth": -0.5, "air-water": -0.5,
};
const elementFit = (x: string, y: string) => ELEMENT_FIT[`${x}-${y}`] ?? ELEMENT_FIT[`${y}-${x}`] ?? 0;

export function western(A: Chart, B: Chart): WesternResult {
  const aspects = aspectsBetween(A, B);
  const themes = {} as Record<Theme, number>;
  for (const theme of Object.keys(THEME_PAIRS) as Theme[]) {
    let raw = 0;
    let presence = 0;
    for (const asp of aspects) {
      for (const [p, q, w] of THEME_PAIRS[theme]) {
        if ((asp.a === p && asp.b === q) || (asp.a === q && asp.b === p)) {
          raw += w * asp.strength * asp.tone;
          presence += w * asp.strength;
        }
      }
    }
    // Chemistry counts sparks of any kind; friction counts only the tense ones.
    themes[theme] =
      theme === "chemistry" ? squash(presence * 0.8 + raw * 0.4, 3) :
      theme === "friction" ? squash(Math.max(0, -raw) * 1.2 - 1, 2) :
      squash(raw, 3);
  }

  const sunFit = elementFit(elementOf(A.lon.Sun!), elementOf(B.lon.Sun!));
  const moonFit = elementFit(elementOf(A.lon.Moon!), elementOf(B.lon.Moon!));
  const harmony = aspects.reduce((s, x) => s + x.strength * x.tone, 0);
  const score = squash(harmony * 0.35 + sunFit + moonFit * 1.2, 4);

  const overlays: WesternResult["overlays"] = [];
  for (const [owner, from, into] of [["A", A, B], ["B", B, A]] as const) {
    for (const p of ["Sun", "Moon", "Venus", "Mars"] as Point[]) {
      const h = houseIn(into, from.lon[p]!);
      if (h) overlays.push({ planet: p, owner, house: h });
    }
  }

  const big = (c: Chart) => ({
    sun: signOf(c.lon.Sun!), moon: signOf(c.lon.Moon!),
    ...(c.lon.Ascendant !== undefined ? { rising: signOf(c.lon.Ascendant) } : {}),
  });

  return {
    score, themes, aspects, overlays,
    bigThree: { A: big(A), B: big(B) },
    elementMatch: {
      sun: `${elementOf(A.lon.Sun!)}/${elementOf(B.lon.Sun!)}`,
      moon: `${elementOf(A.lon.Moon!)}/${elementOf(B.lon.Moon!)}`,
    },
  };
}
