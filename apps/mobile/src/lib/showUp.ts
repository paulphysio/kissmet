// "How you two show up": the full report's real-life scenarios. Built only
// from the two charts (planet elements and modes, the links between them and
// the theme scores), so the same pair always gets the same report. Every
// line names who does what, and every section ends with what each of you can do.
import { elementOf, type Aspect, type Compatibility, type Element, type Point } from "@kissmet/engine";
import { aspectMeaning } from "./synastry";

export type Mode = "cardinal" | "fixed" | "mutable";
export type AreaId = "communication" | "conflict" | "dates" | "stress" | "longTerm" | "romance";

export interface Area {
  id: AreaId;
  title: string;
  score: number; // 0–100, higher is easier
  verdict: "A strength" | "Workable" | "Needs work";
  /** What happens between you, in a few plain sentences. */
  story: string[];
  /** Chart links behind it, already in words. Empty when none touch this area. */
  links: string[];
  /** What to do, addressed to each person in turn. */
  todo: { who: string; text: string }[];
}

export interface ShowUpReport {
  A: string;
  B: string;
  headline: string;
  easiest: AreaId;
  hardest: AreaId;
  areas: Area[];
}

const MODES: Mode[] = ["cardinal", "fixed", "mutable"];
const modeOf = (lon: number): Mode => MODES[Math.floor(lon / 30) % 3];
const FRIENDLY = new Set(["fire-air", "air-fire", "earth-water", "water-earth"]);
const fit = (x: Element, y: Element) => (x === y ? "same" : FRIENDLY.has(`${x}-${y}`) ? "friendly" : "different");

// ---- how each element behaves, per area --------------------------------------

const TALK: Record<Element, string> = {
  fire: "says things fast and straight, and thinks out loud",
  earth: "talks when there's a point to make and prefers plans to theories",
  air: "loves trading ideas, texts a lot and needs banter",
  water: "reads tone more than words and says the important things indirectly",
};
const REACH: Record<Element, string> = {
  fire: "get to the point and keep it lively. Long, careful messages lose them.",
  earth: "be concrete. Give details, make a plan and do what you said.",
  air: "stay curious and reply. Silence reads as rejection to them.",
  water: "mind your tone and ask how they feel, not only what they think.",
};
const FIGHT: Record<Element, string> = {
  fire: "flares up fast and gets over it just as fast",
  earth: "goes quiet and stubborn, and holds their ground",
  air: "argues with logic and can turn cool and distant",
  water: "takes it personally and may withdraw or sting, and remembers",
};
const CALM: Record<Element, string> = {
  fire: "let them blow off steam, then talk once it passes. It passes quickly.",
  earth: "don't demand an answer on the spot. Give them a day, then come back to it.",
  air: "keep it fair and logical. Guilt trips make them check out.",
  water: "lead with reassurance and never laugh at what they feel.",
};
const COPE: Record<Element, string> = {
  fire: "needs to move, act or vent, and hates being smothered",
  earth: "goes into fix-it mode and needs routine, food and practical help",
  air: "needs to talk it through, or space to think it over alone",
  water: "needs closeness and reassurance, and soaks up the other person's mood",
};
const SUPPORT: Record<Element, string> = {
  fire: "get them moving: a walk, a plan, something to do.",
  earth: "do something practical: food, an errand, taking one task off them.",
  air: "listen while they talk it out, or give them room and check in later.",
  water: "be there in person. Reassurance helps more than advice.",
};
const LOVES: Record<Element, string> = {
  fire: "adventure, surprises and being chosen boldly",
  earth: "good food, touch, comfort and someone reliable",
  air: "conversation, wit and a social life together",
  water: "emotional depth, privacy and feeling truly known",
};
const PURSUES: Record<Element, string> = {
  fire: "chases openly and says what they want",
  earth: "moves slowly and shows interest by doing things for you",
  air: "flirts with words and keeps it playful",
  water: "waits for clear signals, then goes all in",
};
const FEEL_LOVED: Record<Element, string> = {
  fire: "plan something new and make it clear you picked them.",
  earth: "show up on time, cook or bring something, and be steady.",
  air: "keep the conversation going and bring them into your world.",
  water: "remember the small things they told you and make time alone together.",
};
/** Date ideas for each pair of Venus elements (key sorted). */
const DATE: Record<string, string> = {
  "fire-fire": "something with a rush: a dance class, a race, a spontaneous trip",
  "earth-earth": "a long dinner somewhere good, or cooking a proper meal together",
  "air-air": "a talk, a gallery, a quiz night, anywhere with ideas and people",
  "water-water": "somewhere quiet and private: music, a film at home, a walk by water",
  "air-fire": "a night out with friends, a show or a festival",
  "earth-water": "a slow day: a market, a home-cooked meal, a garden",
  "earth-fire": "something active with good food at the end: a hike, then dinner",
  "fire-water": "an adventure with a soft landing: a day trip, then a quiet evening",
  "air-earth": "a museum or bookshop, then somewhere good to eat and talk",
  "air-water": "a film or concert, then a long talk somewhere quiet",
};
const PAIR_MODE: Record<string, string> = {
  "cardinal-cardinal": "You're both starters who like to lead. Life together moves fast, and you'll both want the final say.",
  "fixed-fixed": "You're both keepers. It's rock solid once settled, and a standoff when you disagree.",
  "mutable-mutable": "You both adapt easily, so daily life is light, but nobody steers the big decisions.",
  "cardinal-fixed": "One of you starts things and the other keeps them going. A good split, as long as change doesn't feel like a threat.",
  "cardinal-mutable": "One of you sets the direction and the other adjusts. It works while the leader listens.",
  "fixed-mutable": "One of you is the anchor and the other brings change. Each keeps the other from getting stuck or drifting.",
};
const MODE_TIP: Record<string, string> = {
  "cardinal-cardinal": "split the decisions by area (money, home, plans) so you're not both steering everything.",
  "fixed-fixed": "agree to revisit big disagreements after a week instead of digging in.",
  "mutable-mutable": "pick one person to own each big decision, or nothing gets decided.",
  "cardinal-fixed": "give warning before you change plans, and say why.",
  "cardinal-mutable": "ask what they want before deciding, even when they say \"either is fine\".",
  "fixed-mutable": "keep a few fixed rituals together, and leave the rest open.",
};

// ---- helpers ------------------------------------------------------------------

const PHRASE: Record<AreaId, string> = {
  communication: "talking things through", conflict: "arguments", dates: "planning time together",
  stress: "bad days", longTerm: "the long haul", romance: "romance",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const verdictOf =(score: number): Area["verdict"] => (score >= 68 ? "A strength" : score >= 48 ? "Workable" : "Needs work");
const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));
const FIT_BONUS = { same: 8, friendly: 6, different: -8 } as const;

/** The strongest links that involve one of `must` and otherwise only `pts`,
 *  written out. Each link is used once across the whole report. */
function linksFor(asps: Aspect[], must: Point[], pts: Point[], used: Set<Aspect>, A: string, B: string, keep: (x: Aspect) => boolean = () => true) {
  const ok = (p: Point) => must.includes(p) || pts.includes(p);
  const out = asps.filter((x) => !used.has(x) && (must.includes(x.a) || must.includes(x.b)) && ok(x.a) && ok(x.b) && keep(x)).slice(0, 2);
  for (const x of out) used.add(x);
  return out.map((x) => aspectMeaning(x, A, B));
}

/** "Vee says… Tide says…", or "Each of you says…" when they're alike. */
function both(A: string, B: string, a: Element, b: Element, table: Record<Element, string>, lead = "") {
  return a === b ? `${lead}${lead ? "each" : "Each"} of you ${table[a]}.` : `${lead}${A} ${table[a]}. ${B} ${table[b]}.`;
}
/** Advice for each person, merged into one line for both when it would be the same. */
function advice(A: string, B: string, a: Element, b: Element, say: (other: string, el: Element) => string) {
  return a === b ? [{ who: "Both", text: say("each other", a) }] : [{ who: A, text: say(B, b) }, { who: B, text: say(A, a) }];
}

export function showUp(c: Compatibility): ShowUpReport {
  const A = c.A.name, B = c.B.name;
  const la = c.A.chart.lon, lb = c.B.chart.lon;
  const el = (l: Partial<Record<Point, number>>, p: Point) => elementOf(l[p]!);
  const w = c.systems.western;
  const t = w.themes;
  const asps = w.aspects;
  const areas: Area[] = [];
  const used = new Set<Aspect>();

  // Communication: Mercury.
  {
    const a = el(la, "Mercury"), b = el(lb, "Mercury"), f = fit(a, b);
    areas.push({
      id: "communication", title: "Communication",
      score: clamp(t.communication + FIT_BONUS[f]),
      verdict: "A strength",
      story: [
        both(A, B, a, b, TALK),
        f === "same" ? "You talk the same way, so you rarely need to explain yourselves."
          : f === "friendly" ? "Different styles, but they fit: one sparks and the other builds on it."
          : "Your styles are far apart, so a lot gets lost between what was said and what was heard.",
      ],
      links: linksFor(asps, ["Mercury"], ["Moon", "Sun", "Venus", "Mars", "Jupiter", "Saturn"], used, A, B),
      todo: advice(A, B, a, b, (o, e) => `When you talk to ${o}, ${REACH[e]}`),
    });
  }

  // Conflict: Mars, with the Moon for recovery.
  {
    const a = el(la, "Mars"), b = el(lb, "Mars"), f = fit(a, b);
    const pairLine = a === "fire" && b === "fire" ? "Two quick tempers: loud fights that blow over fast. Don't say what you can't take back."
      : a === "water" && b === "water" ? "You both go quiet and hurt. Fights can sit unspoken for days, so someone has to break the silence."
      : (a === "fire" && b === "water") || (a === "water" && b === "fire") ? "One flares and the other wounds. Speed meets sensitivity, so the fast one needs to slow down."
      : f === "different" ? "You fight in different ways, so each of you thinks the other one is fighting unfairly."
      : "You fight in a similar rhythm, which makes it easier to cool down together.";
    areas.push({
      id: "conflict", title: "Conflict",
      score: clamp(100 - t.friction + FIT_BONUS[f] / 2),
      verdict: "A strength",
      story: [both(A, B, a, b, FIGHT, "When upset, "), pairLine],
      links: linksFor(asps, ["Mars", "Saturn"], ["Sun", "Moon", "Mercury", "Venus"], used, A, B, (x) => x.tone < 0 || x.aspect === "conjunction"),
      todo: advice(A, B, a, b, (o, e) => o === "each other" ? `When one of you is upset, the other should ${CALM[e].charAt(0).toLowerCase()}${CALM[e].slice(1)}` : `When ${o} is upset, ${CALM[e]}`),
    });
  }

  // Dates: Venus.
  {
    const a = el(la, "Venus"), b = el(lb, "Venus"), f = fit(a, b);
    const idea = DATE[[a, b].sort().join("-")];
    areas.push({
      id: "dates", title: "Dates",
      score: clamp(t.chemistry * 0.6 + (f === "different" ? 45 : 75) * 0.4),
      verdict: "A strength",
      story: [
        a === b ? `You both enjoy ${LOVES[a]}.` : `${A} enjoys ${LOVES[a]}. ${B} enjoys ${LOVES[b]}.`,
        f === "different" ? "You want different things from a night out, so take turns choosing." : "You enjoy the same kind of time together, so planning is easy.",
        `A date that suits you both: ${idea}.`,
      ],
      links: linksFor(asps, ["Venus"], ["Mars", "Jupiter", "Sun", "Moon", "Ascendant"], used, A, B),
      todo: a === b
        ? [{ who: "Both", text: `Take turns planning, and keep surprising each other: you're easy to please, so it's easy to get lazy.` }]
        : advice(A, B, a, b, (o, e) => `Plan one date around what ${o} enjoys: ${LOVES[e]}.`),
    });
  }

  // Stress: Moon.
  {
    const a = el(la, "Moon"), b = el(lb, "Moon"), f = fit(a, b);
    areas.push({
      id: "stress", title: "Under stress",
      score: clamp(t.emotional + FIT_BONUS[f] - Math.max(0, t.friction - 60) / 2),
      verdict: "A strength",
      story: [
        both(A, B, a, b, COPE, "Under pressure, "),
        f === "different"
          ? "What helps one of you is the opposite of what helps the other, so you can make each other's bad days worse without meaning to."
          : "You cope in compatible ways, so you can lean on each other when things go wrong.",
      ],
      links: linksFor(asps, ["Moon"], ["Moon", "Saturn", "Sun", "Mars", "Mercury", "Venus"], used, A, B),
      todo: advice(A, B, a, b, (o, e) => o === "each other" ? `When one of you is stressed, ${SUPPORT[e]}` : `When ${o} is stressed, ${SUPPORT[e]}`),
    });
  }

  // Long-term living: Sun modes, Saturn, commitment.
  {
    const ma = modeOf(la.Sun!), mb = modeOf(lb.Sun!);
    const k = [ma, mb].sort((x, y) => MODES.indexOf(x) - MODES.indexOf(y)).join("-");
    const saturn = asps.filter((x) => x.a === "Saturn" || x.b === "Saturn");
    const heavy = saturn.filter((x) => x.tone < 0).length, steady = saturn.length - heavy;
    const vedic = c.systems.vedic.total;
    areas.push({
      id: "longTerm", title: "Living together, long term",
      score: clamp(t.commitment * 0.6 + (vedic / 36) * 100 * 0.25 + (steady - heavy) * 4 + 8),
      verdict: "A strength",
      story: [
        PAIR_MODE[k],
        steady > heavy ? "Saturn ties your charts together in steady ways: this is the kind of pair that builds something."
          : heavy > 0 ? "Saturn puts some weight between you: duty, criticism or coldness can creep in once the excitement settles."
          : "No strong Saturn ties, so staying power comes from choices you make, not from the charts.",
        `Traditional Vedic matching gives you ${vedic} of 36 points${vedic >= 18 ? ", the usual bar for marriage" : ", under the usual bar of 18 for marriage"}.`,
      ],
      links: linksFor(asps, ["Saturn", "NorthNode"], ["Sun", "Moon", "Venus", "Ascendant", "Jupiter"], used, A, B),
      todo: [
        { who: "Both", text: cap(MODE_TIP[k]) },
        { who: "Both", text: heavy > steady ? "Say thank you out loud. Criticism builds up quietly in this pairing." : "Keep one ritual that's only yours: a weekly dinner, a walk, a call." },
      ],
    });
  }

  // Romance style: Venus and Mars of each.
  {
    const va = el(la, "Venus"), vb = el(lb, "Venus"), ma = el(la, "Mars"), mb = el(lb, "Mars");
    areas.push({
      id: "romance", title: "Romance style",
      score: clamp(t.chemistry * 0.5 + t.emotional * 0.5),
      verdict: "A strength",
      story: [
        `${A} ${PURSUES[ma]}, and feels loved through ${LOVES[va]}.`,
        `${B} ${PURSUES[mb]}, and feels loved through ${LOVES[vb]}.`,
        ma === "water" && mb === "water" ? "You both wait for the other to move first. Someone has to go first."
          : ma === "fire" && mb === "fire" ? "You both chase, which makes for a fast, bold start."
          : "",
      ].filter(Boolean),
      links: linksFor(asps, ["Venus", "Mars"], ["Sun", "Moon", "Ascendant", "Venus", "Mars"], used, A, B),
      todo: advice(A, B, va, vb, (o, e) => `To make ${o} feel loved, ${FEEL_LOVED[e]}`),
    });
  }

  for (const x of areas) x.verdict = verdictOf(x.score);
  const sorted = [...areas].sort((x, y) => y.score - x.score);
  const easiest = sorted[0], hardest = sorted[sorted.length - 1];
  const headline = easiest.score - hardest.score < 8
    ? `${A} and ${B} are fairly even across the board, with no single area much harder than the rest.`
    : `${A} and ${B} come easiest in ${PHRASE[easiest.id]}. ${cap(PHRASE[hardest.id])} will take the most work.`;

  return { A, B, headline, easiest: easiest.id, hardest: hardest.id, areas };
}
