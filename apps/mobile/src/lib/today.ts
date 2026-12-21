// The Today screen: the Moon right now, your numerology day and a daily
// fortune cookie, from your real chart and today's sky. No AI.
import { buildChart, dailyFacts, moonHours, norm360, positionsAt, resolveBirth, SIGNS, type DailyFacts, type Person } from "@kissmet/engine";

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

// ---- Fortune cookie ------------------------------------------------------------------

// Traditional colours for each sign, with a swatch for the screen.
const SIGN_COLOUR: [string, string][] = [
  ["Red", "#d6453d"], ["Emerald green", "#2e9e6a"], ["Yellow", "#e8c547"], ["Silver", "#c4c9cf"],
  ["Gold", "#d4a53c"], ["Navy blue", "#2c4a7a"], ["Pastel pink", "#f2b6c6"], ["Deep maroon", "#7a1f35"],
  ["Purple", "#7d4fb0"], ["Dark brown", "#5c4030"], ["Electric blue", "#2f7de1"], ["Sea green", "#3fa89a"],
];

// Fire and air help each other; so do earth and water.
// Sign index % 4: 0 fire, 1 earth, 2 air, 3 water.
function sameSide(a: number, b: number) { const g = (x: number) => (x % 4 === 0 || x % 4 === 2 ? 0 : 1); return g(a) === g(b); }

const TIP: Record<DailyFacts["mood"], string> = {
  open: "You're magnetic today. Send the text you've been drafting.",
  slow: "Replies come slowly today, yours included. Don't read anything into silence.",
  touchy: "You're quicker to snap today. Sleep on anything you'd say in anger.",
  "low-energy": "Low battery today. A cosy plan beats a big night out.",
  intense: "Feelings run deep today. Good for a real talk, not for testing anyone.",
  steady: "",
};

// Calm days get a tip from your numerology day instead.
const STEADY_TIP: Record<number, string> = {
  1: "Make the first move. Today rewards whoever goes first.",
  2: "On a date today, listen more than you talk. They'll notice.",
  3: "Flirt out loud. A compliment lands better than a hint.",
  4: "Plan a proper date: a time, a place, a booking.",
  5: "Say yes to a last-minute plan. Spontaneity suits today.",
  6: "Cook, call or check in. Small care goes a long way today.",
  7: "Keep it low-key. A walk beats a crowded bar.",
  8: "Be clear about what you want. Mixed signals cost you today.",
  9: "Let an old crush go. It makes room for someone new.",
};

// Planetary hours: the first hour after sunrise (taken as 6am) belongs to the
// day's ruler, then the planets follow in Chaldean order.
const CHALDEAN = ["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon"] as const;
const DAY_RULER = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"] as const; // Sunday first
function hourRuler(date: string, hour: number): (typeof CHALDEAN)[number] {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const start = CHALDEAN.indexOf(DAY_RULER[dow]);
  return CHALDEAN[(start + hour - 6 + 70) % 7];
}

const hourLabel = (h: number) => { const f = (x: number) => (x % 24 === 0 ? "12am" : x % 24 === 12 ? "12pm" : x % 24 > 12 ? `${(x % 24) - 12}pm` : `${x % 24}am`); return `${f(h)}–${f(h + 1)}`; };

export interface Fortune {
  fortune: string;
  luckyColour: { name: string; hex: string };
  unluckyColour: { name: string; hex: string };
  luckyTime: string;
  unluckyTime: string;
  /** The planet ruling each hour, e.g. "Venus". */
  luckyPlanet: string;
  unluckyPlanet: string;
  tip: string;
}

/** Today's fortune cookie for one person, from their chart and today's sky. */
export function fortuneCookie(me: Person, birthDate: string, today: string, tz: string): Fortune {
  const chart = buildChart(resolveBirth(me.birth));
  const f = dailyFacts(chart, today, tz);
  const sun = Math.floor(norm360(chart.lon.Sun ?? 0) / 30);
  const moon = SIGNS.indexOf(f.moonSign as (typeof SIGNS)[number]);
  // Today's Moon colour if its element gets on with your Sun, otherwise your own.
  const lucky = moon >= 0 && sameSide(sun, moon) ? moon : sun;
  const unlucky = (lucky + 3) % 12; // the sign square to it: a clashing element
  // Lucky: the Venus or Jupiter hour the Moon likes most. Unlucky: the Saturn or
  // Mars hour it likes least. Between 8am and 11pm.
  const hours = moonHours(chart, today, tz, 8, 22).map((h) => ({ ...h, planet: hourRuler(today, h.hour) }));
  const pick = (ps: string[], better: (x: number, y: number) => boolean) =>
    hours.filter((h) => ps.includes(h.planet)).reduce((p, h) => (better(h.score, p.score) ? h : p));
  const best = pick(["Venus", "Jupiter"], (x, y) => x > y);
  const worst = pick(["Saturn", "Mars"], (x, y) => x < y);
  const pd = personalDay(birthDate, today);
  return {
    fortune: pd.text,
    luckyColour: { name: SIGN_COLOUR[lucky][0], hex: SIGN_COLOUR[lucky][1] },
    unluckyColour: { name: SIGN_COLOUR[unlucky][0], hex: SIGN_COLOUR[unlucky][1] },
    luckyTime: hourLabel(best.hour),
    unluckyTime: hourLabel(worst.hour),
    luckyPlanet: best.planet,
    unluckyPlanet: worst.planet,
    tip: f.mood === "steady" ? STEADY_TIP[pd.day] : TIP[f.mood],
  };
}
