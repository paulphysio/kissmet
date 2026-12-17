// Plain-language synastry: turns the engine's aspects, house overlays and
// theme scores into sentences. Every line is written from the two names, so
// "Vee's Venus trine Tide's Mars" reads as what it means for them.
import type { Aspect, AspectName, Chart, Point, Theme } from "@kissmet/engine";
import { signOf } from "@kissmet/engine";

/** Planet order for the chart table and its glyphs (text style, never emoji). */
export const POINTS: Point[] = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "NorthNode", "Ascendant"];
export const GLYPH: Record<Point, string> = {
  Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀︎", Mars: "♂︎",
  Jupiter: "♃", Saturn: "♄", NorthNode: "☊", Ascendant: "AC",
};
export const POINT_NAME: Record<Point, string> = {
  Sun: "Sun", Moon: "Moon", Mercury: "Mercury", Venus: "Venus", Mars: "Mars",
  Jupiter: "Jupiter", Saturn: "Saturn", NorthNode: "North Node", Ascendant: "Rising",
};
/** What each point stands for, as a noun phrase after a possessive. */
export const ROLE: Record<Point, string> = {
  Sun: "core self", Moon: "feelings", Mercury: "way of talking", Venus: "way of loving",
  Mars: "drive and desire", Jupiter: "generosity", Saturn: "sense of duty",
  NorthNode: "life direction", Ascendant: "first impression",
};

const ASPECT_WORD: Record<AspectName, string> = {
  conjunction: "meets", sextile: "supports", square: "clashes with", trine: "flows with", opposition: "faces",
};
const ASPECT_LINE: Record<AspectName, string> = {
  conjunction: "They sit on top of each other, so this link is impossible to ignore.",
  trine: "They flow together without effort.",
  sextile: "They help each other once you make the effort.",
  square: "They push against each other, which brings friction and growth.",
  opposition: "They pull from opposite sides: attraction, and a tug of war.",
};

type Family = "soft" | "hard" | "conj";
const family = (x: Aspect): Family => (x.aspect === "conjunction" ? "conj" : x.tone > 0 ? "soft" : "hard");

/** Written meanings for the pairings that matter most. p1 owns the first planet of the key. */
type Says = (p1: string, p2: string) => string;
const SPECIAL: Record<string, Partial<Record<Family, Says>> & { any?: Says }> = {
  "Sun-Moon": {
    conj: (p1, p2) => `${p1}'s Sun sits on ${p2}'s Moon, one of the strongest long-term links there is. ${p2} feels seen; ${p1} feels at home.`,
    soft: (p1, p2) => `${p1} naturally lights up what ${p2} needs to feel safe. A classic sign of a bond that lasts.`,
    hard: (p1, p2) => `${p1}'s way of being can unsettle ${p2}'s moods. You care, but you often misread each other's feelings.`,
  },
  "Venus-Mars": {
    conj: (p1, p2) => `${p2}'s desire locks onto ${p1}'s charm. This is the classic chemistry link: magnetic and hard to walk away from.`,
    soft: (p1, p2) => `Easy, natural attraction: ${p2} wants exactly what ${p1} finds lovely.`,
    hard: (p1, p2) => `Hot, restless attraction between ${p1} and ${p2}. The spark is real, and so are the arguments it starts.`,
  },
  "Moon-Moon": {
    conj: () => "You feel things the same way. An instant sense of \"you get me\".",
    soft: () => "Your emotional rhythms match. Being together feels restful.",
    hard: () => "You need different things when you're upset. Learn how the other one likes to be comforted.",
  },
  "Sun-Sun": {
    conj: () => "Alike at the core: easy to understand each other, and easy to compete.",
    soft: () => "Your basic natures get along. You like who the other one is.",
    hard: () => "Two strong wills pointing different ways. Respect works better than winning.",
  },
  "Mercury-Mercury": {
    conj: () => "You think on the same wavelength and talk for hours.",
    soft: () => "Talking is easy. You finish each other's thoughts.",
    hard: () => "You think differently and can talk past each other. Check what was meant before reacting.",
  },
  "Venus-Venus": {
    conj: () => "Shared taste and the same way of showing affection.",
    soft: () => "You enjoy the same things and show love in similar ways.",
    hard: () => "Different tastes and love languages. Learn theirs instead of guessing.",
  },
  "Mars-Mars": {
    conj: () => "Same pace, same fire: great teammates, explosive rivals.",
    soft: () => "Your energy matches. You make a good team when there's something to do.",
    hard: () => "Competing drives, so fights flare fast. Aim that energy at something you do together.",
  },
  "Moon-Mars": {
    soft: (p1, p2) => `${p2}'s passion makes ${p1} feel protected and alive.`,
    conj: (p1, p2) => `${p2} stirs ${p1}'s feelings strongly, for better and for worse.`,
    hard: (p1, p2) => `${p2} can hurt ${p1}'s feelings in the heat of the moment, often without meaning to.`,
  },
  "Mars-Saturn": {
    soft: (p1, p2) => `${p2} gives shape to ${p1}'s drive. Together you get things done.`,
    conj: (p1, p2) => `${p2} slows ${p1} down. Useful for building something, frustrating day to day.`,
    hard: (p1, p2) => `${p1} pushes and ${p2} blocks. This is the most frustrating link in synastry, so name it when it happens.`,
  },
  "Mercury-Moon": {
    soft: (p1, p2) => `${p1} knows how to talk to ${p2}'s feelings.`,
    conj: (p1, p2) => `${p1} puts ${p2}'s feelings into words.`,
    hard: (p1, p2) => `${p1}'s words can land harder on ${p2} than intended.`,
  },
};

/** A one-line title such as "Vee's Venus flows with Tide's Mars". */
export function aspectTitle(x: Aspect, A: string, B: string) {
  return `${A}'s ${POINT_NAME[x.a]} ${ASPECT_WORD[x.aspect]} ${B}'s ${POINT_NAME[x.b]}`;
}

/** What the link means for the two of them. */
export function aspectMeaning(x: Aspect, A: string, B: string): string {
  const fam = family(x);
  // Keys are written in a natural order ("Venus-Mars"); p1 owns the first planet.
  const aFirst = Boolean(SPECIAL[`${x.a}-${x.b}`]);
  const special = SPECIAL[`${x.a}-${x.b}`] ?? SPECIAL[`${x.b}-${x.a}`];
  if (special) {
    const say = special[fam] ?? special.any;
    if (say) return say(aFirst ? A : B, aFirst ? B : A);
  }
  const roleA = `${A}'s ${ROLE[x.a]}`, roleB = `${B}'s ${ROLE[x.b]}`;
  for (const [heavy, word] of [["Saturn", "Saturn"], ["Jupiter", "Jupiter"], ["NorthNode", "Node"]] as const) {
    if (x.a !== heavy && x.b !== heavy) continue;
    if (x.a === heavy && x.b === heavy) break;
    const owner = x.a === heavy ? A : B;
    const other = x.a === heavy ? roleB : roleA;
    if (word === "Saturn") {
      return fam === "hard"
        ? `${owner} can feel like a weight on ${other}: criticism, coldness or too much duty. It holds you together, but it can chill things.`
        : `${owner} brings steadiness to ${other}. A "built to last" link.`;
    }
    if (word === "Jupiter") {
      return fam === "hard"
        ? `${owner} encourages ${other} a bit too much: overdoing it, overpromising.`
        : `${owner} makes ${other} feel bigger and luckier. A generous link.`;
    }
    return fam === "hard"
      ? `${other} touches ${owner}'s life direction. It feels fated, and it comes with lessons.`
      : `${other} touches ${owner}'s life direction. A "we were meant to meet" link.`;
  }
  return `${roleA} and ${roleB}: ${ASPECT_LINE[x.aspect].charAt(0).toLowerCase()}${ASPECT_LINE[x.aspect].slice(1)}`;
}

/** How tight the link is, from its orb. */
export function closeness(x: Aspect) {
  return x.orb < 1 ? "exact" : x.strength >= 0.5 ? "strong" : "light";
}

export const isEasy = (x: Aspect) => x.tone > 0;

/** House areas, and what it means when w's planet lands in o's house. */
type Line = (w: string, o: string) => string;
const HOUSE: Record<number, [string, Line]> = {
  1: ["self and looks", (w, o) => `${o} notices ${w} instantly and takes ${w} personally.`],
  2: ["money and values", (w, o) => `${w} affects what ${o} values and how ${o} spends.`],
  3: ["talk and daily life", (w, o) => `${w} becomes part of ${o}'s everyday conversation.`],
  4: ["home and family", (w, o) => `With ${w}, ${o} feels at home, or wants to build one.`],
  5: ["romance and play", (w, o) => `${w} brings fun, flirting and romance into ${o}'s life.`],
  6: ["routines and health", (w, o) => `${w} shapes ${o}'s habits and daily rhythm.`],
  7: ["partnership", (w, o) => `${o} sees ${w} as a partner. One of the classic marriage placements.`],
  8: ["intimacy and deep change", (w, o) => `Intense and private: ${w} changes ${o} deeply.`],
  9: ["beliefs and travel", (w, o) => `${w} widens ${o}'s world and beliefs.`],
  10: ["career and reputation", (w, o) => `${w} influences ${o}'s ambitions and public life.`],
  11: ["friends and hopes", (w, o) => `${w} feels like a friend first to ${o}, and you share hopes.`],
  12: ["secrets and the hidden", (w, o) => `A quiet, hidden pull that ${o} finds hard to explain.`],
};
const VERB: Partial<Record<Point, string>> = {
  Sun: "lights up", Moon: "feels at home in", Venus: "brings sweetness to", Mars: "stirs up",
};
export const LOVE_HOUSES = new Set([1, 5, 7, 8]);

export function overlayText(o: { planet: Point; owner: "A" | "B"; house: number }, A: string, B: string) {
  const [area, line] = HOUSE[o.house];
  const who = o.owner === "A" ? A : B, other = o.owner === "A" ? B : A;
  return {
    title: `${who}'s ${POINT_NAME[o.planet]} ${VERB[o.planet] ?? "lands in"} ${other}'s ${area}`,
    meaning: line(who, other),
    house: o.house,
  };
}

export const THEMES: [Theme, string, string][] = [
  ["chemistry", "Chemistry", "Physical pull and spark."],
  ["emotional", "Emotional bond", "Feeling understood and safe."],
  ["communication", "Communication", "How easily you talk."],
  ["commitment", "Commitment", "Staying power over the years."],
  ["karmic", "Karmic pull", "The sense you were meant to meet."],
  ["luck", "Luck together", "Whether you bring each other luck."],
  ["friction", "Friction", "How often you clash. Lower is calmer."],
];

/** "Leo 14°" for a point in a chart, or null when it wasn't computed. */
export function placement(chart: Chart, p: Point) {
  const lon = chart.lon[p];
  if (lon === undefined) return null;
  return `${signOf(lon)} ${Math.floor(lon % 30)}°`;
}
