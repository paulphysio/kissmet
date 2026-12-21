// Kissmet compatibility engine: one call turns two people's birth data into
// scores and facts. No randomness, no AI: the same inputs always give the same output.
import { buildChart, type Chart } from "./astro";
import { bazi, type BaziResult } from "./bazi";
import { bloodGroup, lifePath, numerology, type BloodGroup, type NumerologyResult } from "./numerology";
import { resolveBirth, type BirthInput } from "./time";
import { vedic, type VedicResult } from "./vedic";
import { western, type WesternResult } from "./western";

export * from "./astro";
export * from "./time";
export { profile, type Profile, type WitchType, type Modality } from "./profile";
export { ANIMALS } from "./bazi";
export { bestDates, dailyFacts, moonHours, type DailyFacts, type GoodDate } from "./daily";
export type { WesternResult, VedicResult, BaziResult, NumerologyResult, BloodGroup };
export type { Aspect, AspectName, Theme } from "./western";

export interface Person {
  /** Anonymous codename shown in the app. */
  name: string;
  birth: BirthInput;
  bloodGroup?: BloodGroup;
}

export type ReadingName = "luckyCharm" | "marriagePotential" | "soulmate" | "chemistry" | "karmicBond";

export interface Compatibility {
  version: string;
  A: { name: string; chart: Chart };
  B: { name: string; chart: Chart };
  /** Headline score: blends the five readings with the systems score. */
  overall: number;
  /** Weighted average of the system scores alone. */
  systemsScore: number;
  readings: Record<ReadingName, number>;
  systems: {
    western: WesternResult;
    vedic: VedicResult;
    bazi: BaziResult;
    numerology: NumerologyResult;
    blood?: number;
  };
  weights: Record<string, number>;
  /** Precision notes, e.g. birth time unknown. */
  caveats: string[];
}

export const ENGINE_VERSION = "0.1.0";

const BASE_WEIGHTS = { western: 0.35, vedic: 0.25, bazi: 0.2, numerology: 0.12, blood: 0.08 };
const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));

export function compatibility(a: Person, b: Person): Compatibility {
  const cA = buildChart(resolveBirth(a.birth));
  const cB = buildChart(resolveBirth(b.birth));

  const w = western(cA, cB);
  const v = vedic(cA, cB);
  const z = bazi(cA, cB);
  const n = numerology(
    lifePath(cA.birth.local.y, cA.birth.local.m, cA.birth.local.d),
    lifePath(cB.birth.local.y, cB.birth.local.m, cB.birth.local.d),
  );
  const blood = a.bloodGroup && b.bloodGroup ? bloodGroup(a.bloodGroup, b.bloodGroup) : undefined;

  const parts: Record<string, number> = { western: w.score, vedic: v.score, bazi: z.score, numerology: n.score };
  const weights: Record<string, number> = { ...BASE_WEIGHTS };
  if (blood === undefined) delete weights.blood;
  else parts.blood = blood;
  const wSum = Object.values(weights).reduce((s, x) => s + x, 0);
  for (const k of Object.keys(weights)) weights[k] = +(weights[k] / wSum).toFixed(3);
  const systemsScore = clamp(Object.entries(weights).reduce((s, [k, wt]) => s + parts[k] * wt, 0));

  const koota = (name: string) => v.kootas.find((k) => k.name === name)!;
  const pct = (name: string) => (koota(name).points / koota(name).max) * 100;
  const t = w.themes;
  const readings: Record<ReadingName, number> = {
    luckyCharm: clamp(t.luck * 0.55 + z.complement * 100 * 0.25 + n.score * 0.2),
    marriagePotential: clamp(t.commitment * 0.3 + v.score * 0.3 + z.score * 0.2 + (100 - t.friction) * 0.2),
    soulmate: clamp(t.emotional * 0.4 + pct("Graha Maitri") * 0.2 + pct("Bhakoot") * 0.15 + n.score * 0.1 + t.karmic * 0.15),
    chemistry: clamp(t.chemistry * 0.7 + pct("Yoni") * 0.3),
    karmicBond: clamp(t.karmic * 0.75 + (z.yearBranches.value + 1) * 50 * 0.25),
  };

  // Headline: 60% the five readings people see, 40% the systems' verdict, kept
  // inside the readings' range so it never sits above or below all of them.
  const rv = Object.values(readings);
  const mean = rv.reduce((s, x) => s + x, 0) / rv.length;
  const overall = Math.min(Math.max(...rv), Math.max(Math.min(...rv), clamp(mean * 0.6 + systemsScore * 0.4)));

  const caveats: string[] = [];
  for (const [p, c] of [[a, cA], [b, cB]] as const) {
    if (!c.birth.timeKnown) caveats.push(`${p.name}: birth time unknown, so no rising sign, houses or hour pillar; Moon position may be off by up to 7°`);
    else if (c.lon.Ascendant === undefined) caveats.push(`${p.name}: birth place coordinates missing, so no rising sign or houses`);
  }

  return {
    version: ENGINE_VERSION,
    A: { name: a.name, chart: cA },
    B: { name: b.name, chart: cB },
    overall, systemsScore, readings,
    systems: { western: w, vedic: v, bazi: z, numerology: n, blood },
    weights, caveats,
  };
}

/** A compact, writer-friendly digest: the facts an LLM needs and nothing else. */
export function digest(c: Compatibility) {
  const w = c.systems.western, v = c.systems.vedic, z = c.systems.bazi;
  return {
    names: { A: c.A.name, B: c.B.name },
    overall: c.overall,
    systemsScore: c.systemsScore,
    readings: c.readings,
    systemScores: {
      western: w.score, vedic: `${v.total}/36`, bazi: z.score,
      numerology: c.systems.numerology.score, blood: c.systems.blood ?? null,
    },
    bigThree: w.bigThree,
    themes: w.themes,
    topAspects: w.aspects.slice(0, 10).map((x) => `${c.A.name}'s ${x.a} ${x.aspect} ${c.B.name}'s ${x.b} (orb ${x.orb}°, ${x.tone > 0 ? "easy" : x.tone < 0 ? "tense" : "mixed"})`),
    overlays: w.overlays.map((o) => `${o.owner === "A" ? c.A.name : c.B.name}'s ${o.planet} in the other's house ${o.house}`),
    vedic: {
      moons: { A: `${v.A.nakshatra} pada ${v.A.pada} (${v.A.rashi})`, B: `${v.B.nakshatra} pada ${v.B.pada} (${v.B.rashi})` },
      kootas: v.kootas.map((k) => `${k.name} ${k.points}/${k.max}`),
      doshas: v.doshas,
    },
    bazi: {
      dayMasters: `${z.A.dayMaster.stem} ${z.A.dayMaster.element} / ${z.B.dayMaster.stem} ${z.B.dayMaster.element} (${z.dayMasters.kind})`,
      animals: `${z.A.animal} / ${z.B.animal} (${z.yearBranches.kind})`,
      dayBranches: z.dayBranches.kind,
      notes: z.notes,
    },
    numerology: `${c.systems.numerology.A} & ${c.systems.numerology.B}: ${c.systems.numerology.relation}`,
    caveats: c.caveats,
  };
}
export type Digest = ReturnType<typeof digest>;
