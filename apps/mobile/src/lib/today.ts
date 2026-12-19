// The Today screen: the Moon right now, your numerology day, and one blunt
// task per saved person, from their real chart and today's sky. No AI.
import { compatibility, dailyFacts, norm360, positionsAt, type DailyFacts, type Person } from "@kissmet/engine";

// ---- The Moon -------------------------------------------------------------------

const PHASES = [
  "New moon", "Waxing crescent", "First quarter", "Waxing gibbous",
  "Full moon", "Waning gibbous", "Last quarter", "Waning crescent",
] as const;
export type PhaseName = (typeof PHASES)[number];

const PHASE_TIP: Record<PhaseName, string> = {
  "New moon": "Quiet start. Set one intention and don't force answers today.",
  "Waxing crescent": "Things are starting to move. A good time to reach out first.",
  "First quarter": "Push through the awkward bit. Make the plan, book the date.",
  "Waxing gibbous": "Almost there. Fine-tune instead of starting something new.",
  "Full moon": "Feelings run high and truths come out. Good for honest talks, bad for picking fights.",
  "Waning gibbous": "Share what you've learned. A good time to say thank you.",
  "Last quarter": "Let go of what isn't working. Delete the draft, clear the space.",
  "Waning crescent": "Rest and reflect. Don't start big conversations tonight.",
};

export interface MoonNow { phase: PhaseName; angle: number; lit: number; waxing: boolean; tip: string }

/** The Moon's phase from real Sun and Moon positions at this instant. */
export function moonNow(at: Date = new Date()): MoonNow {
  const p = positionsAt(at);
  const angle = norm360(p.Moon - p.Sun);
  const phase = PHASES[Math.floor(norm360(angle + 22.5) / 45) % 8];
  return {
    phase, angle,
    lit: Math.round(((1 - Math.cos((angle * Math.PI) / 180)) / 2) * 100),
    waxing: angle < 180,
    tip: PHASE_TIP[phase],
  };
}

// ---- Numerology day ---------------------------------------------------------------

const digits = (n: number) => String(n).split("").reduce((a, c) => a + Number(c), 0);
const toOne = (n: number) => { while (n > 9) n = digits(n); return n; };

export const PERSONAL_DAY: Record<number, string> = {
  1: "Start, decide and act first.",
  2: "Cooperate and listen. Let them text first.",
  3: "Social and flirty. Say it out loud.",
  4: "Practical. Do the boring thing and make the plan.",
  5: "Change is in the air. Spontaneous plans work.",
  6: "Care, home and love. Repair what you can.",
  7: "Quiet and inward. Skip the big talks.",
  8: "Power and money. Be direct about what you want.",
  9: "Let go and finish things. Forgive someone.",
};

/** Personal year → month → day, from the birth date and today's date (both YYYY-MM-DD). */
export function personalDay(birthDate: string, today: string): { year: number; day: number; text: string } {
  const [, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const year = toOne(digits(bm) + digits(bd) + digits(ty));
  const month = toOne(year + tm);
  const day = toOne(month + digits(td));
  return { year, day, text: PERSONAL_DAY[day] };
}

// ---- Tasks ----------------------------------------------------------------------------

const BY_MOOD: Record<DailyFacts["mood"], (b: string, when: string) => string> = {
  open: (b, when) => `Text ${b} today. They're open. Best window: ${when}.`,
  slow: (b) => `${b} is slow to reply today. Send one short message and don't double-text.`,
  touchy: (b) => `Nothing heavy with ${b} today. They're touchy. Keep it light or wait until tomorrow.`,
  "low-energy": (b) => `${b} is running low. Don't read a slow reply as a no, and don't push plans.`,
  intense: (b) => `${b} feels everything strongly today. Good for a real talk, bad for teasing.`,
  steady: (b, when) => `A steady day for ${b}. Suggest a time and a place. Best window: ${when}.`,
};

const BY_FIT = (b: string, overall: number) =>
  overall >= 70 ? `Your charts line up, so you can be direct.`
    : overall >= 50 ? `Go slow: one low-pressure meet before anything bigger.`
      : `Your charts clash. Don't chase ${b}. If they message first, keep it light.`;

export interface Task { name: string; text: string; score: number }

/** One task per person, best matches first. `people` excludes you. */
export function dailyTasks(me: Person, people: Person[], today: string, tz: string): Task[] {
  const out: Task[] = [];
  for (const them of people) {
    try {
      const c = compatibility(me, them);
      const f = dailyFacts(c.B.chart, today, tz);
      out.push({ name: them.name, score: c.overall, text: `${BY_MOOD[f.mood](them.name, f.talkWindow.label)} ${BY_FIT(them.name, c.overall)}` });
    } catch { /* a bad saved date shouldn't break the screen */ }
  }
  return out.sort((x, y) => y.score - x.score);
}

// ---- Check a crush --------------------------------------------------------------------

export interface Crush { score: number; verdict: string; line: string }

/** Two birthdays only: no time, no place. Noon in the given time zone. */
export function checkCrush(mine: string, theirs: string, tz: string): Crush {
  const c = compatibility(
    { name: "You", birth: { date: mine, tz } },
    { name: "Them", birth: { date: theirs, tz } },
  );
  const s = c.overall;
  return {
    score: s,
    verdict: s >= 75 ? "Lucky charm" : s >= 55 ? "Mixed fortune" : "Not a lucky charm",
    line: s >= 75 ? "Rare. Peace and spark in the same person."
      : s >= 55 ? "Real chemistry. Keep your eyes open."
        : "Hard mode. Your charts aren't speaking the same language.",
  };
}
