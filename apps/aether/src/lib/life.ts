// A whole life course, childhood to old age: six stages, each read across
// money, love, family, luck, milestones, health, loss and grief, and business.
// Built from the numerology pinnacles (life's four chapters), the real dates of
// the big planetary cycles (Saturn and Jupiter returns, the Uranus opposition,
// the nodal returns…) and the birth chart. Gentle on purpose: it never
// predicts illness or death, it describes seasons.
import { signOf, type Chart, type Sign } from "@kissmet/engine";
import { ageAt, crossings, lonOf, type Body } from "./sky";
import { NUM, personalYear, pinnacleAt, pinnacles, type Pinnacle } from "./numbers";

export type Domain = "money" | "love" | "family" | "luck" | "milestones" | "health" | "loss" | "business";
export const DOMAINS: { id: Domain; label: string }[] = [
  { id: "money", label: "Money" },
  { id: "love", label: "Love & relationships" },
  { id: "family", label: "Family" },
  { id: "luck", label: "Luck" },
  { id: "milestones", label: "Milestones" },
  { id: "health", label: "Health & energy" },
  { id: "loss", label: "Loss & grief" },
  { id: "business", label: "Business & work" },
];

export interface Stage { id: string; name: string; from: number; to: number; theme: string }
export const STAGES: Stage[] = [
  { id: "child", name: "Childhood", from: 0, to: 13, theme: "Roots: who you learn to be" },
  { id: "youth", name: "Youth", from: 13, to: 28, theme: "Becoming: trying on lives" },
  { id: "return", name: "The Saturn return", from: 28, to: 36, theme: "Arrival: choosing your real path" },
  { id: "middle", name: "Middle age", from: 36, to: 56, theme: "Power: building, then rethinking" },
  { id: "later", name: "Later years", from: 56, to: 71, theme: "Harvest: wisdom and what lasts" },
  { id: "elder", name: "Elder years", from: 71, to: 91, theme: "Legacy: what you pass on" },
];

/** What each stage usually asks of everyone, per area. */
const BASE: Record<string, Record<Domain, string>> = {
  child: {
    money: "Your money story starts here: how your family spoke about having enough becomes your first belief about it.",
    love: "You learn what love looks like by watching the adults around you.",
    family: "Home is your whole world; your place in the family shapes your confidence.",
    luck: "Luck shows up as the people who believed in you early.",
    milestones: "First school, first friends and the first time you realised you were different.",
    health: "Energy is high and bodies change fast; habits formed now can last a lifetime.",
    loss: "Early losses, even small ones like a move or a pet, teach you how you grieve.",
    business: "Your first talents show up in play: what you lost track of time doing.",
  },
  youth: {
    money: "First money of your own: mistakes are cheap now, so learn on small amounts.",
    love: "First loves and heartbreaks teach you what you want and what you will not accept.",
    family: "You pull away to become yourself, then return on new terms.",
    luck: "Luck comes through saying yes to new places, people and chances.",
    milestones: "Leaving home, first jobs, study and the first big choices about direction.",
    health: "Peak stamina; sleep, food and stress habits now shape your thirties.",
    loss: "Endings of friendships, first loves or childhood homes can feel huge; they are teaching resilience.",
    business: "Experiment widely. Every job is research into what you are for.",
  },
  return: {
    money: "Reality check on money: debts, savings and earning power get serious.",
    love: "Relationships get tested: many commit, some part, all get more honest.",
    family: "You may start your own family, or redefine what family means to you.",
    luck: "Luck rewards effort now: what you built honestly starts to pay.",
    milestones: "Saturn returns to where it was at your birth: the true start of adulthood.",
    health: "The body asks for maintenance, not just stamina; build routines that last.",
    loss: "This is a time of shedding: old identities, jobs or people may fall away so the real path can open.",
    business: "Commit to a lane. Skills compound from here.",
  },
  middle: {
    money: "Peak earning years and peak pressure; build wealth that does not depend on your hours.",
    love: "Long relationships deepen or renegotiate; new love can feel like a second awakening.",
    family: "You may care for children and parents at the same time.",
    luck: "Luck comes through your network and reputation, built over decades.",
    milestones: "The midlife crossing: around 40 to 44 many people change career, city or self-image.",
    health: "Listen early: rest, strength and check-ups now protect the next thirty years.",
    loss: "Losing parents or mentors often falls in these years; grief changes your priorities.",
    business: "Leadership years: build, lead, or start the thing you always meant to.",
  },
  later: {
    money: "Plan for freedom: protect what you built and decide what is enough.",
    love: "Companionship and friendship become as important as romance.",
    family: "Grandchildren, or a chosen family, can bring new joy and new roles.",
    luck: "Luck comes as recognition for what you gave and taught.",
    milestones: "The second Saturn return, around 58 to 60: a second coming of age.",
    health: "Gentle, steady movement and connection matter more than intensity.",
    loss: "Friends and family may pass; each loss asks you to treasure the living.",
    business: "Mentor, advise, invest in others, or finally do work purely for meaning.",
  },
  elder: {
    money: "Simplify and share: money becomes a tool for comfort, care and legacy.",
    love: "Love is quieter and deeper; old bonds become sacred.",
    family: "You become the family's memory and story-keeper.",
    luck: "Luck is in the everyday: good days, good company, peace of mind.",
    milestones: "Uranus comes home around 84: a full circle of the sky in one life.",
    health: "Comfort, dignity and joy come first; let people help.",
    loss: "Grief and gratitude live side by side; your stories keep people alive.",
    business: "Your legacy: what you built, taught and blessed others with.",
  },
};

/** How each chapter number colours the four "outer life" areas. */
const FLAVOUR: Record<number, Partial<Record<Domain, string>>> = {
  0: { money: "No fixed money test here, so choose your own rules.", business: "Freedom to work your own way." },
  1: { money: "You earn best on your own terms: your own clients, your own product.", love: "You need a partner who respects your independence.", business: "A founder's chapter: start something.", luck: "Luck favours the first move." },
  2: { money: "Money grows through partners and patience, not solo risks.", love: "Partnership is the main event of this chapter.", business: "Co-found or collaborate; you shine in the second seat.", luck: "Luck comes through one key person." },
  3: { money: "Income from words, design, media or charm.", love: "Fun, flirtation and a busy social life.", business: "Create, sell, publish, perform.", luck: "Luck comes through being seen and heard." },
  4: { money: "Slow, steady building: property, savings, solid skills.", love: "Loyal, practical love that builds a life.", business: "Systems and hard work pay off.", luck: "Luck is earned, brick by brick." },
  5: { money: "Ups and downs; keep a cushion and avoid get-rich-quick.", love: "Restless hearts and exciting, changeable love.", business: "Sales, travel, media and reinvention.", luck: "Luck in change: moves and surprises." },
  6: { money: "Money through care, home, beauty or service.", love: "Commitment, marriage and responsibility for others.", business: "Teaching, healing, design and family business.", luck: "Luck through home and community." },
  7: { money: "Fewer, wiser bets: research before you spend.", love: "You need depth and space; quality over quantity.", business: "Expertise, research, tech and spiritual work.", luck: "Luck through study and intuition." },
  8: { money: "A money chapter: big earning, big responsibility.", love: "Power dynamics show up in love; choose equals.", business: "Lead, scale, invest and negotiate.", luck: "Luck in business and authority." },
  9: { money: "Give and you receive; let old money habits end.", love: "Old relationships complete; love becomes wiser.", business: "Wrap up, hand over, serve something bigger.", luck: "Luck through generosity and endings that free you." },
  11: { money: "Money follows inspiration; trust your hunches but keep a plan.", love: "Soul-level, intense connections.", business: "Inspire: speak, teach, lead a vision.", luck: "Luck through intuition and timing." },
  22: { money: "The potential to build real wealth and something that outlasts you.", love: "A partner who shares the vision.", business: "Build at scale: companies, institutions, movements.", luck: "Luck that rewards big, practical dreams." },
  33: { money: "Money through healing and service; avoid giving it all away.", love: "Deeply devoted, nurturing love.", business: "Teach, heal and uplift at scale.", luck: "Luck through compassion." },
};

const VENUS_LOVE: Record<Sign, string> = {
  Aries: "bold, direct love", Taurus: "steady, sensual love", Gemini: "playful, talkative love", Cancer: "protective, homely love",
  Leo: "generous, adoring love", Virgo: "devoted, helpful love", Libra: "romantic, balanced love", Scorpio: "deep, all-or-nothing love",
  Sagittarius: "free, adventurous love", Capricorn: "loyal, long-term love", Aquarius: "friendly, unconventional love", Pisces: "dreamy, selfless love",
};

export interface Marker {
  /** Age at the first exact pass. */
  age: number;
  date: string;
  /** Last pass, when a retrograde loop repeats it. */
  until?: string;
  title: string;
  text: string;
  kind: "luck" | "test" | "change" | "soul";
}

const CYCLES: { body: Body; angle: number; title: (n: number) => string; text: string; kind: Marker["kind"]; step: number }[] = [
  { body: "Jupiter", angle: 0, title: () => "Jupiter return", text: "A lucky 12-year reset. Plant seeds, say yes to growth.", kind: "luck", step: 12 },
  { body: "Saturn", angle: 0, title: (n) => (n === 1 ? "First Saturn return" : n === 2 ? "Second Saturn return" : "Third Saturn return"), text: "A coming of age. Commit to what is real; let the rest go.", kind: "test", step: 12 },
  { body: "Saturn", angle: 180, title: () => "Saturn opposition", text: "A check-in halfway round: are you building the right thing?", kind: "test", step: 12 },
  { body: "Saturn", angle: 90, title: () => "Saturn square", text: "Pressure that forces a decision. Push through and you level up.", kind: "test", step: 12 },
  { body: "Saturn", angle: 270, title: () => "Saturn square", text: "A reality check on choices made earlier.", kind: "test", step: 12 },
  { body: "Uranus", angle: 90, title: () => "Uranus square", text: "A breakaway year: you need more freedom than your life allows.", kind: "change", step: 25 },
  { body: "Uranus", angle: 180, title: () => "Uranus opposition", text: "The midlife wake-up. Shake up what no longer fits.", kind: "change", step: 25 },
  { body: "Uranus", angle: 270, title: () => "Uranus closing square", text: "Late-life liberation: drop roles that were never yours.", kind: "change", step: 25 },
  { body: "Uranus", angle: 0, title: () => "Uranus return", text: "A full circle of the sky: rare, wise and free.", kind: "change", step: 25 },
  { body: "Neptune", angle: 90, title: () => "Neptune square", text: "Old dreams dissolve; find what really matters to you.", kind: "soul", step: 25 },
  { body: "Pluto", angle: 90, title: () => "Pluto square", text: "Deep transformation of power, purpose and what you hold on to.", kind: "change", step: 25 },
  { body: "Node", angle: 0, title: () => "Nodal return", text: "A soul turning point: a nudge back toward your North Node path.", kind: "soul", step: 12 },
];

/** Every big life marker from birth to `years`, in order. */
export function lifeMarkers(chart: Chart, years = 90): Marker[] {
  const birth = chart.birth.utc;
  const end = new Date(birth.getTime() + years * 365.2422 * 86400000);
  // Retrograde loops can bring a planet back over its birth degree in the first
  // year or two; real cycles start later, so each body waits a little.
  const WAIT: Partial<Record<Body, number>> = { Jupiter: 2, Saturn: 3, Node: 2, Uranus: 5, Neptune: 5, Pluto: 5 };
  const yr = 365.2422 * 86400000;
  const out: Marker[] = [];
  const bodies = [...new Set(CYCLES.map((c) => c.body))];
  for (const body of bodies) {
    const mine = CYCLES.filter((c) => c.body === body);
    // Outer planets are not in the Kissmet chart, so work them out for the birth moment.
    const natal = body === "Node" ? chart.lon.NorthNode ?? lonOf("Node", birth) : lonOf(body, birth);
    const start = new Date(birth.getTime() + (WAIT[body] ?? 2) * yr);
    const hits = crossings(body, natal, [...new Set(mine.map((c) => c.angle))], start, end, mine[0].step, body === "Jupiter" ? 300 : 400);
    for (const c of mine) {
      hits[c.angle].forEach((h, i) => {
        out.push({
          age: Math.round(ageAt(birth, h.first) * 10) / 10,
          date: h.first.toISOString().slice(0, 10),
          until: h.passes > 1 ? h.last.toISOString().slice(0, 10) : undefined,
          title: c.title(i + 1),
          text: c.text,
          kind: c.kind,
        });
      });
    }
  }
  return out.sort((a, b) => a.age - b.age);
}

export interface StageReading {
  stage: Stage;
  /** True for the stage you are in now. */
  now: boolean;
  /** Numerology chapter(s) active in this stage. */
  chapters: Pinnacle[];
  markers: Marker[];
  areas: { id: Domain; label: string; text: string }[];
}

export interface LifeCourse {
  age: number;
  chapters: Pinnacle[];
  stages: StageReading[];
  /** Your personal year now and the next two. */
  years: { year: number; number: number; text: string }[];
  /** The next few big markers from today. */
  upcoming: Marker[];
}

const yearOf = (iso: string) => Number(iso.slice(0, 4));

export function lifeCourse(chart: Chart, today: string, markers = lifeMarkers(chart)): LifeCourse {
  const { y, m, d } = chart.birth.local;
  const age = ageAt(chart.birth.utc, new Date(`${today}T12:00:00Z`));
  const chapters = pinnacles(y, m, d);
  const venus = signOf(chart.lon.Venus ?? 0);

  const stages: StageReading[] = STAGES.map((st) => {
    const mid = (st.from + st.to) / 2;
    const pin = pinnacleAt(chapters, mid);
    const inStage = markers.filter((mk) => mk.age >= st.from && mk.age < st.to);
    const chs = chapters.filter((p) => p.from < st.to && (p.to === null || p.to > st.from));
    const jup = inStage.filter((mk) => mk.title === "Jupiter return").map((mk) => yearOf(mk.date));
    const hard = inStage.filter((mk) => mk.kind === "test" || (mk.kind === "change" && mk.title.startsWith("Pluto")));
    const fl = FLAVOUR[pin.number] ?? {};
    const text = (dom: Domain): string => {
      const base = BASE[st.id][dom];
      switch (dom) {
        case "money": case "business": return `${base} ${fl[dom] ?? ""}`.trim();
        case "love": return `${base} ${fl.love ?? ""} Your Venus in ${venus} brings ${VENUS_LOVE[venus]}.`.replace(/\s+/g, " ").trim();
        case "luck": return `${base} ${fl.luck ?? ""}${jup.length ? ` ${jup.length > 1 ? "Luckiest years" : "Luckiest year"}: ${jup.join(", ")} (Jupiter ${jup.length > 1 ? "returns" : "return"}).` : ""}`.trim();
        case "milestones": return `${base}${inStage.length ? ` Key dates: ${inStage.filter((mk) => mk.title !== "Jupiter return").map((mk) => `${mk.title} ${yearOf(mk.date)}`).join(", ")}.` : ""}`;
        case "loss": return `${base}${hard.length ? ` Years that can ask more of you: ${[...new Set(hard.map((mk) => yearOf(mk.date)))].join(", ")}.` : ""}`;
        default: return base;
      }
    };
    return {
      stage: st,
      now: age >= st.from && age < st.to,
      chapters: chs,
      markers: inStage,
      areas: DOMAINS.map((dm) => ({ id: dm.id, label: dm.label, text: text(dm.id) })),
    };
  });

  const thisYear = yearOf(today);
  const years = [0, 1, 2].map((i) => {
    const n = personalYear(m, d, thisYear + i);
    return { year: thisYear + i, number: n, text: `${NUM[n].name}: a year for ${NUM[n].core}.` };
  });
  const upcoming = markers.filter((mk) => mk.date >= today).slice(0, 4);
  return { age: Math.floor(age), chapters, stages, years, upcoming };
}
