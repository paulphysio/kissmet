// Lucky days for founders and investors: scores each day for a goal (launch,
// invest, sign, raise, hire) from transits to your chart (and your project's,
// if you give its founding date), retrogrades, the Moon's phase and sign, the
// weekday's ruling planet and numerology. Timing guidance only, never a tip
// on what to buy.
import { norm360, positionsAt, resolveBirth, signOf, type Chart, type Planet } from "@kissmet/engine";
import { diff, type MoonPhase } from "./sky";
import { personalDay, universalDay, NUM } from "./numbers";

export type Goal = "launch" | "invest" | "sign" | "raise" | "hire";

export const GOALS: { id: Goal; label: string; verb: string; ruler: Planet }[] = [
  { id: "launch", label: "Launch", verb: "launch a product or project", ruler: "Sun" },
  { id: "invest", label: "Invest", verb: "make an investment", ruler: "Jupiter" },
  { id: "sign", label: "Sign a deal", verb: "sign a contract or deal", ruler: "Mercury" },
  { id: "raise", label: "Raise money", verb: "pitch or raise money", ruler: "Jupiter" },
  { id: "hire", label: "Partner or hire", verb: "start a partnership or hire", ruler: "Venus" },
];

const T_PLANETS: Planet[] = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
const N_POINTS: Planet[] = ["Sun", "Moon", "Venus", "Jupiter", "Mercury"];

/** How much each moving planet matters for each goal. */
const WEIGHT: Record<Goal, Record<Planet, number>> = {
  launch: { Sun: 1.2, Moon: 1, Mercury: 0.6, Venus: 0.6, Mars: 1, Jupiter: 1.4, Saturn: 0.8 },
  invest: { Sun: 0.5, Moon: 0.6, Mercury: 0.6, Venus: 1.2, Mars: 0.5, Jupiter: 1.5, Saturn: 1 },
  sign: { Sun: 0.6, Moon: 0.8, Mercury: 1.5, Venus: 1, Mars: 0.5, Jupiter: 1.1, Saturn: 0.8 },
  raise: { Sun: 1, Moon: 0.8, Mercury: 0.8, Venus: 1.2, Mars: 0.6, Jupiter: 1.5, Saturn: 0.8 },
  hire: { Sun: 0.6, Moon: 1.2, Mercury: 1, Venus: 1.2, Mars: 0.5, Jupiter: 0.9, Saturn: 0.7 },
};

/** Numerology: day numbers that help or hurt each goal. */
const NUMS: Record<Goal, { good: number[]; bad: number[] }> = {
  launch: { good: [1, 3, 8], bad: [7, 9] },
  invest: { good: [8, 4, 6], bad: [5, 7] },
  sign: { good: [4, 8, 6], bad: [5, 9] },
  raise: { good: [8, 1, 3], bad: [7, 9] },
  hire: { good: [6, 2, 3], bad: [5, 7] },
};

const ASPECTS = [
  { name: "conjunct", angle: 0 },
  { name: "sextile", angle: 60, tone: 0.6 },
  { name: "square", angle: 90, tone: -1 },
  { name: "trine", angle: 120, tone: 1 },
  { name: "opposite", angle: 180, tone: -0.8 },
] as const;

/** A planet meeting a point: good for the kind planets, hard for the tough ones. */
const CONJ: Record<Planet, number> = { Sun: 0.8, Moon: 0.5, Mercury: 0.5, Venus: 1, Mars: -0.3, Jupiter: 1, Saturn: -0.7 };

/** What a moving planet brings, in a few words. */
const BRINGS: Record<Planet, string> = {
  Sun: "visibility and confidence",
  Moon: "the public mood",
  Mercury: "clear talks and paperwork",
  Venus: "goodwill and money",
  Mars: "drive and speed",
  Jupiter: "luck and growth",
  Saturn: "staying power",
};
const HARD: Record<Planet, string> = {
  Sun: "egos clash",
  Moon: "moods run high",
  Mercury: "mix-ups and delays",
  Venus: "overspending or flattery",
  Mars: "rushing and conflict",
  Jupiter: "overpromising",
  Saturn: "blocks and red tape",
};

/** Moon in cardinal signs starts things; fixed signs make them last. */
const CARDINAL = new Set(["Aries", "Cancer", "Libra", "Capricorn"]);
const FIXED = new Set(["Taurus", "Leo", "Scorpio", "Aquarius"]);

const PHASE_SCORE: Record<MoonPhase, Record<Goal, number>> = {
  new: { launch: 0.8, invest: 0.3, sign: 0.2, raise: 0.5, hire: 0.3 },
  waxing: { launch: 1.2, invest: 0.6, sign: 0.5, raise: 1, hire: 0.5 },
  full: { launch: 0.2, invest: 0.3, sign: 0.3, raise: 0.3, hire: 0.3 },
  waning: { launch: -0.5, invest: 0, sign: 0, raise: -0.5, hire: 0 },
  dark: { launch: -1.2, invest: -0.8, sign: -0.8, raise: -0.8, hire: -0.8 },
};
const PHASE_TEXT: Record<MoonPhase, string> = {
  new: "New Moon: a seed moment for fresh starts",
  waxing: "Growing Moon: what starts now tends to grow",
  full: "Full Moon: results and visibility peak",
  waning: "Shrinking Moon: better for finishing than starting",
  dark: "Dark Moon: rest and plan, don't start",
};

const RETRO: Record<"Mercury" | "Venus" | "Mars", { hit: Partial<Record<Goal, number>>; text: string }> = {
  Mercury: { hit: { sign: -3, launch: -2, raise: -1.5, hire: -1, invest: -1 }, text: "Mercury retrograde: read the small print twice and expect delays" },
  Venus: { hit: { invest: -1.5, raise: -1, hire: -0.7, sign: -0.7 }, text: "Venus retrograde: values and prices get rethought; avoid big money moves" },
  Mars: { hit: { launch: -1.5, raise: -0.5 }, text: "Mars retrograde: momentum stalls; launches lose steam" },
};

// Planetary hours: the day's ruler takes the first hour (from 6am here), then the Chaldean order.
const CHALDEAN: Planet[] = ["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon"];
const DAY_RULER: Planet[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hourLabel = (h: number) => { const f = (x: number) => `${((x + 11) % 12) + 1}${x < 12 || x === 24 ? "am" : "pm"}`; return `${f(h)}–${f(h + 1)}`; };

/** First hour between 8am and 8pm ruled by `planet` on a given weekday. */
export function bestHour(weekday: number, planet: Planet): string {
  const start = CHALDEAN.indexOf(DAY_RULER[weekday]);
  for (let h = 8; h <= 20; h++) if (CHALDEAN[(start + h - 6) % 7] === planet) return hourLabel(h);
  return hourLabel(8);
}

export interface Day {
  date: string;
  weekday: string;
  /** 0–100. */
  score: number;
  verdict: "Green light" | "Good" | "Neutral" | "Wait if you can";
  reasons: string[];
  warnings: string[];
  /** The planetary hour of this goal's ruler. */
  hour: string;
  personalDay: number;
}

export interface LuckyInput {
  me: Chart;
  goal: Goal;
  tz: string;
  /** A project or company "born" on its founding or launch date. */
  project?: { name: string; chart: Chart };
}

interface Hit { planet: Planet; point: Planet; aspect: string; tone: number; strength: number; who: string }

function hitsOn(pos: Record<Planet, number>, chart: Chart, who: string): Hit[] {
  const out: Hit[] = [];
  for (const tp of T_PLANETS) {
    for (const np of N_POINTS) {
      const nl = chart.lon[np];
      if (nl === undefined) continue;
      const sep = Math.abs(diff(pos[tp], nl));
      for (const a of ASPECTS) {
        const max = tp === "Moon" ? 5 : 2.5;
        const orb = Math.abs(sep - a.angle);
        if (orb > max) continue;
        const tone = a.angle === 0 ? CONJ[tp] : a.tone;
        out.push({ planet: tp, point: np, aspect: a.name, tone, strength: 1 - orb / max, who });
      }
    }
  }
  return out;
}

const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));

/** Scores one local date for one goal. */
export function scoreDay(input: LuckyInput, iso: string): Day {
  const { me, goal, tz, project } = input;
  const t = resolveBirth({ date: iso, time: "10:00", tz }).utc;
  const pos = positionsAt(t);
  const before = positionsAt(new Date(t.getTime() - 43200000));
  const after = positionsAt(new Date(t.getTime() + 43200000));
  const w = WEIGHT[goal];
  const reasons: { text: string; v: number }[] = [];
  const warnings: { text: string; v: number }[] = [];
  let raw = 0;

  const hits = [...hitsOn(pos, me, "your"), ...(project ? hitsOn(pos, project.chart, `${project.name}'s`) : [])];
  for (const h of hits) {
    const v = h.tone * h.strength * w[h.planet] * (h.who === "your" ? 1 : 0.6);
    raw += v;
    const text = `${h.planet} ${h.aspect} ${h.who} ${h.point}: ${h.tone > 0 ? BRINGS[h.planet] : HARD[h.planet]}`;
    (v > 0 ? reasons : warnings).push({ text, v: Math.abs(v) });
  }

  for (const p of ["Mercury", "Venus", "Mars"] as const) {
    if (diff(after[p], before[p]) < 0) {
      const v = RETRO[p].hit[goal] ?? 0;
      if (v) { raw += v; warnings.push({ text: RETRO[p].text, v: -v }); }
    }
  }

  const angle = norm360(pos.Moon - pos.Sun);
  const phase: MoonPhase = angle < 15 ? "new" : angle < 165 ? "waxing" : angle < 195 ? "full" : angle < 330 ? "waning" : "dark";
  const pv = PHASE_SCORE[phase][goal];
  raw += pv;
  (pv >= 0 ? reasons : warnings).push({ text: PHASE_TEXT[phase], v: Math.abs(pv) });

  const moonSign = signOf(pos.Moon);
  if (goal === "launch" && CARDINAL.has(moonSign)) { raw += 0.4; reasons.push({ text: `Moon in ${moonSign}: good for getting things moving`, v: 0.4 }); }
  if (goal !== "launch" && FIXED.has(moonSign)) { raw += 0.4; reasons.push({ text: `Moon in ${moonSign}: agreements made now tend to last`, v: 0.4 }); }

  const weekday = new Date(`${iso}T12:00:00Z`).getUTCDay();
  const ruler = GOALS.find((g) => g.id === goal)!.ruler;
  if (DAY_RULER[weekday] === ruler) { raw += 0.5; reasons.push({ text: `${WEEKDAY[weekday]} is ${ruler}'s day`, v: 0.5 }); }

  const { m, d } = me.birth.local;
  const pd = personalDay(m, d, iso);
  const ud = universalDay(iso);
  const nums = NUMS[goal];
  if (nums.good.includes(pd)) { raw += 1.2; reasons.push({ text: `Your personal day ${pd}: ${NUM[pd].core}`, v: 1.2 }); }
  if (nums.bad.includes(pd)) { raw -= 0.8; warnings.push({ text: `Your personal day ${pd}: ${NUM[pd].core}, not ideal for this`, v: 0.8 }); }
  if (nums.good.includes(ud)) { raw += 0.6; reasons.push({ text: `Universal day ${ud}: the world leans toward ${NUM[ud].core}`, v: 0.6 }); }
  if (project) {
    const pdP = personalDay(project.chart.birth.local.m, project.chart.birth.local.d, iso);
    if (nums.good.includes(pdP)) { raw += 0.6; reasons.push({ text: `${project.name}'s day number ${pdP}: ${NUM[pdP].core}`, v: 0.6 }); }
  }

  const score = clamp(50 + raw * 6);
  const top = (xs: { text: string; v: number }[], n: number) => xs.sort((a, b) => b.v - a.v).slice(0, n).map((x) => x.text);
  return {
    date: iso,
    weekday: WEEKDAY[weekday],
    score,
    verdict: score >= 70 ? "Green light" : score >= 56 ? "Good" : score >= 42 ? "Neutral" : "Wait if you can",
    reasons: top(reasons, 3),
    warnings: top(warnings, 2),
    hour: bestHour(weekday, ruler),
    personalDay: pd,
  };
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Every day in the window, in date order. */
export function scanDays(input: LuckyInput, from: string, days = 60): Day[] {
  return Array.from({ length: days }, (_, i) => scoreDay(input, addDays(from, i)));
}

/** Best days first. */
export const best = (all: Day[], count = 5) => [...all].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)).slice(0, count);
/** Days to avoid, worst first. */
export const worst = (all: Day[], count = 3) => [...all].sort((a, b) => a.score - b.score || a.date.localeCompare(b.date)).slice(0, count);
