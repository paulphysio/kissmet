// Witchy analysis: Vipasana's four questions, blended with the real chart.
// Playful by design; the chart half comes from the engine, the rest from you.
import type { Element, Profile } from "@kissmet/engine";

export type Craft = "herbs" | "crystals" | "tarot" | "dreams" | "candles" | "astrology";
export type Mood = "calm" | "chaotic" | "tired" | "angry" | "romantic";
export type Hour = "night" | "morning";

export interface QuizAnswers { element: Element; hour: Hour; craft: Craft; mood: Mood; taken: string }

interface Option<T> { value: T; label: string; glyph: string }
export interface Question<T> { key: keyof Omit<QuizAnswers, "taken">; ask: (them?: string) => string; options: Option<T>[] }

export const QUESTIONS: [Question<Element>, Question<Hour>, Question<Craft>, Question<Mood>] = [
  {
    key: "element",
    ask: (t) => (t ? `Which element feels most like ${t}?` : "Which element do you feel most?"),
    options: [
      { value: "fire", label: "Fire", glyph: "🜂" }, { value: "water", label: "Water", glyph: "🜄" },
      { value: "earth", label: "Earth", glyph: "🜃" }, { value: "air", label: "Air", glyph: "🜁" },
    ],
  },
  {
    key: "hour",
    ask: (t) => (t ? `Is ${t} a night owl or an early riser?` : "Night owl or early riser?"),
    options: [{ value: "night", label: "Night owl", glyph: "☾" }, { value: "morning", label: "Early riser", glyph: "☀" }],
  },
  {
    key: "craft",
    ask: (t) => (t ? `Which of these would pull ${t} most?` : "Which of these pulls you most?"),
    options: [
      { value: "herbs", label: "Herbs", glyph: "❦" }, { value: "crystals", label: "Crystals", glyph: "◆" },
      { value: "tarot", label: "Tarot", glyph: "▯" }, { value: "dreams", label: "Dreams", glyph: "☁" },
      { value: "candles", label: "Candles", glyph: "🕯" }, { value: "astrology", label: "Astrology", glyph: "✶" },
    ],
  },
  {
    key: "mood",
    ask: (t) => (t ? `How has ${t} seemed lately?` : "Your mood lately?"),
    options: [
      { value: "calm", label: "Calm", glyph: "〰" }, { value: "chaotic", label: "Chaotic", glyph: "✺" },
      { value: "tired", label: "Tired", glyph: "☾" }, { value: "angry", label: "Angry", glyph: "⚡" },
      { value: "romantic", label: "Romantic", glyph: "♡" },
    ],
  },
];

const MIX: Record<string, string> = {
  "fire+water": "Steam: big feelings that move fast. Fire outside, tears in the shower.",
  "air+fire": "Wildfire: ideas catch the moment you say them out loud.",
  "earth+fire": "The forge: passion that actually builds something.",
  "air+water": "Mist: dreamy and hard to read, even for yourself.",
  "earth+water": "The garden: slow, deep, and quietly nurturing.",
  "air+earth": "Mountain wind: a grounded mind that still wanders.",
};

const CRAFT: Record<Craft, { name: string; power: string; step: string }> = {
  herbs: { name: "Green witch", power: "You heal with small, everyday things: tea, food, plants, a warm room.", step: "Make one cup of tea slowly, with full attention." },
  crystals: { name: "Crystal witch", power: "You hold on to energy, good and bad. Objects carry memories for you.", step: "Hold something that matters to you and name one thing you want." },
  tarot: { name: "Card reader", power: "You see patterns and stories where others see chaos.", step: "Pull one card (Kissmet's daily card counts) and write what it makes you think of." },
  dreams: { name: "Dream walker", power: "Your mind sorts your feelings while you sleep. Your dreams are messages.", step: "Write down one dream, even a fragment, before you check your phone." },
  candles: { name: "Candle witch", power: "Focus is your magic. One clear intention, held, changes things.", step: "Light a candle for two minutes and breathe with it." },
  astrology: { name: "Star reader", power: "You understand people through timing: why now, why them.", step: "Check where the Moon is today and notice how you feel." },
};

const NOW: Record<Mood, { line: string; words: string }> = {
  calm: { line: "You're in a quiet season. It's a good time to plant something new.", words: "“I'm ready for what's next.”" },
  chaotic: { line: "Everything is moving at once. Not all of it needs you.", words: "“I choose what gets my energy.”" },
  tired: { line: "Your well is low. Rest is the spell right now, not effort.", words: "“I'm allowed to slow down.”" },
  angry: { line: "Anger is fire showing you a boundary someone crossed. Listen to it.", words: "“I'll protect my peace, calmly.”" },
  romantic: { line: "Your heart is open. Old patterns may come back to test you.", words: "“Show me what's true, not what I want.”" },
};

export interface WitchReading {
  title: string;
  blend: string;
  craft: { name: string; power: string };
  hour: string;
  now: string;
  ritual: string[];
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function witchReading(p: Profile, q: QuizAnswers, them?: string): WitchReading {
  const chartEl = p.dominantElement;
  const key = [chartEl, q.element].sort().join("+");
  const blend = chartEl === q.element
    ? `Chart and heart agree: pure ${q.element}. You are exactly what you seem.`
    : `${them ? `${them}'s` : "Your"} chart is ${chartEl}, but ${them ? "they feel" : "you feel"} ${q.element}. ${MIX[key]}`;

  const born = p.witch.light;
  const hour = born === "unknown"
    ? `Power hour: ${q.hour === "night" ? "midnight" : "dawn"}.`
    : born === "day" && q.hour === "night"
      ? "Born by day, alive at night: two power hours, noon and midnight."
      : born === "night" && q.hour === "morning"
        ? "Born by night, wakes with the sun: you carry the dark into the day. Power hours, midnight and dawn."
        : born === "day" ? "Born by day, rises early: a true day witch. Power peaks before noon."
          : "Born by night, lives by night: a true night witch. Power peaks after midnight.";

  const c = CRAFT[q.craft];
  const first = q.hour === "night"
    ? "Tonight, put your phone away 20 minutes before sleep."
    : "Tomorrow morning, don't touch your phone for the first 10 minutes.";

  return {
    title: `The ${p.bigThree.sun} ${cap(q.element)} Witch`,
    blend,
    craft: { name: c.name, power: c.power },
    hour,
    now: NOW[q.mood].line,
    ritual: [first, c.step, `Say it once, out loud: ${NOW[q.mood].words}`],
  };
}
