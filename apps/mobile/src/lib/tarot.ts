// Card of the day from the 22 Major Arcana. The draw is seeded by the birth
// date and today's date: the same person sees the same card all day.
export interface Card { n: string; name: string; glyph: string; meaning: string }

export const MAJOR: Card[] = [
  { n: "0", name: "The Fool", glyph: "☼", meaning: "Say yes to the thing you'd normally talk yourself out of." },
  { n: "I", name: "The Magician", glyph: "✧", meaning: "You already have what you need. Use it today, not someday." },
  { n: "II", name: "The High Priestess", glyph: "☾", meaning: "Your gut knows. Listen more than you speak." },
  { n: "III", name: "The Empress", glyph: "❀", meaning: "Be soft with yourself. Something is growing slowly." },
  { n: "IV", name: "The Emperor", glyph: "♜", meaning: "Set a boundary and keep it, kindly." },
  { n: "V", name: "The Hierophant", glyph: "⚷", meaning: "Ask someone wiser. Old advice still works." },
  { n: "VI", name: "The Lovers", glyph: "♡", meaning: "A choice of the heart. Pick what matches your values." },
  { n: "VII", name: "The Chariot", glyph: "➶", meaning: "Move. Momentum beats perfect timing." },
  { n: "VIII", name: "Strength", glyph: "∞", meaning: "Gentle beats loud. Patience is your power today." },
  { n: "IX", name: "The Hermit", glyph: "✶", meaning: "Take an hour alone. The answer comes in quiet." },
  { n: "X", name: "Wheel of Fortune", glyph: "☸", meaning: "Things are turning. Don't cling to how it was." },
  { n: "XI", name: "Justice", glyph: "⚖", meaning: "Be honest, especially where it costs you." },
  { n: "XII", name: "The Hanged Man", glyph: "⧖", meaning: "Pause. Look at it upside down and it makes sense." },
  { n: "XIII", name: "Death", glyph: "✝", meaning: "Something ends so something better can start." },
  { n: "XIV", name: "Temperance", glyph: "⚗", meaning: "Not too much, not too little. Find the middle." },
  { n: "XV", name: "The Devil", glyph: "⛓", meaning: "Notice the habit that's holding you, and loosen it." },
  { n: "XVI", name: "The Tower", glyph: "⚡", meaning: "A surprise shakes things. What survives is real." },
  { n: "XVII", name: "The Star", glyph: "★", meaning: "Hope is back. Make a wish and act on it." },
  { n: "XVIII", name: "The Moon", glyph: "☽", meaning: "Not everything is as it seems. Wait for daylight." },
  { n: "XIX", name: "The Sun", glyph: "☀", meaning: "Joy, warmth, being seen. Say yes to plans." },
  { n: "XX", name: "Judgement", glyph: "♬", meaning: "A call you can't ignore. Answer it." },
  { n: "XXI", name: "The World", glyph: "◯", meaning: "A cycle completes. Celebrate before the next one." },
];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

export const cardOfTheDay = (birthDate: string, today: string): Card => MAJOR[hash(`${birthDate}|${today}`) % MAJOR.length];
