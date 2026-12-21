// Libido: a playful read of drive from Mars, Venus and the Sun and Moon
// elements. Adults only. The personal read shows for you (18+) on your own
// profile; the pair read sits inside the locked sex & intimacy section.
// Frank but never explicit.
import { elementOf, type Chart, type Element } from "@kissmet/engine";

const SIGN_IDX = (lon: number) => Math.floor((((lon % 360) + 360) % 360) / 30);
// Drive by Mars sign (Aries..Pisces) and warmth by Venus sign.
const MARS_DRIVE = [9, 7, 6, 5, 9, 5, 5, 10, 8, 6, 5, 6];
const VENUS_HEAT = [2, 3, 1, 1, 2, 1, 2, 3, 1, 1, 1, 2];
const EL_HEAT: Record<Element, number> = { fire: 1, water: 0.7, earth: 0.6, air: 0.2 };

export const MARS_STYLE = [
  "Direct and fast. You go after what you want and hate waiting.",
  "Slow, steady and sensual. You're hard to move once you've decided.",
  "Restless and verbal. Your desire starts in the mind and needs variety.",
  "Indirect and moody. You pursue sideways and need to feel safe.",
  "Confident and showy. You want to be wanted.",
  "Careful and attentive. Your desire builds through trust and detail.",
  "Charming and indirect. You avoid open conflict and seek balance.",
  "Intense and magnetic. A strong drive and a strong need for trust.",
  "Playful and bold. You chase adventure and bristle at limits.",
  "Disciplined and enduring. You build desire slowly.",
  "Detached and experimental. You want novelty and a mental connection.",
  "Fluid and receptive. Your desire follows mood and imagination.",
];
export const VENUS_STYLE = [
  "Love is a chase: you want passion now and lose interest if it's too easy.",
  "Sensual and loyal: you show love through touch, food and steady presence.",
  "You fall for minds: banter and variety keep you interested.",
  "Nurturing and protective: you need emotional safety before you open up.",
  "Generous and dramatic: you love big gestures and want to be adored.",
  "You love through service and detail: you notice everything and show care by helping.",
  "Romantic and harmonious: you want a true partner and hate conflict.",
  "All or nothing: intense, private and loyal, with a deep need for trust.",
  "Free and honest: you love adventure and run from possessiveness.",
  "Slow to commit, then serious: you show love through effort and reliability.",
  "Friendship first, and freedom inside love: unconventional and loyal.",
  "Dreamy and devoted: you give a lot and idealise easily.",
];

const TURN_UP: Record<Element, string> = {
  fire: "feeling desired, playfulness and a bit of spontaneity",
  earth: "touch, comfort and unhurried time",
  air: "banter, novelty and being turned on mentally first",
  water: "emotional closeness and feeling safe",
};
const TURN_DOWN: Record<Element, string> = {
  fire: "being ignored or criticised",
  earth: "stress, mess and being rushed",
  air: "boredom and heavy talks at the wrong moment",
  water: "emotional distance or feeling used",
};
const FEEL = [
  "A strong, frequent drive. Desire shows up often, and you feel flat or irritable when closeness drops off for weeks.",
  "Above average. You want intimacy regularly, and it lifts your mood and confidence.",
  "Steady and context-driven. Mood, stress and connection decide it more than a fixed baseline.",
  "A slow burn that needs the right conditions: trust, time and low stress. Wanting it less often is normal, not a flaw.",
];
const RHYTHM = ["Often, when life is calm.", "A few times a week.", "Around weekly, depending on mood and stress.", "Every week or two can feel right. Quality over frequency."];
const ADVICE = [
  "Say plainly how often you'd like closeness, and don't take a no as rejection.",
  "Tell a partner what a good week looks like for you, and ask about theirs.",
  "Notice your own pattern for a month, then share it.",
  "Tell partners you need warm-up time, and affection that doesn't always lead anywhere.",
];

const band = (s: number) => (s >= 80 ? 0 : s >= 65 ? 1 : s >= 45 ? 2 : 3);
export const libidoLabel = (s: number) => ["very high", "high", "moderate", "slow-burn"][band(s)];

export function libidoScore(chart: Chart): number {
  const m = MARS_DRIVE[SIGN_IDX((chart.lon.Mars ?? 0))];
  const v = VENUS_HEAT[SIGN_IDX((chart.lon.Venus ?? 0))];
  const e = EL_HEAT[elementOf((chart.lon.Sun ?? 0))] + EL_HEAT[elementOf((chart.lon.Moon ?? 0))];
  return Math.max(18, Math.min(98, Math.round((m * 5 + v * 4 + e * 6) * 1.25)));
}

export interface Row { title: string; text: string }

/** Your own libido read. Only shown to you, and only if you're 18 or over. */
export function libidoRead(chart: Chart): { score: number; rows: Row[] } {
  const score = libidoScore(chart);
  const b = band(score);
  const sun = elementOf((chart.lon.Sun ?? 0)), moon = elementOf((chart.lon.Moon ?? 0));
  return {
    score,
    rows: [
      { title: "Your drive", text: `${score}/100, ${libidoLabel(score)}. ${FEEL[b]}` },
      { title: "Typical rhythm", text: RHYTHM[b] },
      { title: "How desire arrives", text: sun === "fire" || sun === "air"
        ? "Spontaneous: it can show up out of nowhere, sparked by attention, novelty or a good mood."
        : "Responsive: it builds after warmth and closeness. Don't wait to feel it first. Start with closeness and see what follows." },
      { title: "What turns it up", text: `${TURN_UP[sun][0].toUpperCase()}${TURN_UP[sun].slice(1)}.` },
      { title: "What turns it down", text: `${TURN_DOWN[moon][0].toUpperCase()}${TURN_DOWN[moon].slice(1)}.` },
      { title: "Mars style", text: MARS_STYLE[SIGN_IDX((chart.lon.Mars ?? 0))] },
      { title: "Venus style", text: VENUS_STYLE[SIGN_IDX((chart.lon.Venus ?? 0))] },
      { title: "Advice", text: ADVICE[b] },
      { title: "When it drops", text: "Stress, poor sleep, illness, medication, grief and new babies lower drive for anyone. If it changes suddenly and stays low, talk to a doctor." },
    ],
  };
}

/** The pair read, for inside the locked sex & intimacy section. */
export function libidoMatch(A: { name: string; chart: Chart }, B: { name: string; chart: Chart }): Row[] {
  const a = libidoScore(A.chart), b = libidoScore(B.chart), gap = Math.abs(a - b);
  const hi = a >= b ? A.name : B.name, lo = a >= b ? B.name : A.name;
  return [
    { title: "Drive", text: `${A.name}: ${a}/100, ${libidoLabel(a)}. ${B.name}: ${b}/100, ${libidoLabel(b)}.` },
    { title: "The gap", text: gap <= 10 ? "Closely matched. How often is unlikely to be a sore point."
      : gap <= 25 ? "A workable gap. Talk about how often before it turns into resentment."
        : `A real gap. ${hi} may feel turned down and ${lo} may feel pressured, unless you agree a rhythm together.` },
    { title: "Who reaches first", text: gap <= 5 ? "Probably either of you." : `Probably ${hi}.` },
    { title: "What turns each of you up", text: `${A.name}: ${TURN_UP[elementOf((A.chart.lon.Sun ?? 0))]}. ${B.name}: ${TURN_UP[elementOf((B.chart.lon.Sun ?? 0))]}.` },
    { title: "What turns each of you down", text: `${A.name}: ${TURN_DOWN[elementOf((A.chart.lon.Moon ?? 0))]}. ${B.name}: ${TURN_DOWN[elementOf((B.chart.lon.Moon ?? 0))]}.` },
    { title: "What helps", text: gap > 25
      ? `Ask for a time instead of a yes in the moment. ${lo} can say yes to closeness even when it isn't a yes to more, and ${hi} takes a no as timing, not rejection.`
      : "Keep checking in. Drive moves with stress, sleep and life stages." },
    { title: "Something to say", text: "“I want you, I just need some warm-up first.” Or: “I'd love more of this. Can we plan a night this week?”" },
  ];
}

// ---- Where each sign loves to be touched ------------------------------------------
// Traditional astrology gives each sign a part of the body (Aries the head down
// to Pisces the feet). Sensual, never explicit; the Sun shows the classic spot
// and Venus where pleasure lives.

const SIGN_NAMES = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
export const BODY: [string, string][] = [
  ["head and face", "Fingers through the hair, a slow scalp massage, kisses on the forehead and temples."],
  ["neck and throat", "Slow kisses along the neck, and a low voice close to the ear."],
  ["hands, arms and shoulders", "Holding hands, fingertips tracing the inner arm, a long shoulder rub."],
  ["chest", "Being held close, chest to chest. Slow, protective touch that says “you're safe”."],
  ["back and spine", "Long strokes down the spine and between the shoulder blades. Admiration, out loud, helps."],
  ["stomach and waist", "Light touch across the stomach, hands around the waist. A tidy, calm room helps more than you'd think."],
  ["lower back", "A hand resting on the small of the back, then a slow massage there."],
  ["lower belly and the most private places", "Intensity builds slowly here: tease, wait, and let them set the pace."],
  ["hips and thighs", "Hands on the hips while dancing, slow touch along the thighs."],
  ["knees, and the backs of the knees", "Surprisingly sensitive. A light touch behind the knees, and patience."],
  ["calves and ankles", "Tracing the calves and ankles, legs tangled together on the sofa. Surprise works."],
  ["feet", "A warm, unhurried foot massage. Pure melting."],
];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Your own read: the Sun's spot and, if different, Venus's. */
export function bodyRead(chart: Chart): Row[] {
  const sun = SIGN_IDX(chart.lon.Sun ?? 0), venus = SIGN_IDX(chart.lon.Venus ?? 0);
  const rows: Row[] = [{ title: `Sun in ${SIGN_NAMES[sun]}: ${BODY[sun][0]}`, text: BODY[sun][1] }];
  if (venus !== sun) rows.push({ title: `Venus in ${SIGN_NAMES[venus]}: ${BODY[venus][0]}`, text: BODY[venus][1] });
  rows.push({ title: "Before you try any of it", text: "This is astrology's old map of the body, not a rulebook. Everyone is different: ask, listen, and stop the moment it isn't a yes." });
  return rows;
}

/** For a couple who both opted in: each person's spots. */
export function bodyMatch(A: { name: string; chart: Chart }, B: { name: string; chart: Chart }): Row[] {
  const one = (p: { name: string; chart: Chart }): Row => {
    const sun = SIGN_IDX(p.chart.lon.Sun ?? 0), venus = SIGN_IDX(p.chart.lon.Venus ?? 0);
    const text = `${cap(BODY[sun][0])} (Sun in ${SIGN_NAMES[sun]}). ${BODY[sun][1]}`
      + (venus !== sun ? ` Also the ${BODY[venus][0]} (Venus in ${SIGN_NAMES[venus]}). ${BODY[venus][1]}` : "");
    return { title: p.name, text };
  };
  return [one(A), one(B), { title: "Ask first", text: "Use this as a conversation starter, not a script. Ask each other what feels good." }];
}
