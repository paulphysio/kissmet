// Transit-based facts for daily task notifications and the best-dates calendar.
// Everything here is deterministic: the writer turns these facts into words.
import { type Chart, type Planet, positionsAt, signOf, norm360 } from "./astro";
import { ASPECTS, conjTone, type AspectName } from "./western";
import { tzOffsetMs } from "./time";

export interface TransitHit { transit: Planet; natal: Planet; aspect: AspectName; tone: number; strength: number }

function hits(transit: Record<Planet, number>, natal: Chart, tPlanets: Planet[], nPlanets: Planet[]): TransitHit[] {
  const out: TransitHit[] = [];
  for (const tp of tPlanets) {
    for (const np of nPlanets) {
      const nl = natal.lon[np];
      if (nl === undefined) continue;
      let sep = Math.abs(norm360(transit[tp] - nl));
      if (sep > 180) sep = 360 - sep;
      for (const a of ASPECTS) {
        const orb = Math.abs(sep - a.angle);
        // Transits use tighter orbs than synastry.
        const max = tp === "Moon" ? 6 : 3;
        if (orb <= max) {
          out.push({
            transit: tp, natal: np, aspect: a.name,
            tone: a.name === "conjunction" ? conjTone(tp, np) : a.tone,
            strength: +(1 - orb / max).toFixed(2),
          });
        }
      }
    }
  }
  return out;
}

/** Instant for a local wall-clock time in a time zone. */
function localInstant(y: number, m: number, d: number, h: number, tz: string): Date {
  const wall = Date.UTC(y, m - 1, d, h);
  return new Date(wall - tzOffsetMs(wall - tzOffsetMs(wall, tz), tz));
}

export type Mood = "open" | "slow" | "touchy" | "low-energy" | "intense" | "steady";

export interface DailyFacts {
  date: string;
  /** About the match (person B) on this day. */
  mood: Mood;
  moonSign: string;
  talkWindow: { fromHour: number; label: string };
  hits: TransitHit[];
  /** Short machine-readable facts for the writer. */
  facts: string[];
}

const SLOTS = [9, 12, 15, 18, 20, 22];
const PERSONAL: Planet[] = ["Moon", "Mercury", "Venus", "Mars", "Sun"];

/**
 * Facts about how `match` is likely to be today, from the viewer's point of view.
 * `tz` is the viewer's time zone; `date` is the viewer's local date YYYY-MM-DD.
 */
export function dailyFacts(match: Chart, date: string, tz: string): DailyFacts {
  const [y, m, d] = date.split("-").map(Number);
  const noon = positionsAt(localInstant(y, m, d, 12, tz));
  const dayHits = hits(noon, match, ["Moon", "Mars", "Venus", "Mercury"], PERSONAL);
  const moonHits = dayHits.filter((h) => h.transit === "Moon");
  const score = (hs: TransitHit[]) => hs.reduce((s, h) => s + h.tone * h.strength, 0);

  let mood: Mood = "steady";
  const moonTone = score(moonHits);
  const marsHard = dayHits.some((h) => h.transit === "Mars" && h.tone < 0);
  const saturnish = moonHits.some((h) => h.natal === "Sun" && h.tone < 0);
  if (moonHits.some((h) => h.aspect === "conjunction" && h.natal === "Moon")) mood = "intense";
  else if (moonTone > 0.6) mood = "open";
  else if (moonTone < -0.6) mood = marsHard ? "touchy" : "slow";
  else if (saturnish) mood = "low-energy";

  // Best hour to reach out: when the Moon most favours their Mercury and Venus.
  let best = { h: 20, s: -Infinity };
  for (const h of SLOTS) {
    const pos = positionsAt(localInstant(y, m, d, h, tz));
    const s = score(hits(pos, match, ["Moon"], ["Mercury", "Venus", "Moon"]));
    if (s > best.s + 0.05) best = { h, s };
  }
  const label = best.h >= 18 ? `after ${best.h - 12}pm` : best.h === 12 ? "around noon" : `around ${best.h > 12 ? best.h - 12 + "pm" : best.h + "am"}`;

  const facts = [
    `mood:${mood}`,
    `moon_in:${signOf(noon.Moon)}`,
    ...dayHits.slice(0, 4).map((h) => `transit_${h.transit}_${h.aspect}_their_${h.natal}`),
    `talk_window:${label}`,
  ];
  return { date, mood, moonSign: signOf(noon.Moon), talkWindow: { fromHour: best.h, label }, hits: dayHits, facts };
}

export interface GoodDate { date: string; score: number; why: string }

/**
 * The best evenings for a date in a given month, for this pair.
 * Pass `from` (YYYY-MM-DD, the viewer's today) to skip days already gone.
 */
export function bestDates(A: Chart, B: Chart, year: number, month: number, tz: string, count = 3, from?: string): GoodDate[] {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const out: GoodDate[] = [];
  for (let d = 1; d <= days; d++) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (from && iso < from) continue;
    const pos = positionsAt(localInstant(year, month, d, 19, tz));
    const hs = [
      ...hits(pos, A, ["Moon", "Venus"], ["Venus", "Moon", "Sun"]),
      ...hits(pos, B, ["Moon", "Venus"], ["Venus", "Moon", "Sun"]),
    ];
    const s = hs.reduce((acc, h) => acc + h.tone * h.strength, 0);
    const top = hs.filter((h) => h.tone > 0).sort((a, b) => b.strength - a.strength)[0];
    out.push({
      date: iso,
      score: +s.toFixed(2),
      why: top ? `${top.transit} ${top.aspect} ${top.natal}` : "quiet sky",
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, count).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * How kind the Moon is to a chart at each local hour of a day: positive is easy,
 * negative is tense. Wider orbs than `hits` so most hours get a real number.
 */
export function moonHours(natal: Chart, date: string, tz: string, from = 7, to = 23): { hour: number; score: number }[] {
  const [y, m, d] = date.split("-").map(Number);
  const out: { hour: number; score: number }[] = [];
  for (let h = from; h <= to; h++) {
    const moon = positionsAt(localInstant(y, m, d, h, tz)).Moon;
    let s = 0;
    for (const np of ["Sun", "Moon", "Venus", "Mercury"] as Planet[]) {
      const nl = natal.lon[np];
      if (nl === undefined) continue;
      let sep = Math.abs(norm360(moon - nl));
      if (sep > 180) sep = 360 - sep;
      for (const a of ASPECTS) {
        const close = 1 - Math.abs(sep - a.angle) / 10;
        if (close > 0) s += (a.name === "conjunction" ? conjTone("Moon", np) : a.tone) * close;
      }
    }
    out.push({ hour: h, score: +s.toFixed(3) });
  }
  return out;
}
