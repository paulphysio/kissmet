// Dating advice for a match: lucky charm (peace and prosperity), how to
// impress them first, green and red flags, and the bottom line. Built from
// the two charts only, so the same pair always gets the same advice.
import { elementOf, type Compatibility, type Element, type Point } from "@kissmet/engine";
import { aspectMeaning, isEasy } from "./synastry";

const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));
const avg = (...xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const el = (c: Compatibility["B"]["chart"], p: Point, fallback: Element): Element =>
  c.lon[p] === undefined ? fallback : elementOf(c.lon[p]!);

// ---- Lucky charm ------------------------------------------------------------------

export interface Charm { score: number; peace: number; prosperity: number; title: string; text: string; tip: string }

export function luckyCharm(c: Compatibility): Charm {
  const t = c.systems.western.themes, z = c.systems.bazi;
  const peace = clamp(avg(100 - t.friction, t.emotional, c.systems.vedic.score, z.score));
  const prosperity = clamp(avg(t.luck, z.complement * 100, c.systems.numerology.score, t.commitment));
  const score = c.readings.luckyCharm;
  const B = c.B.name;
  const [title, text] = score >= 75
    ? ["Lucky charm", `${B} is likely to bring calm and growth into your life.`]
    : score >= 55
      ? ["Mixed fortune", `Some peace, some turbulence with ${B}. Go slowly and watch the pattern.`]
      : ["Not a lucky charm", `The signs point to stress more than luck with ${B}. You can step back early.`];
  const tip = peace < prosperity
    ? "Peace is the weak spot: agree how you'll handle arguments before the first one."
    : prosperity < peace
      ? "Prosperity is the weak spot: talk about money, plans and ambition early."
      : "Peace and prosperity are balanced. Keep doing what works.";
  return { score, peace, prosperity, title, text, tip };
}

// ---- Impress them first --------------------------------------------------------------

const FIRST_DATE: Record<Element, [string, string]> = {
  fire: ["A walk and street food, then somewhere new", "They light up with movement and surprise."],
  earth: ["A long meal somewhere calm and well made", "They notice quality, comfort and effort."],
  air: ["A bookshop or gallery, then drinks and a long talk", "Conversation is the date for them."],
  water: ["A late dinner somewhere quiet and dim", "They want depth, not noise."],
};
const TRIP: Record<Element, string> = {
  fire: "Three days somewhere new, with little planned",
  earth: "A countryside stay with good food",
  air: "A city break with museums and cafés",
  water: "Two nights by the sea or a lake",
};
const IMPRESS: Record<Element, string> = {
  fire: "Be direct, make them laugh and show some nerve.",
  earth: "Be on time, plan it well and remember the small things.",
  air: "Be curious, ask good questions and keep the banter going.",
  water: "Be fully present, remember what they told you and be someone they can trust.",
};
const SKIP: Record<Element, string> = {
  fire: "Possessiveness and over-planning every minute.",
  earth: "Last-minute changes and rushing them.",
  air: "Clinginess and long silences.",
  water: "Coldness, sarcasm and pushing for a label too soon.",
};

export interface Impress { date: string; why: string; trip: string; when: string; impress: string; skip: string; pace: string }

export function impress(c: Compatibility): Impress {
  const venus = el(c.B.chart, "Venus", "earth");
  const jup = el(c.B.chart, "Jupiter", venus);
  const moon = el(c.B.chart, "Moon", venus);
  const s = c.overall;
  return {
    date: FIRST_DATE[venus][0],
    why: `${FIRST_DATE[venus][1]} (${c.B.name}'s Venus is in a ${venus} sign.)`,
    trip: s < 50 ? "Not yet. Get to know each other at home first." : TRIP[jup],
    when: s >= 70 ? "After about 3 to 4 weeks" : s >= 50 ? "After about 5 to 6 weeks" : "Look again after 8 weeks",
    impress: IMPRESS[venus],
    skip: SKIP[moon],
    pace: s >= 70 ? "You can move faster. Talking about being exclusive around week four works."
      : s >= 50 ? "Keep it casual for about five weeks, then talk about where this is going."
        : "Go slow. Wait about eight weeks. If they keep avoiding plans, step back.",
  };
}

// ---- Flags and the bottom line -----------------------------------------------------------

const SYSTEM_NAME: Record<string, string> = { western: "Western astrology", vedic: "Vedic matching", bazi: "BaZi", numerology: "Numerology", blood: "Blood group" };

export interface Flags { green: string[]; red: string[] }

/** The three easiest and three hardest links between the charts, in words. */
export function flags(c: Compatibility): Flags {
  const A = c.A.name, B = c.B.name;
  const asp = c.systems.western.aspects;
  const green = asp.filter(isEasy).slice(0, 3).map((x) => aspectMeaning(x, A, B));
  const red = asp.filter((x) => x.tone < 0).slice(0, 3).map((x) => aspectMeaning(x, A, B));
  return {
    green: green.length ? green : ["No standout easy links. What works here is built, not given."],
    red: red.length ? red : ["No standout hard links between your charts."],
  };
}

export interface BottomLine { verdict: string; strongest: string; weakest: string; tip: string }

export function bottomLine(c: Compatibility): BottomLine {
  const scores = Object.entries({
    western: c.systems.western.score, vedic: c.systems.vedic.score, bazi: c.systems.bazi.score,
    numerology: c.systems.numerology.score, ...(c.systems.blood !== undefined ? { blood: c.systems.blood } : {}),
  }).sort((x, y) => y[1] - x[1]);
  const [hi, lo] = [scores[0], scores[scores.length - 1]];
  const t = c.systems.western.themes;
  const weakTheme = (["communication", "emotional", "commitment"] as const).reduce((a, b) => (t[b] < t[a] ? b : a));
  const TIP = {
    communication: "Say things plainly and check what the other heard. Most of your fights will be misunderstandings.",
    emotional: "Ask how they feel, not only what they think. Your emotional needs differ.",
    commitment: "Talk about what you both want long term before you get too attached.",
  };
  const s = c.overall;
  return {
    verdict: s >= 75 ? "A rare fit. Protect it." : s >= 60 ? "A strong pull with real work in places." : s >= 45 ? "Workable, if you both make the effort." : "Hard mode. Go in with your eyes open.",
    strongest: `${SYSTEM_NAME[hi[0]]} (${hi[1]})`,
    weakest: `${SYSTEM_NAME[lo[0]]} (${lo[1]})`,
    tip: TIP[weakTheme],
  };
}
