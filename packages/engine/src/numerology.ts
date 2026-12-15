// Pythagorean numerology from the birth date, plus blood-group compatibility.
// Both are low-weight systems in the overall score, by design.

const digitSum = (n: number) => String(n).split("").reduce((s, c) => s + Number(c), 0);
const MASTER = new Set([11, 22, 33]);

export function reduce(n: number): number {
  while (n > 9 && !MASTER.has(n)) n = digitSum(n);
  return n;
}

/** Life path: reduce month, day and year separately, then reduce their sum. */
export function lifePath(y: number, m: number, d: number): number {
  return reduce(reduce(m) + reduce(d) + reduce(y));
}

const base = (n: number) => (n > 9 ? reduce(digitSum(n)) : n);

// Natural number families used in most popular numerology compatibility charts.
const FAMILY: Record<number, number> = { 1: 0, 5: 0, 7: 0, 2: 1, 4: 1, 8: 1, 3: 2, 6: 2, 9: 2 };
const GOOD_CROSS = new Set(["1-3", "1-9", "2-6", "2-9", "3-5", "4-6", "5-9", "6-8", "7-9", "4-7"]);
const HARD = new Set(["1-8", "4-5", "3-4", "1-6", "7-8"]);

export interface NumerologyResult { score: number; A: number; B: number; relation: string }

export function numerology(lpA: number, lpB: number): NumerologyResult {
  const a = base(lpA), b = base(lpB);
  const key = [a, b].sort((x, y) => x - y).join("-");
  let score = 55, relation = "neutral";
  if (a === b) { score = 75; relation = "mirror numbers"; }
  else if (FAMILY[a] === FAMILY[b]) { score = 85; relation = "same family"; }
  else if (GOOD_CROSS.has(key)) { score = 72; relation = "complementary"; }
  else if (HARD.has(key)) { score = 35; relation = "challenging"; }
  if (MASTER.has(lpA) || MASTER.has(lpB)) relation += ", master number present";
  return { score, A: lpA, B: lpB, relation };
}

export type BloodGroup = "A" | "B" | "AB" | "O";
// Japanese ketsueki-gata pairings, as popularly charted. Entertainment only.
const BLOOD: Record<string, number> = {
  "A-A": 70, "A-B": 40, "A-AB": 60, "A-O": 80,
  "B-B": 70, "AB-B": 75, "B-O": 65,
  "AB-AB": 70, "AB-O": 50, "O-O": 70,
};
export function bloodGroup(a: BloodGroup, b: BloodGroup): number {
  return BLOOD[[a, b].sort().join("-")] ?? 60;
}
