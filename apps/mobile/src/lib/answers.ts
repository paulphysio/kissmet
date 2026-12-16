// Free, instant answers to the common questions, written from the engine's
// scores on the phone. No AI, no network, no cost.
import type { Compatibility, DailyFacts, GoodDate, Point } from "@kissmet/engine";

export interface Answer { verdict: string; bullets: string[]; tip: string }

export type QuestionId = "trouble" | "material" | "trust" | "chemistry" | "talk" | "longTerm" | "text" | "date";

export const QUICK: { id: QuestionId; ask: (b: string) => string }[] = [
  { id: "trouble", ask: (b) => `Will ${b} cause trouble?` },
  { id: "material", ask: (b) => `Is ${b} partner material?` },
  { id: "trust", ask: (b) => `Can I trust ${b}?` },
  { id: "chemistry", ask: () => "Is the chemistry real?" },
  { id: "talk", ask: () => "Do we understand each other?" },
  { id: "longTerm", ask: () => "Is this long-term?" },
  { id: "text", ask: (b) => `When should I text ${b}?` },
  { id: "date", ask: () => "Best day for a date?" },
];

// What an aspect between two planets feels like, in behaviour terms.
const PAIR: Record<string, [easy: string, tense: string]> = {
  "Mars|Venus": ["The pull between you is physical and obvious.", "Attraction with sparks: flirting can tip into bickering."],
  "Mars|Mars": ["You fire up the same way and push in the same direction.", "Two drivers, one wheel. Arguments flare fast."],
  "Mars|Saturn": ["One brings drive, the other structure. You get things done.", "One pushes, the other brakes. Expect stalls over plans and pace."],
  "Moon|Moon": ["You feel things the same way, so comfort comes easily.", "You need different things when you're upset."],
  "Moon|Sun": ["One of you lights up what the other feels. A classic pull.", "What one needs and what the other offers don't always line up."],
  "Moon|Saturn": ["Steady and loyal, if a bit serious.", "One of you can feel judged or kept at arm's length."],
  "Mercury|Mercury": ["You get each other's jokes and the way you think.", "You talk past each other. Text tone gets misread."],
  "Mercury|Moon": ["You can talk about feelings without it getting heavy.", "Words land harder than they were meant."],
  "Mercury|Sun": ["Easy conversation; you sharpen each other's ideas.", "Debates turn into who's right."],
  "Mercury|Venus": ["Sweet talk comes naturally.", "Compliments and teasing can be misread."],
  "Mars|Sun": ["You energise each other.", "Ego clashes over who leads."],
  "Moon|Venus": ["Tender and affectionate; it's easy to be soft together.", "Affection shows up in ways the other doesn't read as love."],
  "Saturn|Venus": ["Love that builds slowly and lasts.", "Warmth meets caution. One of you may feel unwanted."],
  "Saturn|Sun": ["Serious about each other; good for commitment.", "One feels controlled, the other unappreciated."],
  "Mars|Moon": ["Protective and passionate with each other.", "Moods and tempers set each other off."],
  "Mars|Mercury": ["Quick, lively banter.", "Words get sharp fast when you disagree."],
};
const pairKey = (a: Point, b: Point) => [a, b].sort().join("|");

function phrases(c: Compatibility, planets: Point[], tone: "easy" | "tense" | "any", n = 2): string[] {
  const out: string[] = [];
  for (const x of c.systems.western.aspects) {
    if (!planets.includes(x.a) && !planets.includes(x.b)) continue;
    if (tone === "easy" && x.tone <= 0) continue;
    if (tone === "tense" && x.tone >= 0) continue;
    const p = PAIR[pairKey(x.a, x.b)];
    if (!p) continue;
    const line = x.tone >= 0 ? p[0] : p[1];
    if (!out.includes(line)) out.push(line);
    if (out.length >= n) break;
  }
  return out;
}

const koota = (c: Compatibility, name: string) => c.systems.vedic.kootas.find((k) => k.name === name)!;
const activeDoshas = (c: Compatibility) => c.systems.vedic.doshas.filter((d) => !d.includes("cancelled"));
const level = (x: number, hi = 65, mid = 45) => (x >= hi ? 2 : x >= mid ? 1 : 0);
const pick = <T,>(x: number, opts: [T, T, T], hi?: number, mid?: number) => opts[2 - level(x, hi, mid)];

const MOOD: Record<string, string> = {
  open: "They're open today. A good day to reach out.",
  slow: "They're slow to respond today. Keep it short.",
  touchy: "They're touchy today. Skip anything that could start an argument.",
  "low-energy": "Their energy is low. Don't push plans or deep talks.",
  intense: "They feel things strongly today. Be gentle.",
  steady: "An ordinary day for them. No need to overthink it.",
};

const CORE: Record<string, string> = {
  nourishing: "your core elements feed each other",
  "same element": "you are made of the same element",
  controlling: "one of your core elements tends to control the other",
};
const ANIMAL: Record<string, string> = {
  "six harmony": "your animal signs are a natural pair",
  "three harmony": "your animal signs get along",
  clash: "your animal signs clash",
  harm: "your animal signs rub each other the wrong way",
  "same sign": "you share an animal sign",
  neutral: "your animal signs are neutral",
};

const pretty = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

export function freeAnswer(id: QuestionId, c: Compatibility, today: DailyFacts, dates: GoodDate[]): Answer {
  const t = c.systems.western.themes;
  const B = c.B.name;
  const v = c.systems.vedic, z = c.systems.bazi;

  switch (id) {
    case "trouble": {
      const f = t.friction;
      const bullets = phrases(c, ["Mars", "Saturn", "Mercury"], "tense");
      const doshas = activeDoshas(c);
      if (doshas.length) bullets.push(`The Vedic check flags ${doshas.join(" and ")}, an old warning sign about clashing temperaments.`);
      if (z.yearBranches.kind === "clash") bullets.push(`Your Chinese signs (${z.A.animal} and ${z.B.animal}) clash: expect stubborn standoffs.`);
      if (!bullets.length) bullets.push(...phrases(c, ["Moon", "Venus", "Mercury"], "easy"), "No big warning signs across the four systems.");
      return {
        verdict: pick(f, ["Some trouble, yes. Mostly clashing styles.", "Normal couple trouble. Nothing wild.", "Not much. This one runs calm."]),
        bullets: bullets.slice(0, 3),
        tip: f >= 65 ? "When it heats up, pause and finish the talk later. Never fight over text." : "Say small annoyances early, before they stack up.",
      };
    }
    case "material": {
      const m = c.readings.marriagePotential;
      const bullets = [`Marriage potential: ${m}/100.`, `Vedic match: ${v.total}/36, ${v.total >= 28 ? "excellent" : v.total >= 18 ? "acceptable" : "low"} by traditional standards.`];
      bullets.push(...phrases(c, ["Saturn", "Jupiter"], "any", 1));
      return {
        verdict: pick(m, [`Yes, ${B} is real long-term material for you.`, "Could be, with effort from both of you.", "More fling than forever, on paper."], 70, 50),
        bullets,
        tip: "Ask what they want life to look like in two years. Their answer tells you more than any chart.",
      };
    }
    case "trust": {
      const secure = Math.round((t.commitment + t.emotional) / 2);
      const gm = koota(c, "Graha Maitri");
      const bullets = [
        `On paper this bond feels ${pick(secure, ["secure", "mostly secure, with wobbles", "uneasy at times"])} (${secure}/100).`,
        `Your Moon signs are ${gm.points >= 4 ? "natural friends" : gm.points >= 2 ? "neutral to each other" : "at odds"}, which shapes how safe you feel together.`,
        ...phrases(c, ["Moon"], "easy", 1),
      ];
      return {
        verdict: "No chart can tell you if someone cheats.",
        bullets,
        tip: "Ask what loyalty means to each of you. Trust is built by what they do, not by their stars.",
      };
    }
    case "chemistry": {
      const ch = c.readings.chemistry;
      const y = koota(c, "Yoni");
      return {
        verdict: pick(ch, ["Very real. People can feel it.", "Real, but it builds slowly.", "Low spark on paper. Comfort over fireworks."]),
        bullets: [
          `Chemistry: ${ch}/100.`,
          ...phrases(c, ["Mars", "Venus"], "any", 2),
          `Vedic physical match (Yoni): ${y.points}/${y.max}.`,
        ].slice(0, 4),
        tip: ch >= 65 ? "Plan something active together: a dance, a walk, a game." : "Slow dates work best: long dinners, long walks.",
      };
    }
    case "talk": {
      const cm = t.communication;
      const bullets = phrases(c, ["Mercury"], "any", 2);
      if (!bullets.length) bullets.push("No strong mind links either way: you'll have to learn each other's style.");
      return {
        verdict: pick(cm, ["Yes, you click when you talk.", "Mostly. Some things get lost in translation.", "Not always. You think in different languages."]),
        bullets: [`Communication: ${cm}/100.`, ...bullets],
        tip: cm >= 65 ? "Voice notes and long calls work well for you two." : "Call instead of texting when it matters. Tone gets lost in text.",
      };
    }
    case "longTerm": {
      const k = c.readings.karmicBond, m = c.readings.marriagePotential;
      const score = Math.round((k + m + v.score) / 3);
      return {
        verdict: pick(score, ["It has the makings of a long story.", "It could go the distance if you both choose it.", "It feels like a chapter, not the whole book."]),
        bullets: [
          `Karmic bond ${k}/100, marriage potential ${m}/100.`,
          `Vedic match ${v.total}/36.`,
          `Chinese chart: ${CORE[z.dayMasters.kind] ?? "your core elements are neutral"}, and ${ANIMAL[z.yearBranches.kind] ?? "your animal signs are neutral"}.`,
        ],
        tip: "Long-term is built on how you handle the first big disagreement. Watch that one closely.",
      };
    }
    case "text": {
      return {
        verdict: `Text ${B} ${today.talkWindow.label}.`,
        bullets: [MOOD[today.mood], `The Moon is in ${today.moonSign} today.`],
        tip: today.mood === "touchy" || today.mood === "low-energy" ? "Keep it light today. Save the big talk." : "Ask a question they'll enjoy answering.",
      };
    }
    case "date": {
      const [best, ...rest] = dates;
      if (!best) return {
        verdict: "Nothing stands out for the rest of this month.",
        bullets: ["No especially lucky days left, and no bad ones either."],
        tip: "Pick a calm weekend afternoon and keep it simple.",
      };
      return {
        verdict: `${pretty(best.date)} looks best.`,
        bullets: ["One of the warmest days of the month for you two.", ...rest.slice(0, 2).map((d) => `Also good: ${pretty(d.date)}.`)],
        tip: "Suggest the plan a day or two before, not on the day.",
      };
    }
  }
}
