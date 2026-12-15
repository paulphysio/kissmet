// BaZi (Four Pillars). Year and month pillars follow the solar terms: the year
// turns at Lichun (Sun at 315°) and each month at every 30° of solar longitude
// from there. The day pillar is the 60-day cycle counted from the civil date.
import * as Astronomy from "astronomy-engine";
import { julianDayNumber } from "./time.js";
import type { Chart } from "./astro.js";
import { norm360 } from "./astro.js";

export const STEMS = ["Jia", "Yi", "Bing", "Ding", "Wu", "Ji", "Geng", "Xin", "Ren", "Gui"];
export const BRANCHES = ["Zi", "Chou", "Yin", "Mao", "Chen", "Si", "Wu", "Wei", "Shen", "You", "Xu", "Hai"];
export const ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
export type Wuxing = "wood" | "fire" | "earth" | "metal" | "water";
const STEM_EL: Wuxing[] = ["wood", "wood", "fire", "fire", "earth", "earth", "metal", "metal", "water", "water"];
const BRANCH_EL: Wuxing[] = ["water", "earth", "wood", "wood", "earth", "fire", "fire", "earth", "metal", "metal", "earth", "water"];
const CYCLE: Wuxing[] = ["wood", "fire", "earth", "metal", "water"];

export interface Pillar { stem: number; branch: number; label: string }
const pillar = (stem: number, branch: number): Pillar => ({
  stem, branch, label: `${STEMS[stem]} ${BRANCHES[branch]}`,
});

export interface BaziChart {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour?: Pillar;
  dayMaster: { stem: string; element: Wuxing; yin: boolean };
  animal: string;
  elements: Record<Wuxing, number>;
}

export function baziChart(chart: Chart): BaziChart {
  const { birth } = chart;
  const { y, m, d, hh } = birth.local;
  const sunLon = Astronomy.SunPosition(birth.utc).elon;

  // Solar year: before Lichun (Sun 315°) in Jan/Feb still counts as the previous year.
  const beforeLichun = m <= 2 && (sunLon >= 270 && sunLon < 315);
  const sy = beforeLichun ? y - 1 : y;
  const year = pillar((((sy - 4) % 10) + 10) % 10, (((sy - 4) % 12) + 12) % 12);

  // Month: index 0 = Yin (Tiger) month starting at 315°.
  const mi = Math.floor(norm360(sunLon - 315) / 30);
  const monthStem = ((year.stem % 5) * 2 + 2 + mi) % 10;
  const month = pillar(monthStem, (mi + 2) % 12);

  // Day: 1949-10-01 (JDN 2433191) was a Jia Zi day.
  const idx = (((julianDayNumber(y, m, d) - 2433191) % 60) + 60) % 60;
  const day = pillar(idx % 10, idx % 12);

  let hour: Pillar | undefined;
  if (birth.timeKnown) {
    const hb = Math.floor(((hh + 1) % 24) / 2);
    hour = pillar(((day.stem % 5) * 2 + hb) % 10, hb);
  }

  const elements: Record<Wuxing, number> = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const p of [year, month, day, hour]) {
    if (!p) continue;
    elements[STEM_EL[p.stem]] += 1;
    elements[BRANCH_EL[p.branch]] += 1;
  }

  return {
    year, month, day, hour,
    dayMaster: { stem: STEMS[day.stem], element: STEM_EL[day.stem], yin: day.stem % 2 === 1 },
    animal: ANIMALS[year.branch],
    elements,
  };
}

const SIX_HARMONY = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
const TRINES = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
const HARMS = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
const hasPair = (list: number[][], a: number, b: number) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

function branchRelation(a: number, b: number): { kind: string; value: number } {
  if (a === b) return { kind: "same sign", value: 0.4 };
  if (hasPair(SIX_HARMONY, a, b)) return { kind: "six harmony", value: 1 };
  if (TRINES.some((t) => t.includes(a) && t.includes(b))) return { kind: "three harmony", value: 0.8 };
  if ((a - b + 12) % 12 === 6) return { kind: "clash", value: -1 };
  if (hasPair(HARMS, a, b)) return { kind: "harm", value: -0.6 };
  return { kind: "neutral", value: 0 };
}

function elementRelation(a: Wuxing, b: Wuxing): { kind: string; value: number } {
  if (a === b) return { kind: "same element", value: 0.5 };
  const ia = CYCLE.indexOf(a), ib = CYCLE.indexOf(b);
  if ((ia + 1) % 5 === ib || (ib + 1) % 5 === ia) return { kind: "nourishing", value: 1 };
  return { kind: "controlling", value: -0.6 };
}

export interface BaziResult {
  score: number;
  A: BaziChart;
  B: BaziChart;
  dayMasters: { kind: string; value: number };
  dayBranches: { kind: string; value: number };
  yearBranches: { kind: string; value: number };
  /** How well each person supplies the elements the other lacks (0–1). */
  complement: number;
  notes: string[];
}

function complementOf(self: BaziChart, other: BaziChart): number {
  const missing = (Object.keys(self.elements) as Wuxing[]).filter((e) => self.elements[e] === 0);
  if (missing.length === 0) return 0.5;
  return missing.filter((e) => other.elements[e] > 0).length / missing.length;
}

export function bazi(cA: Chart, cB: Chart): BaziResult {
  const A = baziChart(cA), B = baziChart(cB);
  const dayMasters = elementRelation(A.dayMaster.element, B.dayMaster.element);
  const dayBranches = branchRelation(A.day.branch, B.day.branch);
  const yearBranches = branchRelation(A.year.branch, B.year.branch);
  const complement = (complementOf(A, B) + complementOf(B, A)) / 2;
  const raw = dayMasters.value * 1.2 + dayBranches.value * 1.2 + yearBranches.value * 0.8 + (complement - 0.5) * 1.5;
  const score = Math.round(50 + 50 * Math.tanh(raw / 2));
  const notes: string[] = [];
  if (dayBranches.kind === "clash") notes.push("Day branches clash: daily routines and home life rub");
  if (yearBranches.kind === "clash") notes.push(`${A.animal} and ${B.animal} clash`);
  if (dayBranches.kind === "six harmony") notes.push("Day branches form a six harmony: easy at home together");
  if (complement >= 0.75) notes.push("Each supplies elements the other lacks");
  return { score, A, B, dayMasters, dayBranches, yearBranches, complement: +complement.toFixed(2), notes };
}
