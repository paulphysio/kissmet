// "Know yourself": a one-person profile from birth data. Same rule as the
// compatibility engine: deterministic facts only; any prose is written later.
import * as Astronomy from "astronomy-engine";
import { buildChart, elementOf, signOf, type Chart, type Element, type Point, type Sign } from "./astro";
import { baziChart, type Wuxing } from "./bazi";
import { lifePath } from "./numerology";
import { resolveBirth, type BirthInput } from "./time";
import { moonInfo } from "./vedic";

export type Modality = "cardinal" | "fixed" | "mutable";
const MODALITY: Modality[] = ["cardinal", "fixed", "mutable"];

/** Witch types: the playful layer. Element from the chart, light from the birth hour. */
export interface WitchType {
  title: string;
  element: Element;
  light: "day" | "night" | "unknown";
  power: string;
  shadow: string;
  practice: string;
}

const WITCH: Record<Element, { day: string; night: string; power: string; shadow: string; practice: string }> = {
  fire: {
    day: "The Golden Flame", night: "The Ember Keeper",
    power: "You start things. Your nerve makes other people brave.",
    shadow: "You burn hot, then bored. Pride makes you wait for them to text first.",
    practice: "Finish one thing before you light the next.",
  },
  water: {
    day: "The Tide Caller", night: "The Moon Well",
    power: "You read a room before anyone speaks. People tell you their secrets.",
    shadow: "You absorb moods that aren't yours, then go quiet instead of saying so.",
    practice: "Name the feeling out loud, even once a day.",
  },
  air: {
    day: "The Wind Scribe", night: "The Star Whisperer",
    power: "Words are your spell. You can talk anyone into a better idea.",
    shadow: "You live in your head and overthink love at 3 AM.",
    practice: "Write the thought down, then put the phone away.",
  },
  earth: {
    day: "The Garden Witch", night: "The Root Keeper",
    power: "You make things real: homes, plans, people feel safe near you.",
    shadow: "You hold on to what's already gone because change feels like loss.",
    practice: "Let one small thing go this week, on purpose.",
  },
};

export interface Profile {
  name: string;
  chart: Chart;
  bigThree: { sun: Sign; moon: Sign; rising?: Sign };
  /** Weighted counts: Sun, Moon and rising count twice, Mercury–Saturn once. */
  elements: Record<Element, number>;
  dominantElement: Element;
  missingElement?: Element;
  modality: Modality;
  /** Born with the Sun above the horizon; undefined without time and place. */
  dayBirth?: boolean;
  vedic: { rashi: string; nakshatra: string; pada: number; gana: string; manglik: boolean };
  bazi: { dayMaster: string; dayElement: Wuxing; yin: boolean; animal: string; strongest: Wuxing; weakest: Wuxing };
  lifePath: number;
  witch: WitchType;
  caveats: string[];
}

const WEIGHT: Partial<Record<Point, number>> = { Sun: 2, Moon: 2, Ascendant: 2, Mercury: 1, Venus: 1, Mars: 1, Jupiter: 1, Saturn: 1 };

export function profile(name: string, birth: BirthInput): Profile {
  const chart = buildChart(resolveBirth(birth));
  const { lon } = chart;

  const elements: Record<Element, number> = { fire: 0, earth: 0, air: 0, water: 0 };
  const modes: Record<Modality, number> = { cardinal: 0, fixed: 0, mutable: 0 };
  for (const [p, w] of Object.entries(WEIGHT) as [Point, number][]) {
    const l = lon[p];
    if (l === undefined) continue;
    elements[elementOf(l)] += w;
    modes[MODALITY[Math.floor(l / 30) % 3]] += w;
  }
  const order = (Object.keys(elements) as Element[]).sort((a, b) => elements[b] - elements[a]);
  const dominantElement = order[0];
  const missingElement = elements[order[3]] === 0 ? order[3] : undefined;
  const modality = (Object.keys(modes) as Modality[]).sort((a, b) => modes[b] - modes[a])[0];

  let dayBirth: boolean | undefined;
  const { lat, lon: glon } = birth;
  if (chart.birth.timeKnown && lat !== undefined && glon !== undefined) {
    const obs = new Astronomy.Observer(lat, glon, 0);
    const eq = Astronomy.Equator(Astronomy.Body.Sun, chart.birth.utc, obs, true, true);
    dayBirth = Astronomy.Horizon(chart.birth.utc, obs, eq.ra, eq.dec).altitude > -0.833;
  }

  const m = moonInfo(chart);
  const b = baziChart(chart);
  const wx = (Object.keys(b.elements) as Wuxing[]).sort((x, y) => b.elements[y] - b.elements[x]);

  const w = WITCH[dominantElement];
  const light = dayBirth === undefined ? "unknown" : dayBirth ? "day" : "night";
  const witch: WitchType = {
    title: light === "night" ? w.night : w.day,
    element: dominantElement, light,
    power: w.power, shadow: w.shadow, practice: w.practice,
  };

  const caveats: string[] = [];
  if (!chart.birth.timeKnown) caveats.push("Birth time unknown: no rising sign or day/night light, and the Moon may be off by a sign.");
  else if (lon.Ascendant === undefined) caveats.push("Birth place missing: no rising sign.");

  const { y, m: mo, d } = chart.birth.local;
  return {
    name, chart,
    bigThree: { sun: signOf(lon.Sun!), moon: signOf(lon.Moon!), rising: lon.Ascendant === undefined ? undefined : signOf(lon.Ascendant) },
    elements, dominantElement, missingElement, modality, dayBirth,
    vedic: { rashi: m.rashi, nakshatra: m.nakshatra, pada: m.pada, gana: m.gana, manglik: m.manglik },
    bazi: {
      dayMaster: b.dayMaster.stem, dayElement: b.dayMaster.element, yin: b.dayMaster.yin, animal: b.animal,
      strongest: wx[0], weakest: wx[wx.length - 1],
    },
    lifePath: lifePath(y, mo, d),
    witch, caveats,
  };
}
