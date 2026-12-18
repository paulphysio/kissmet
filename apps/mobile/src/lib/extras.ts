// Plain-words sections for the match page: numerology, blood group and the
// witchy match. Small, local and deterministic.
import type { BloodGroup, Element, NumerologyResult } from "@kissmet/engine";
import { many, mainElement, type QuizAnswers } from "./witch";

export const LIFE_PATH: Record<number, string> = {
  1: "the leader: independent, driven, likes to go first",
  2: "the peacemaker: gentle, tuned in, happiest as a team",
  3: "the spark: funny, expressive, social",
  4: "the builder: steady, loyal, likes a plan",
  5: "the free spirit: restless, curious, needs room",
  6: "the nurturer: caring, home-loving, protective",
  7: "the seeker: private, deep, needs time alone",
  8: "the powerhouse: ambitious, practical, in charge",
  9: "the old soul: generous, idealistic, big-hearted",
  11: "the intuitive (master 11): sensitive, inspired, feels everything",
  22: "the master builder (master 22): big dreams, real plans",
  33: "the teacher (master 33): devoted, healing, gives a lot",
};

const RELATION: Record<string, string> = {
  "mirror numbers": "The same number: you understand each other without trying, and share the same blind spots.",
  "same family": "Numbers from the same family: your instincts point the same way.",
  complementary: "Numbers that complete each other: what one lacks, the other brings.",
  challenging: "Numbers that rub: you'll learn from each other, but it takes patience.",
  neutral: "Neither easy nor hard: it comes down to how you treat each other.",
};

export function numerologyText(A: string, B: string, n: NumerologyResult) {
  const rel = n.relation.split(",")[0];
  return {
    lines: [`${A}: life path ${n.A}, ${LIFE_PATH[n.A] ?? "a rare number"}.`, `${B}: life path ${n.B}, ${LIFE_PATH[n.B] ?? "a rare number"}.`],
    relation: (RELATION[rel] ?? RELATION.neutral) + (n.relation.includes("master") ? " A master number raises the stakes." : ""),
  };
}

// Popular Japanese blood-type personality (ketsueki-gata). For fun, not science.
export const BLOOD_TYPE: Record<BloodGroup, string> = {
  A: "careful, organised, considerate",
  B: "free, creative, follows their passion",
  O: "confident, warm, a natural leader",
  AB: "calm, rational, a little mysterious",
};

export function bloodText(A: string, B: string, a: BloodGroup, b: BloodGroup, score: number) {
  const pair = score >= 80 ? "An easy pairing: your styles fit naturally."
    : score >= 60 ? "A good pairing with a few differences to respect."
      : "Different styles: one plans, the other improvises. Talk it through.";
  return [`${A} (${a}): ${BLOOD_TYPE[a]}.`, `${B} (${b}): ${BLOOD_TYPE[b]}.`, pair];
}

const FIT: Record<string, number> = {
  "fire-fire": 1, "earth-earth": 1, "air-air": 1, "water-water": 1,
  "fire-air": 1, "earth-water": 1, "fire-earth": -0.5, "fire-water": -0.7,
  "air-earth": -0.5, "air-water": -0.5,
};
const fit = (x: Element, y: Element) => FIT[`${x}-${y}`] ?? FIT[`${y}-${x}`] ?? 0;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How two witches work together, from their quiz answers. */
export function witchMatch(A: string, B: string, qa: QuizAnswers, qb: QuizAnswers) {
  const ea = mainElement(qa), eb = mainElement(qb);
  const f = fit(ea, eb);
  const shared = many(qa.craft).filter((c) => many(qb.craft).includes(c));
  const lines = [
    `${A} is a ${cap(ea)} witch, ${B} a ${cap(eb)} witch.`,
    ea === eb ? "Same element: your magic amplifies. Just don't feed each other's moods."
      : f > 0 ? `${cap(ea)} and ${eb} feed each other. Your energy works better together than apart.`
        : `${cap(ea)} and ${eb} pull in different directions. Take turns leading rituals.`,
    shared.length ? `You share ${shared.length === 1 ? "a craft" : "crafts"}: ${shared.join(" and ")}. Try one together.`
      : "No crafts in common: teach each other yours.",
    qa.hour === qb.hour
      ? `You're both ${qa.hour === "night" ? "night" : "morning"} witches: you'll naturally sync up.`
      : "One of you is a night witch and one a morning witch: meet at dusk.",
  ];
  return { score: Math.round(60 + f * 25 + (shared.length ? 8 : 0)), lines };
}
