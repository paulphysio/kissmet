// The 22 Major Arcana, the daily card and tarot spreads.
// Card of the day is seeded by birth date + today, so it stays the same all day.
// Spreads are a real shuffle: every draw is new, and cards can land reversed.
export type Lean = "yes" | "no" | "maybe";
export interface Card {
  n: string; name: string; glyph: string;
  meaning: string; // daily advice
  up: string;      // upright, general
  rev: string;     // reversed, general
  love: string;    // upright, about a relationship
  loveRev: string; // reversed, about a relationship
  lean: Lean;      // for yes-or-no questions
}

export const MAJOR: Card[] = [
  { n: "0", name: "The Fool", glyph: "☼", lean: "yes",
    meaning: "Say yes to the thing you'd normally talk yourself out of.",
    up: "A fresh start. Jump, even without the full map.", rev: "Leaping without looking. Slow down before you fall.",
    love: "New, playful, light. Fun first, labels later.", loveRev: "Not ready to commit, or not taking it seriously." },
  { n: "I", name: "The Magician", glyph: "✧", lean: "yes",
    meaning: "You already have what you need. Use it today, not someday.",
    up: "You have the tools and the skill. Make it happen.", rev: "Smooth talk, little action. Check what's real.",
    love: "Strong attraction and real effort to win someone over.", loveRev: "Charm that might be a performance. Watch actions, not words." },
  { n: "II", name: "The High Priestess", glyph: "☾", lean: "maybe",
    meaning: "Your gut knows. Listen more than you speak.",
    up: "Trust your intuition. The answer isn't on the surface.", rev: "Ignoring your gut, or secrets kept from you.",
    love: "A quiet, deep pull. Not everything has been said yet.", loveRev: "Mixed signals. Something is being held back." },
  { n: "III", name: "The Empress", glyph: "❀", lean: "yes",
    meaning: "Be soft with yourself. Something is growing slowly.",
    up: "Growth, comfort, abundance. Let it bloom.", rev: "Giving too much, or neglecting yourself.",
    love: "Warm, nurturing, sensual. Care flows both ways.", loveRev: "Smothering or being smothered. Rebalance the giving." },
  { n: "IV", name: "The Emperor", glyph: "♜", lean: "yes",
    meaning: "Set a boundary and keep it, kindly.",
    up: "Structure and steady leadership. Take charge.", rev: "Too rigid or too controlling. Loosen the grip.",
    love: "Stable, protective, someone who shows up.", loveRev: "Control issues. Who's making all the rules?" },
  { n: "V", name: "The Hierophant", glyph: "⚷", lean: "maybe",
    meaning: "Ask someone wiser. Old advice still works.",
    up: "Tradition, learning, doing it the proven way.", rev: "Breaking the rules, or rules that don't fit you.",
    love: "Serious intentions. Family, commitment, the classic path.", loveRev: "Different values about what a relationship should be." },
  { n: "VI", name: "The Lovers", glyph: "♡", lean: "yes",
    meaning: "A choice of the heart. Pick what matches your values.",
    up: "A real connection and an important choice.", rev: "Out of sync, or a choice you keep avoiding.",
    love: "Deep chemistry and matching values. This one counts.", loveRev: "Pulling in different directions. Talk about what you each want." },
  { n: "VII", name: "The Chariot", glyph: "➶", lean: "yes",
    meaning: "Move. Momentum beats perfect timing.",
    up: "Drive and willpower. You win by moving.", rev: "Scattered energy, going nowhere fast.",
    love: "Things move quickly. Someone is going for it.", loveRev: "One wants to speed up, the other to brake." },
  { n: "VIII", name: "Strength", glyph: "∞", lean: "yes",
    meaning: "Gentle beats loud. Patience is your power today.",
    up: "Quiet courage. Soft hands, steady heart.", rev: "Self-doubt, or losing your temper.",
    love: "Patience and tenderness carry this through.", loveRev: "Insecurity creeping in. Reassure, don't test." },
  { n: "IX", name: "The Hermit", glyph: "✶", lean: "maybe",
    meaning: "Take an hour alone. The answer comes in quiet.",
    up: "Step back and think. Solitude brings clarity.", rev: "Isolating too long, or avoiding people.",
    love: "Someone needs space to figure themselves out first.", loveRev: "Withdrawn and hard to reach. Don't chase, invite." },
  { n: "X", name: "Wheel of Fortune", glyph: "☸︎", lean: "yes",
    meaning: "Things are turning. Don't cling to how it was.",
    up: "Luck turns. Timing is on your side.", rev: "A rough patch that won't last. Ride it out.",
    love: "Fate-like timing. A meeting or turn that feels meant.", loveRev: "Bad timing, not a bad person. Wait for the turn." },
  { n: "XI", name: "Justice", glyph: "⚖︎", lean: "maybe",
    meaning: "Be honest, especially where it costs you.",
    up: "Fairness and truth. What you give comes back.", rev: "Something unfair, or a truth being dodged.",
    love: "An equal partnership. Honest talk fixes things.", loveRev: "One side gives more. Name the imbalance." },
  { n: "XII", name: "The Hanged Man", glyph: "⧖", lean: "no",
    meaning: "Pause. Look at it upside down and it makes sense.",
    up: "Pause and see it differently. Waiting is useful.", rev: "Stuck and stalling. Time to decide.",
    love: "On hold. Not over, just suspended.", loveRev: "Waiting for someone who isn't moving. Choose yourself." },
  { n: "XIII", name: "Death", glyph: "✝︎", lean: "maybe",
    meaning: "Something ends so something better can start.",
    up: "An ending that clears the way. Change, not doom.", rev: "Holding on to what's already over.",
    love: "An old pattern ends. The bond can be reborn or released.", loveRev: "Clinging to how it used to be. Let it change." },
  { n: "XIV", name: "Temperance", glyph: "⚗︎", lean: "yes",
    meaning: "Not too much, not too little. Find the middle.",
    up: "Balance and patience. Blend, don't force.", rev: "Too much, too fast. Find the middle again.",
    love: "Easy balance. You calm each other down.", loveRev: "Extremes: hot then cold. Steady the rhythm." },
  { n: "XV", name: "The Devil", glyph: "⛓︎", lean: "no",
    meaning: "Notice the habit that's holding you, and loosen it.",
    up: "A pull that's hard to resist. Know what's binding you.", rev: "Breaking free from something that held you.",
    love: "Intense attraction, maybe obsession. Hot, but check it's healthy.", loveRev: "Walking away from something toxic. Good." },
  { n: "XVI", name: "The Tower", glyph: "⚡︎", lean: "no",
    meaning: "A surprise shakes things. What survives is real.",
    up: "Sudden shake-up. What falls wasn't solid.", rev: "Avoiding a needed change, or a near miss.",
    love: "A shock or big fight. What's left after is the truth.", loveRev: "A storm you're bracing for. Talk before it breaks." },
  { n: "XVII", name: "The Star", glyph: "★", lean: "yes",
    meaning: "Hope is back. Make a wish and act on it.",
    up: "Hope and healing. Things are getting better.", rev: "Feeling hopeless. The light is still there.",
    love: "Healing love. Someone who makes you feel safe again.", loveRev: "Doubting love can work. Give it a little faith." },
  { n: "XVIII", name: "The Moon", glyph: "☽", lean: "no",
    meaning: "Not everything is as it seems. Wait for daylight.",
    up: "Confusion and half-truths. Wait for clarity.", rev: "The fog lifts. The truth comes out.",
    love: "Mystery and mixed feelings. Don't assume, ask.", loveRev: "Something hidden comes to light. Clarity arrives." },
  { n: "XIX", name: "The Sun", glyph: "☀︎", lean: "yes",
    meaning: "Joy, warmth, being seen. Say yes to plans.",
    up: "Joy, success, warmth. A clear yes.", rev: "Joy dimmed by worry. Still good underneath.",
    love: "Happy, open, proud of each other. Pure warmth.", loveRev: "Good love, cloudy day. Plan something fun." },
  { n: "XX", name: "Judgement", glyph: "♬", lean: "yes",
    meaning: "A call you can't ignore. Answer it.",
    up: "A wake-up call. Answer it and level up.", rev: "Self-doubt silences the call. Listen anyway.",
    love: "A second chance or a big decision about the future.", loveRev: "Old wounds replayed. Forgive or move on." },
  { n: "XXI", name: "The World", glyph: "◯", lean: "yes",
    meaning: "A cycle completes. Celebrate before the next one.",
    up: "Completion. You made it. Celebrate.", rev: "Almost there. Finish what you started.",
    love: "Whole and complete. A bond that feels like home.", loveRev: "So close. One last step to really commit." },
];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

export const cardOfTheDay = (birthDate: string, today: string): Card => MAJOR[hash(`${birthDate}|${today}`) % MAJOR.length];

// ---- Spreads -------------------------------------------------------------

export type SpreadId = "yesno" | "ppf" | "bond" | "cross";
export interface Position { label: string; hint: string; love?: boolean }
export interface Spread { id: SpreadId; name: string; glyph: string; blurb: string; ask: string; positions: Position[] }

export const SPREADS: Spread[] = [
  { id: "yesno", name: "Yes or no", glyph: "☍", blurb: "One card, one straight answer.",
    ask: "Ask something with a yes or no answer.",
    positions: [{ label: "The answer", hint: "What the cards lean to" }] },
  { id: "ppf", name: "Past · Present · Future", glyph: "☾☀︎★", blurb: "Where it came from and where it's going.",
    ask: "Think of a situation, or just let it speak.",
    positions: [
      { label: "Past", hint: "What led here" },
      { label: "Present", hint: "What's true now" },
      { label: "Future", hint: "Where it's heading" },
    ] },
  { id: "bond", name: "You · Them · The bond", glyph: "♡", blurb: "Three cards for two people.",
    ask: "Think of the two of you.",
    positions: [
      { label: "You", hint: "What you bring", love: true },
      { label: "Them", hint: "What they bring", love: true },
      { label: "The bond", hint: "What it becomes", love: true },
    ] },
  { id: "cross", name: "The crossroads", glyph: "✛", blurb: "Five cards for a decision.",
    ask: "Name the choice in your head.",
    positions: [
      { label: "The heart of it", hint: "What this is really about" },
      { label: "In the way", hint: "The block" },
      { label: "Hidden", hint: "What you're not seeing" },
      { label: "Advice", hint: "What to do" },
      { label: "Outcome", hint: "If you follow it" },
    ] },
];

export const spreadById = (id: string | undefined): Spread => SPREADS.find((x) => x.id === id) ?? SPREADS[1];

export interface Drawn { card: Card; reversed: boolean }

/** Fisher–Yates shuffle, then deal from the top. About 1 in 4 cards lands reversed. */
export function draw(count: number, rand: () => number = Math.random): Drawn[] {
  const deck = MAJOR.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, count).map((card) => ({ card, reversed: rand() < 0.25 }));
}

/** The text for one card in one position. */
export const cardText = (d: Drawn, pos: Position) =>
  pos.love ? (d.reversed ? d.card.loveRev : d.card.love) : d.reversed ? d.card.rev : d.card.up;

/** A short overall reading drawn from the whole spread. */
export function summary(spread: Spread, cards: Drawn[]): { verdict: string; lines: string[] } {
  if (spread.id === "yesno") {
    const d = cards[0];
    // Reversed softens: yes becomes maybe, maybe becomes no.
    const lean: Lean = !d.reversed ? d.card.lean : d.card.lean === "yes" ? "maybe" : "no";
    const verdict = lean === "yes" ? "Yes." : lean === "no" ? "Not now." : "Maybe. It depends on you.";
    const why = d.reversed ? `${d.card.name} came up reversed, so the energy is blocked or delayed.` : `${d.card.name} came up upright.`;
    return { verdict, lines: [why, d.reversed ? d.card.rev : d.card.up] };
  }

  const rev = cards.filter((d) => d.reversed).length;
  const yes = cards.filter((d) => !d.reversed && d.card.lean === "yes").length;
  const hard = cards.filter((d) => d.card.lean === "no").length;
  const lines: string[] = [];

  if (rev === 0) lines.push("Every card upright: the energy is flowing, nothing is stuck.");
  else if (rev >= Math.ceil(cards.length / 2)) lines.push("Lots of reversed cards: something is blocked. Look at what you're resisting.");
  else lines.push(`${rev} reversed ${rev === 1 ? "card" : "cards"}: mostly moving, with one knot to untie.`);

  if (hard >= 2) lines.push("The Moon, Tower, Devil or Hanged Man showing up twice says: don't rush this.");

  const last = cards[cards.length - 1];
  if (spread.id === "bond") {
    const [you, them] = cards;
    if (you.reversed !== them.reversed) lines.push("One of you is open and one is guarded right now. Meet in the middle.");
    else if (!you.reversed) lines.push("You're both showing up with open hands.");
    else lines.push("You're both holding back. Someone has to go first.");
  } else if (spread.id === "ppf") {
    lines.push(last.reversed ? "The future card is reversed: the path is there, but it needs a push from you." : "The future card is upright: keep going the way you're going.");
  } else if (spread.id === "cross") {
    const advice = cards[3];
    lines.push(`The advice card is ${advice.card.name}${advice.reversed ? " reversed" : ""}: ${(advice.reversed ? advice.card.rev : advice.card.up).toLowerCase()}`);
  }

  const verdict = yes >= Math.ceil(cards.length * 0.6) ? "The cards are warm."
    : rev + hard >= cards.length ? "The cards say: careful."
    : "A mixed spread. Read it slowly.";
  return { verdict, lines };
}

// ---- Saving readings -----------------------------------------------------

/** A drawn card as stored: the card number and whether it was reversed. */
export interface SavedCard { n: string; r: boolean }

export const encodeCards = (cards: Drawn[]): SavedCard[] => cards.map((d) => ({ n: d.card.n, r: d.reversed }));

/** Turns a stored reading back into cards. Null if it doesn't fit the spread (old or damaged data). */
export function decodeReading(spreadId: unknown, cards: unknown): { spread: Spread; cards: Drawn[] } | null {
  const spread = SPREADS.find((x) => x.id === spreadId);
  if (!spread || !Array.isArray(cards) || cards.length !== spread.positions.length) return null;
  const out: Drawn[] = [];
  for (const c of cards as Partial<SavedCard>[]) {
    const card = MAJOR.find((m) => m.n === c?.n);
    if (!card) return null;
    out.push({ card, reversed: c.r === true });
  }
  return { spread, cards: out };
}
