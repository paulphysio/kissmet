// Per-system detail pages ("Western astrology", "Numerology", ...) for you or
// a saved person, plus the love blueprint. Text is written to "you" and turned
// into "they" for other people. Much of the wording is from Vipasana's design.
import { ANIMALS, elementOf, signOf, SIGNS, type Element, type Profile, type BloodGroup } from "@kissmet/engine";
import { MAJOR, type Card } from "./tarot";
import { bodyRead, MARS_STYLE, VENUS_STYLE } from "./libido";

export type SystemKey = "west" | "num" | "bazi" | "tarot" | "palm" | "face" | "blood" | "love" | "intim" | "libido";
export const SYSTEMS: [SystemKey, string][] = [
  ["west", "Western astrology"], ["num", "Numerology"], ["bazi", "BaZi"], ["tarot", "Tarot"],
  ["palm", "Palmistry"], ["face", "Face reading"], ["blood", "Blood group"], ["love", "Love blueprint"],
  ["intim", "Sex & intimacy"], ["libido", "Libido"],
];
/** Adults-only pages, shown only on your own profile. */
export const ADULT_ONLY = new Set<SystemKey>(["intim", "libido"]);

export interface Row { title: string; text: string }

/** "You need" → "They need", for pages about someone else. */
export function toThem(s: string): string {
  return s
    .replace(/\byourself\b/g, "themselves").replace(/\bYourself\b/g, "Themselves")
    .replace(/\byou're\b/g, "they're").replace(/\bYou're\b/g, "They're")
    // "you" as an object: after a preposition or verb, or at the end of a clause.
    .replace(/\b(to|with|for|about|around|near|know|see|suits|love|want|need|choose|ignore|dim) you\b/g, "$1 them")
    .replace(/\byou(?=[.,;:!?)]|$)/g, "them")
    .replace(/\byou\b/g, "they").replace(/\bYou\b/g, "They")
    .replace(/\byour\b/g, "their").replace(/\bYour\b/g, "Their");
}

const signIdx = (s: string) => SIGNS.indexOf(s as (typeof SIGNS)[number]);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// ---- Western ------------------------------------------------------------------------

// Per sun sign: in love, strengths, shadow, work and money, advice.
const SIGN_DETAIL: [string, string, string, string, string][] = [
  ["Direct and fast. You love the chase.", "Courage, drive, honesty.", "Impatience and picking fights.", "You start things and need finishers around you.", "Slow down before you reply."],
  ["Loyal and sensual. Slow to trust, slow to leave.", "Steady, patient, reliable.", "Stubbornness and possessiveness.", "You build wealth steadily and hate risk.", "Change one habit on purpose."],
  ["You need talk and variety, and bore easily.", "Quick mind, charm, humour.", "Restlessness and mixed messages.", "Good with ideas and people, but your focus scatters.", "Finish one thing before the next."],
  ["Deeply caring. You need safety before you open up.", "Intuition, loyalty, care.", "Moods and clinging to the past.", "You protect money and people.", "Say the feeling, not the hint."],
  ["Warm and generous. You want to be chosen.", "Confidence, heart, leadership.", "Pride and needing applause.", "You shine in visible roles.", "Praise others first."],
  ["You show love through acts, and turn critical when anxious.", "Precision, service, good sense.", "Over-criticism and worry.", "Excellent with systems and detail.", "Let good be enough."],
  ["Romantic and fair. You avoid conflict.", "Charm, balance, taste.", "Indecision and people-pleasing.", "Strong in partnerships and design.", "Decide, then own it."],
  ["All in or nothing. You test loyalty.", "Depth, focus, resilience.", "Jealousy and secrecy.", "Strong at research, money and power.", "Ask, don't test."],
  ["You need freedom and honesty, and hate control.", "Optimism, curiosity, courage.", "Bluntness and fear of commitment.", "You thrive with travel and big goals.", "Keep one promise a week."],
  ["Serious and loyal. You show love through effort.", "Discipline, ambition, patience.", "Coldness and overwork.", "You climb steadily and are strong with money.", "Schedule rest and play."],
  ["You need a friend first, and fear being owned.", "Originality, independence, vision.", "Detachment and fixed views.", "You innovate and dislike rules.", "Show feeling, even a little."],
  ["Dreamy and devoted. You give too much.", "Empathy, imagination, compassion.", "Escapism and blurry boundaries.", "Creative, but you need structure for money.", "Set one clear boundary."],
];
const MOON_NEEDS: Record<Element, string> = { fire: "action and warmth", earth: "stability and comfort", air: "space and conversation", water: "closeness and safety" };
const TALK: Record<Element, string> = {
  fire: "You say it fast and straight, and think out loud.",
  earth: "You talk when there's a point, and prefer plans to theories.",
  air: "You love trading ideas, text a lot and need banter.",
  water: "You read tone more than words, and say important things indirectly.",
};
const RISING: Record<Element, string> = {
  fire: "First impression: bold and lively.",
  earth: "First impression: calm and capable.",
  air: "First impression: friendly and clever.",
  water: "First impression: gentle and a little mysterious.",
};

function west(p: Profile): Row[] {
  const c = p.chart.lon;
  const sun = p.bigThree.sun, i = signIdx(sun), d = SIGN_DETAIL[i];
  const moonEl = elementOf(c.Moon ?? 0);
  const rows: Row[] = [
    { title: `Sun in ${sun}`, text: `Your core self. ${d[0]}` },
    { title: "Strengths", text: d[1] },
    { title: "Shadow side", text: d[2] },
    { title: "Work and money", text: d[3] },
    { title: `Moon in ${p.bigThree.moon}`, text: `Underneath, you want ${MOON_NEEDS[moonEl]}.` },
  ];
  if (p.bigThree.rising) rows.push({ title: `Rising in ${p.bigThree.rising}`, text: RISING[elementOf(c.Ascendant ?? 0)] });
  rows.push(
    { title: `Mercury in ${signOf(c.Mercury ?? 0)}`, text: TALK[elementOf(c.Mercury ?? 0)] },
    { title: `Venus in ${signOf(c.Venus ?? 0)}`, text: VENUS_STYLE[Math.floor((c.Venus ?? 0) / 30) % 12] },
    { title: `Mars in ${signOf(c.Mars ?? 0)}`, text: MARS_STYLE[Math.floor((c.Mars ?? 0) / 30) % 12] },
    { title: "Advice", text: d[4] },
  );
  return rows;
}

// ---- Numerology --------------------------------------------------------------------------

const PATH: Record<number, [string, string, string, string]> = {
  1: ["The leader. Independent.", "You want a partner who doesn't compete with you.", "Founder energy: you work best alone or in charge.", "Listening and asking for help."],
  2: ["The peacemaker. You read people.", "Devoted and sensitive.", "Best in teams, care or mediation.", "Over-pleasing and self-doubt."],
  3: ["Expressive and social.", "Playful and flirty. You need fun.", "Creative, media and talking work.", "Scattered energy and mood swings."],
  4: ["The builder. Practical.", "Loyal, slow and steady.", "Systems, property and craft.", "Rigidity and overwork."],
  5: ["The free spirit. You seek change.", "Exciting, but you fear being tied down.", "Travel, sales and variety.", "Restlessness and overdoing it."],
  6: ["The caretaker. Responsible.", "Family-minded and devoted.", "Teaching, health, home and community.", "Carrying everyone else's load."],
  7: ["The thinker and seeker.", "You need space and depth, and trust slowly.", "Research, tech and spiritual work.", "Isolation and over-analysing."],
  8: ["Power and results.", "You love hard and need respect.", "Business, finance and leadership.", "Control, and balancing work with life."],
  9: ["The giver. An old soul.", "Generous and idealistic, and slow to let go.", "Healing, art and causes.", "Endings and resentment."],
  11: ["Intuitive and intense.", "Deep, electric and sensitive.", "Inspiring others through creative or healing work.", "Nerves and self-doubt."],
  22: ["The master builder.", "You want a partner in a big vision.", "Large projects that help many people.", "The pressure of huge potential."],
  33: ["The teacher and healer.", "Selfless and nurturing.", "Guiding, healing and teaching.", "Burnout from giving too much."],
};
const YEAR: Record<number, string> = {
  1: "Start something. Be bold.", 2: "A slow partnership year. Wait and listen.", 3: "Social and creative. Say yes to invitations.",
  4: "Build and tidy: work, health and money basics.", 5: "Change and travel. Expect surprises.", 6: "Love, family and home. Commit or repair.",
  7: "An inward year. Study, rest and reflect.", 8: "Money and power. Negotiate and invest carefully.", 9: "Endings and release. Clear out and forgive.",
};
const one = (n: number) => { while (n > 9) n = String(n).split("").reduce((a, c) => a + Number(c), 0); return n; };

function num(p: Profile, year: number): Row[] {
  const [, m, d] = p.chart.birth.input.date.split("-").map(Number);
  const py = (y: number) => one(one(m) + one(d) + one(y));
  const x = PATH[p.lifePath];
  return [
    { title: `Life path ${p.lifePath}`, text: x[0] },
    { title: "In love", text: x[1] },
    { title: "Work and money", text: x[2] },
    { title: "Challenge", text: x[3] },
    { title: `${year}: personal year ${py(year)}`, text: YEAR[py(year)] },
    { title: `${year + 1}: personal year ${py(year + 1)}`, text: YEAR[py(year + 1)] },
  ];
}

// ---- BaZi ---------------------------------------------------------------------------------

const ANIMAL: [string, string, string][] = [
  ["Clever and resourceful.", "Charming but guarded.", "Share your plans earlier."],
  ["Dependable and stubborn.", "Loyal, but slow to say it.", "Say the feeling out loud."],
  ["Bold and magnetic.", "Passionate, and you need excitement.", "Respect other people's pace."],
  ["Gentle and diplomatic.", "Tender, and you avoid conflict.", "Name the problem."],
  ["A big presence, with luck.", "Generous, and you want admiration.", "Stay humble in conflict."],
  ["Wise and private.", "Intense, and slow to open up.", "Let someone in earlier."],
  ["Free and energetic.", "Warm, but you fear being caged.", "Check in before you bolt."],
  ["Creative and kind.", "Romantic, and you need reassurance.", "Ask for what you need."],
  ["Quick and playful.", "Fun, and you flirt to test people.", "Be consistent."],
  ["Sharp and proud.", "Devoted but critical.", "Criticise less, praise more."],
  ["Loyal and honest.", "Protective, and a little anxious.", "Trust before you test."],
  ["Generous and easygoing.", "Warm and trusting.", "Check trust, then give."],
];
const DAY_MASTER: Record<string, [string, string]> = {
  wood: ["You grow, plan and reach.", "Supportive, and you need room to grow."],
  fire: ["Warm, expressive and quick.", "Passionate and visible."],
  earth: ["Steady and grounding.", "Reliable, and you want stability."],
  metal: ["Precise, principled and sharp.", "Loyal, with high standards."],
  water: ["Flowing, perceptive and adaptable.", "Deep, emotional and intuitive."],
};

function bazi(p: Profile): Row[] {
  const a = ANIMAL[Math.max(0, ANIMALS.indexOf(p.bazi.animal))];
  const dm = DAY_MASTER[p.bazi.dayElement];
  return [
    { title: `Year of the ${p.bazi.animal}`, text: a[0] },
    { title: "In love", text: a[1] },
    { title: `Day master: ${p.bazi.yin ? "Yin" : "Yang"} ${cap(p.bazi.dayElement)} (${p.bazi.dayMaster})`, text: `${dm[0]} ${p.bazi.yin ? "Inward and subtle." : "Outward and direct."}` },
    { title: "Day master in love", text: dm[1] },
    { title: "Balance", text: `Your strongest element is ${p.bazi.strongest} and your weakest is ${p.bazi.weakest}. People strong in ${p.bazi.weakest} can feel like a missing piece.` },
    { title: "Advice", text: a[2] },
  ];
}

// ---- Tarot birth card -------------------------------------------------------------------

/** Month + day + year, digits added until it's a Major Arcana number (1–21). */
export function birthCard(date: string): Card {
  const [y, m, d] = date.split("-").map(Number);
  let n = m + d + y;
  while (n > 21) n = String(n).split("").reduce((a, c) => a + Number(c), 0);
  return MAJOR[n === 22 ? 0 : n];
}

function tarot(p: Profile): Row[] {
  const c = birthCard(p.chart.birth.input.date);
  return [
    { title: `Birth card: ${c.name}`, text: `${c.up} A lifelong theme, not a single event.` },
    { title: "In love", text: c.love },
    { title: "Shadow side", text: c.rev },
  ];
}

// ---- Blood group -----------------------------------------------------------------------

const BLOOD: Record<BloodGroup, string> = {
  A: "Careful, organised and considerate. You keep the peace and feel stress quietly.",
  B: "Independent, flexible and curious. You follow your own path.",
  AB: "Complex and adaptable: calm on the outside, many sides on the inside.",
  O: "Confident, driven and warm. A natural leader who hates being held back.",
};

// ---- Love blueprint -------------------------------------------------------------------

const FRIENDS: Record<Element, Element[]> = { fire: ["fire", "air"], air: ["air", "fire"], earth: ["earth", "water"], water: ["water", "earth"] };
const LIFE_MATCH: Record<number, number[]> = { 1: [3, 5], 2: [4, 6], 3: [1, 5], 4: [2, 8], 5: [1, 3], 6: [2, 9], 7: [4, 7], 8: [4, 6], 9: [3, 6], 11: [2, 22], 22: [4, 11], 33: [6, 9] };
const TRINES = [[0, 4, 8], [1, 5, 9], [2, 6, 10], [3, 7, 11]];
const AVOID: Record<Element, string> = { fire: "people who dim you or ignore you", earth: "flaky people and broken promises", air: "clingy or silent types", water: "cold, dismissive or unpredictable people" };
const WUXING_AS: Record<string, Element> = { wood: "air", fire: "fire", earth: "earth", metal: "air", water: "water" };

export function blueprint(p: Profile): Row[] {
  const lon = p.chart.lon;
  const sun = elementOf(lon.Sun ?? 0), moon = elementOf(lon.Moon ?? 0), venus = elementOf(lon.Venus ?? 0);
  const signals = [sun, moon, venus, WUXING_AS[p.bazi.dayElement]];
  const [top, n] = (["fire", "earth", "air", "water"] as Element[]).map((e) => [e, signals.filter((x) => x === e).length] as const).sort((x, y) => y[1] - x[1])[0];
  const ai = ANIMALS.indexOf(p.bazi.animal);
  const animals = (TRINES.find((g) => g.includes(ai)) ?? []).filter((i) => i !== ai).map((i) => ANIMALS[i]);
  const suns = SIGNS.filter((_, i) => FRIENDS[sun].includes((["fire", "earth", "air", "water"] as Element[])[i % 4]) && SIGNS[i] !== p.bigThree.sun).slice(0, 4);
  return [
    { title: "Where your signals agree", text: n >= 2
      ? `${n} of your 4 main love signals (Sun, Moon, Venus and BaZi day master) are ${top}. That's your most consistent trait in love.`
      : "No single element leads. You're balanced but hard to read, so say what you want out loud." },
    { title: "Where they clash", text: sun === moon
      ? "Your Sun and Moon want the same thing, so you have few inner clashes. The risk is blind spots: ask a friend for the other view."
      : `Your Sun wants ${MOON_NEEDS[sun]}; your Moon wants ${MOON_NEEDS[moon]}. Tell partners which mode you're in.` },
    { title: "Best matches", text: `Sun signs like ${suns.join(", ")}. Life paths ${LIFE_MATCH[p.lifePath].join(" and ")}. ${animals.join(" or ")} partners.` },
    { title: "Watch for", text: `${cap(AVOID[sun])}.` },
  ];
}

// ---- Personal intimacy (adults, you only) -------------------------------------------------

const DESIRE: Record<Element, [string, string, string, string]> = {
  fire: ["fast, passionate and direct", "like to make the first move and want to feel wanted out loud", "builds with play, confidence and a little chase", "shuts down when you're ignored, criticised or made to wait"],
  earth: ["slow-burning, sensual and loyal", "need trust and comfort before anything happens", "builds through touch, good food and unhurried time", "shuts down when you're rushed or stressed"],
  air: ["curious, playful and mental", "need conversation and novelty to get in the mood", "builds through banter, teasing and variety", "shuts down with boredom or heavy talks at the wrong moment"],
  water: ["deep, emotional and intense", "need safety and closeness first", "builds through eye contact, tenderness and privacy", "shuts down with coldness or feeling used"],
};

function intim(p: Profile): Row[] {
  const lon = p.chart.lon;
  const v = elementOf(lon.Venus ?? 0), moon = elementOf(lon.Moon ?? 0), x = DESIRE[v];
  return [
    { title: "Desire style", text: `Your desire is ${x[0]}. You ${x[1]}.` },
    { title: "What builds it", text: `It ${x[2]}.` },
    { title: "What shuts it down", text: `It ${x[3]}.` },
    { title: `Moon in ${p.bigThree.moon}`, text: `You need ${MOON_NEEDS[moon]} to feel safe enough to let go.` },
    ...bodyRead(p.chart).slice(0, -1).map((r) => ({ title: `Where you love to be touched · ${r.title}`, text: r.text })),
    { title: "Consent", text: "A clear, freely given yes, every time, and you can change your mind at any point. That goes for both of you." },
  ];
}

// ---- Entry point ----------------------------------------------------------------------------

export interface Extra { blood?: BloodGroup | null; palm?: { title: string; verdict: string }; face?: { title: string; verdict: string } }

/** Rows for one system. Empty when there's nothing yet (no palm saved, no blood group). */
export function systemRows(k: SystemKey, p: Profile, x: Extra, year: number): Row[] {
  switch (k) {
    case "west": return west(p);
    case "num": return num(p, year);
    case "bazi": return bazi(p);
    case "tarot": return tarot(p);
    case "palm": return x.palm ? [{ title: x.palm.title, text: x.palm.verdict }] : [];
    case "face": return x.face ? [{ title: x.face.title, text: x.face.verdict }] : [];
    case "blood": return x.blood ? [{ title: `Blood group ${x.blood}`, text: BLOOD[x.blood] }, { title: "Note", text: "Blood-type personality is popular lore, not science. It has the lowest weight in every score." }] : [];
    case "love": return blueprint(p);
    case "intim": return intim(p);
    case "libido": return [];
  }
}

/** Numerology for a match: each person's love style and the challenges to watch. */
export function numMatchRows(aName: string, bName: string, a: number, b: number): Row[] {
  const pa = PATH[a], pb = PATH[b];
  if (!pa || !pb) return [];
  const classic = LIFE_MATCH[a]?.includes(b) || LIFE_MATCH[b]?.includes(a);
  const pairing = classic ? "These numbers are classic partners."
    : a === b ? "Same number: you understand each other and share the same blind spots."
      : "Different drives. This works if you respect each other's pace.";
  return [
    { title: `Life paths ${a} and ${b}`, text: pairing },
    { title: `${aName} in love`, text: toThem(pa[1]) },
    { title: `${bName} in love`, text: toThem(pb[1]) },
    { title: "Watch for", text: `${aName}: ${pa[3]} ${bName}: ${pb[3]}` },
  ];
}
