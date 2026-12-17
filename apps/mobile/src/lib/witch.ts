// Witchy analysis: Vipasana's questions (plus two about dreams), blended with the real chart.
// Playful by design; the chart half comes from the engine, the rest from you.
import type { Element, Profile } from "@kissmet/engine";

export type Craft = "herbs" | "crystals" | "tarot" | "dreams" | "candles" | "astrology";
export type Mood = "calm" | "chaotic" | "tired" | "angry" | "romantic";
export type Hour = "night" | "morning";
export type DreamRecall = "vivid" | "sometimes" | "rarely";
export type DreamTheme = "ex" | "falling" | "chased" | "water" | "flying" | "teeth" | "house" | "stranger" | "nothing";

/** dreams and dreamTheme are optional: quizzes taken before the dream part existed don't have them. */
export interface QuizAnswers {
  element: Element; hour: Hour; craft: Craft; mood: Mood;
  dreams?: DreamRecall; dreamTheme?: DreamTheme;
  taken: string;
}

interface Option<T> { value: T; label: string; glyph: string }
export interface Question<T> { key: keyof Omit<QuizAnswers, "taken">; ask: (them?: string) => string; options: Option<T>[] }

export const QUESTIONS: Question<string>[] = [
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
    options: [{ value: "night", label: "Night owl", glyph: "☾" }, { value: "morning", label: "Early riser", glyph: "☀︎" }],
  },
  {
    key: "craft",
    ask: (t) => (t ? `Which of these would pull ${t} most?` : "Which of these pulls you most?"),
    options: [
      { value: "herbs", label: "Herbs", glyph: "❦" }, { value: "crystals", label: "Crystals", glyph: "◆" },
      { value: "tarot", label: "Tarot", glyph: "▯" }, { value: "dreams", label: "Dreams", glyph: "☁︎" },
      { value: "candles", label: "Candles", glyph: "🕯︎" }, { value: "astrology", label: "Astrology", glyph: "✶" },
    ],
  },
  {
    key: "mood",
    ask: (t) => (t ? `How has ${t} seemed lately?` : "Your mood lately?"),
    options: [
      { value: "calm", label: "Calm", glyph: "〰︎" }, { value: "chaotic", label: "Chaotic", glyph: "✺" },
      { value: "tired", label: "Tired", glyph: "☾" }, { value: "angry", label: "Angry", glyph: "⚡︎" },
      { value: "romantic", label: "Romantic", glyph: "♡" },
    ],
  },
  {
    key: "dreams",
    ask: (t) => (t ? `Does ${t} remember their dreams?` : "Do you remember your dreams?"),
    options: [
      { value: "vivid", label: "Vividly", glyph: "☾" }, { value: "sometimes", label: "Sometimes", glyph: "◐" },
      { value: "rarely", label: "Rarely", glyph: "·" },
    ],
  },
  {
    key: "dreamTheme",
    ask: (t) => (t ? `What keeps showing up in ${t}'s dreams?` : "What keeps showing up in your dreams lately?"),
    options: [
      { value: "ex", label: "An old love", glyph: "♡" }, { value: "falling", label: "Falling", glyph: "⇣" },
      { value: "chased", label: "Being chased", glyph: "⟿" }, { value: "water", label: "Water or sea", glyph: "〰︎" },
      { value: "flying", label: "Flying", glyph: "⤴︎" }, { value: "teeth", label: "Teeth falling out", glyph: "⌓" },
      { value: "house", label: "A house or rooms", glyph: "⌂" }, { value: "stranger", label: "A stranger", glyph: "◐" },
      { value: "nothing", label: "Nothing sticks", glyph: "∘" },
    ],
  },
];

/** Where the dream questions start, for "Add the dream part". */
export const DREAM_STEP = QUESTIONS.findIndex((q) => q.key === "dreams");
export const hasDreams = (q?: QuizAnswers) => Boolean(q?.dreams && q?.dreamTheme);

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

const MOON_ELEMENT: Record<string, Element> = {
  Aries: "fire", Leo: "fire", Sagittarius: "fire", Taurus: "earth", Virgo: "earth", Capricorn: "earth",
  Gemini: "air", Libra: "air", Aquarius: "air", Cancer: "water", Scorpio: "water", Pisces: "water",
};

const DREAM_STYLE: Record<Element, string> = {
  fire: "Fire Moon: action dreams. Chases, adventures, arguments you finally win.",
  water: "Water Moon: the deepest dreamer. Feelings, people you miss, dreams that feel like messages.",
  air: "Air Moon: talky, strange dreams. Conversations, puzzles, places that make no sense.",
  earth: "Earth Moon: everyday dreams. Home, work, food, so real you check when you wake.",
};

const RECALL: Record<DreamRecall, string> = {
  vivid: "Your dreams are loud. Your mind sorts your feelings at night, so keep a notebook by the bed.",
  sometimes: "Dreams come through when something matters. The ones you remember are the ones to read.",
  rarely: "You dream like everyone, you just wake too fast to catch it. Lie still for a minute before moving and it comes back.",
};

export const DREAM_THEME: Record<DreamTheme, { label: string; meaning: string }> = {
  ex: { label: "An old love", meaning: "It's rarely about them. It's a feeling you had then that you want back, or an old pattern testing you: will you fall for it again?" },
  falling: { label: "Falling", meaning: "Something feels out of your control. Look at where you're holding on too tight while awake." },
  chased: { label: "Being chased", meaning: "You're running from something: a talk, a choice, a feeling. Turn around and face it, in the dream and in life." },
  water: { label: "Water or the sea", meaning: "Water is your feelings. Calm water, calm heart. Waves mean something is stirring under the surface." },
  flying: { label: "Flying", meaning: "Freedom and confidence. You're rising above something, or wishing you could." },
  teeth: { label: "Teeth falling out", meaning: "Worry about how you come across, or about saying the wrong thing. Be gentle with yourself." },
  house: { label: "A house or rooms", meaning: "The house is you. New rooms are new sides of yourself you're only now finding." },
  stranger: { label: "A stranger", meaning: "A part of you that you haven't met yet. Notice what they're like: that's the trait calling you." },
  nothing: { label: "Nothing sticks", meaning: "A quiet dream season. Your mind is resting. A good time to ask it a question before sleep." },
};

export interface DreamReading { style: string; hour: string; recall: string; theme: { label: string; meaning: string }; ritual: string }

export interface WitchReading {
  title: string;
  blend: string;
  craft: { name: string; power: string };
  hour: string;
  now: string;
  ritual: string[];
  dream: DreamReading | null;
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
    dream: dreamReading(p, q, them),
  };
}

/** The dream part of the witchy analysis, or null if those questions weren't answered. */
export function dreamReading(p: Profile, q: QuizAnswers, them?: string): DreamReading | null {
  if (!q.dreams || !q.dreamTheme) return null;
  const moonEl = MOON_ELEMENT[p.bigThree.moon] ?? "water";
  const hour = p.witch.light === "day"
    ? `Born by daylight, ${them ? "their" : "your"} clearest dreams come in the last sleep before waking. Catch them before ${them ? "they move" : "you move"}.`
    : p.witch.light === "night"
      ? `Born by night, ${them ? "their" : "your"} deepest dreams come early, in the first hours of sleep. A 3 a.m. wake-up can carry a message.`
      : "Add a birth time to find the dream hour. Until then, the dreams just before waking are the ones to catch.";
  const ritual = q.dreamTheme === "ex"
    ? "Before sleep, say: “I keep the lesson, not the person.” Write down anything you remember on waking."
    : q.dreams === "rarely"
      ? "Tonight, put a glass of water by the bed and tell yourself “I will remember.” Drink it when you wake, then write one word."
      : "Before sleep, ask yourself one question. Write down whatever you remember on waking, even one word.";
  return { style: DREAM_STYLE[moonEl], hour, recall: RECALL[q.dreams], theme: DREAM_THEME[q.dreamTheme], ritual };
}
