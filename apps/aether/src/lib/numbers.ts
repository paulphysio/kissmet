// Pythagorean numerology for Aether: the name numbers (soul urge, expression,
// personality), the maturity number, and the four pinnacles and challenges that
// split a whole life into chapters. Pure functions, no randomness.
const digitSum = (n: number) => String(n).split("").reduce((s, c) => s + Number(c), 0);
const MASTER = new Set([11, 22, 33]);

/** Adds digits until one is left; 11, 22 and 33 are master numbers and stay. Same rule as the Kissmet engine. */
export function reduce(n: number): number {
  while (n > 9 && !MASTER.has(n)) n = digitSum(n);
  return n;
}

/** Life path: reduce month, day and year separately, then reduce their sum. */
export const lifePath = (y: number, m: number, d: number) => reduce(reduce(m) + reduce(d) + reduce(y));

/** a=1 … i=9, j=1 … r=9, s=1 … z=8. Letters only; accents are stripped first. */
export function letterValue(ch: string): number {
  const c = ch.toLowerCase().charCodeAt(0) - 97;
  return c >= 0 && c < 26 ? (c % 9) + 1 : 0;
}

const VOWELS = new Set(["a", "e", "i", "o", "u"]);

function letters(name: string): string[] {
  let s = name.toLowerCase();
  try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch { /* old engines */ }
  return s.split("").filter((c) => c >= "a" && c <= "z");
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export interface NameNumbers {
  /** Full birth name: what you are here to do. */
  expression: number;
  /** Vowels: what your heart wants. */
  soulUrge: number;
  /** Consonants: how others first see you. */
  personality: number;
}

/** Name numbers, or null when the name has no letters to count. */
export function nameNumbers(fullName: string): NameNumbers | null {
  const ls = letters(fullName);
  if (!ls.length) return null;
  const vowels = ls.filter((c) => VOWELS.has(c));
  const cons = ls.filter((c) => !VOWELS.has(c));
  return {
    expression: reduce(sum(ls.map(letterValue))),
    soulUrge: vowels.length ? reduce(sum(vowels.map(letterValue))) : 0,
    personality: cons.length ? reduce(sum(cons.map(letterValue))) : 0,
  };
}

/** The self you grow into after about 35: life path plus expression. */
export const maturity = (lp: number, expression: number) => reduce(lp + expression);

/** Birthday number: the day of the month, reduced (11 and 22 stay). */
export const birthdayNumber = (d: number) => reduce(d);

/** Master numbers fall back to their root for arithmetic (11→2, 22→4, 33→6). */
export const root = (n: number) => (n > 9 ? reduce(String(n).split("").reduce((s, c) => s + Number(c), 0)) : n);

export interface Pinnacle {
  /** 1–4. */
  index: number;
  /** Age this chapter starts (birth = 0). */
  from: number;
  /** Age it ends, or null for the last one, which runs for the rest of life. */
  to: number | null;
  number: number;
  challenge: number;
}

/**
 * The four pinnacles. The first ends at 36 minus the life path (using its root),
 * the next two last nine years each, and the fourth runs for the rest of life.
 */
export function pinnacles(y: number, m: number, d: number): Pinnacle[] {
  const M = root(reduce(m)), D = root(reduce(d)), Y = root(reduce(y));
  const lp = root(lifePath(y, m, d));
  const end1 = 36 - lp;
  const p1 = reduce(M + D), p2 = reduce(D + Y), p3 = reduce(p1 + p2), p4 = reduce(M + Y);
  const c1 = Math.abs(M - D), c2 = Math.abs(D - Y), c3 = Math.abs(c1 - c2), c4 = Math.abs(M - Y);
  return [
    { index: 1, from: 0, to: end1, number: p1, challenge: c1 },
    { index: 2, from: end1, to: end1 + 9, number: p2, challenge: c2 },
    { index: 3, from: end1 + 9, to: end1 + 18, number: p3, challenge: c3 },
    { index: 4, from: end1 + 18, to: null, number: p4, challenge: c4 },
  ];
}

export const pinnacleAt = (ps: Pinnacle[], age: number) =>
  ps.find((p) => age >= p.from && (p.to === null || age < p.to)) ?? ps[ps.length - 1];

/** Personal year for a calendar year: birth month + birth day + that year. */
export const personalYear = (m: number, d: number, year: number) => root(reduce(reduce(m) + reduce(d) + reduce(year)));

/** Universal day: every digit of the date added up. */
export function universalDay(iso: string): number {
  return root(reduce(iso.replace(/\D/g, "").split("").reduce((s, c) => s + Number(c), 0)));
}

/** Personal day: your personal year plus this month and day. */
export function personalDay(m: number, d: number, iso: string): number {
  const [Y, M, D] = iso.split("-").map(Number);
  return root(reduce(personalYear(m, d, Y) + reduce(M) + reduce(D)));
}

/** What each number means, in three short parts. 0 only appears as a challenge. */
export const NUM: Record<number, { name: string; core: string; gift: string; shadow: string }> = {
  0: { name: "The open door", core: "no single test, so every lesson can show up", gift: "freedom to choose your own growth", shadow: "drifting because nothing forces your hand" },
  1: { name: "The pioneer", core: "starting things and standing on your own", gift: "courage, drive and original ideas", shadow: "going it alone when help would be faster" },
  2: { name: "The peacemaker", core: "partnership, patience and reading people", gift: "diplomacy and quiet intuition", shadow: "shrinking yourself to keep the peace" },
  3: { name: "The creator", core: "self-expression, joy and being seen", gift: "words, charm and creative spark", shadow: "scattering your energy across too much" },
  4: { name: "The builder", core: "structure, hard work and solid foundations", gift: "discipline that turns plans into real things", shadow: "rigidity and fear of change" },
  5: { name: "The adventurer", core: "change, travel and freedom", gift: "adaptability and a talent for selling ideas", shadow: "restlessness and risky shortcuts" },
  6: { name: "The nurturer", core: "home, care and responsibility", gift: "making people and places feel held", shadow: "carrying everyone else's load" },
  7: { name: "The seeker", core: "inner study, truth and spiritual depth", gift: "insight, research and a sharp mind", shadow: "isolation and overthinking" },
  8: { name: "The powerhouse", core: "money, power and mastery of the material world", gift: "leadership and a head for business", shadow: "letting work or control take over" },
  9: { name: "The humanitarian", core: "endings, wisdom and serving the bigger picture", gift: "compassion and wide vision", shadow: "holding on to what has already ended" },
  11: { name: "The illuminator", core: "intuition, inspiration and spiritual light", gift: "inspiring people just by being yourself", shadow: "nervous tension and self-doubt" },
  22: { name: "The master builder", core: "turning big visions into lasting things", gift: "building at scale: companies, movements, legacies", shadow: "crushing pressure to live up to your potential" },
  33: { name: "The master teacher", core: "healing and uplifting others", gift: "deep compassion that teaches by example", shadow: "self-sacrifice until you burn out" },
};
