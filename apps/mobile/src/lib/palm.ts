// Palm reading. Two ways in:
//  - guided: you look at your own hand and answer six questions (free, offline);
//  - photo: one picture goes to the chat server, Claude reads it, nothing is stored there.
// Both produce the same PalmReading, saved on the profile (never the photo).
import type { Element } from "@kissmet/engine";

export type PalmLineKey = "heart" | "head" | "life" | "fate";
export interface PalmLine { seen: string; meaning: string }
export interface PalmReading {
  shape: Element;
  heart: PalmLine; head: PalmLine; life: PalmLine; fate: PalmLine;
  verdict: string;
  tip: string;
}
export interface SavedPalm { reading: PalmReading; source: "guided" | "photo"; taken: string }

export const LINES: { key: PalmLineKey; name: string; where: string }[] = [
  { key: "heart", name: "Heart line", where: "the top crease, just under the fingers" },
  { key: "head", name: "Head line", where: "the middle crease, across the palm" },
  { key: "life", name: "Life line", where: "the curve around the thumb" },
  { key: "fate", name: "Fate line", where: "the line running up the middle" },
];

export const HAND: Record<Element, { title: string; about: string; tip: string }> = {
  earth: { title: "The Earth Hand", about: "Practical, loyal, good with your hands. You trust what you can touch.",
    tip: "Make something with your hands this week: cook, plant, fix, build." },
  air: { title: "The Air Hand", about: "Curious, chatty, always thinking. Ideas are your playground.",
    tip: "Write down three ideas you keep talking about, and start the smallest one." },
  fire: { title: "The Fire Hand", about: "Bold, warm, quick to act. You light rooms up and get bored fast.",
    tip: "Pick one thing you started and finish it before starting anything new." },
  water: { title: "The Water Hand", about: "Sensitive, intuitive, creative. You feel the room before you see it.",
    tip: "Give yourself one evening with no one else's feelings to hold." },
};

/** Traditional palmistry: palm shape + finger length = the hand's element. */
export const handElement = (palm: "square" | "long", fingers: "short" | "long"): Element =>
  palm === "square" ? (fingers === "short" ? "earth" : "air") : fingers === "short" ? "fire" : "water";

interface Option { value: string; label: string; seen: string; meaning: string }
export interface PalmQuestion {
  key: "palm" | "fingers" | PalmLineKey;
  line?: PalmLineKey; // which line to light up on the drawing
  ask: (them?: string) => string;
  help: string;
  options: Option[];
}

const yours = (them?: string) => (them ? `${them}'s` : "your");

export const PALM_QUESTIONS: PalmQuestion[] = [
  { key: "palm", ask: (t) => `Look at ${yours(t)} palm. Which shape is it?`, help: "Just the palm, without the fingers.",
    options: [
      { value: "square", label: "Square", seen: "", meaning: "About as wide as it is long." },
      { value: "long", label: "Long", seen: "", meaning: "Clearly longer than it is wide." },
    ] },
  { key: "fingers", ask: () => "And the fingers?", help: "Compare the middle finger to the length of the palm.",
    options: [
      { value: "short", label: "Short", seen: "", meaning: "Shorter than the palm." },
      { value: "long", label: "Long", seen: "", meaning: "About as long as the palm." },
    ] },
  { key: "heart", line: "heart", ask: () => "Where does the heart line end?", help: "The top crease, under the fingers. Follow it toward the index finger.",
    options: [
      { value: "index", label: "Under the index finger", seen: "Curves up and ends under the index finger.",
        meaning: "Warm and idealistic in love. You want the real thing and you'll wait for it." },
      { value: "between", label: "Between index and middle", seen: "Ends between the index and middle fingers.",
        meaning: "Open-hearted but grounded. You fall in love with your eyes open." },
      { value: "middle", label: "Under the middle finger", seen: "Ends under the middle finger.",
        meaning: "You love on your own terms. Freedom matters, and you show love by doing things." },
      { value: "straight", label: "Straight across", seen: "Runs fairly straight across the palm.",
        meaning: "Steady and private. Feelings run deep, but you don't put them on display." },
    ] },
  { key: "head", line: "head", ask: () => "How does the head line run?", help: "The middle crease. Look at where it goes as it crosses the palm.",
    options: [
      { value: "straight", label: "Straight across", seen: "Straight and level across the palm.",
        meaning: "A practical, logical thinker. You like facts, plans and finished lists." },
      { value: "gentle", label: "Gently sloping", seen: "Slopes gently down as it crosses.",
        meaning: "You think with both sides: logical when needed, creative when it counts." },
      { value: "steep", label: "Dips toward the wrist", seen: "Slopes down steeply toward the wrist.",
        meaning: "Imaginative and dreamy. Ideas come to you as pictures and feelings, not lists." },
      { value: "joined", label: "Starts joined to the life line", seen: "Starts joined to the life line.",
        meaning: "Careful before you leap. You think it through, then commit all the way." },
    ] },
  { key: "life", line: "life", ask: () => "And the life line?", help: "The curve around the thumb. It's about energy and change, not how long you live.",
    options: [
      { value: "wide", label: "Wide sweeping curve", seen: "Sweeps wide into the palm.",
        meaning: "Big energy. You love people, plans and adventure, and you bounce back fast." },
      { value: "close", label: "Hugs the thumb", seen: "Stays close to the thumb.",
        meaning: "Your energy works best in small doses. You recharge alone, and that's a strength." },
      { value: "deep", label: "Deep and clear", seen: "Deep and clear all the way.",
        meaning: "Steady stamina. You keep going when other people quit." },
      { value: "broken", label: "Breaks or splits", seen: "Has breaks or a split along the way.",
        meaning: "Life comes in big chapters. You're good at starting over and reinventing yourself." },
    ] },
  { key: "fate", line: "fate", ask: () => "Can you see a fate line?", help: "A line running up the middle of the palm toward the middle finger. Many people don't have one.",
    options: [
      { value: "clear", label: "Clear and deep", seen: "A clear line up the middle.",
        meaning: "A strong sense of direction. You know what you're working toward." },
      { value: "faint", label: "Faint or starts halfway", seen: "Faint, or starts halfway up.",
        meaning: "Your path finds you later, or you build it as you go. Both work." },
      { value: "none", label: "Can't find one", seen: "No clear fate line.",
        meaning: "A free spirit. You make your own path instead of following one." },
    ] },
];

export type PalmAnswers = Partial<Record<PalmQuestion["key"], string>>;

/** Builds the reading from guided answers. Every question must be answered. */
export function guidedReading(a: PalmAnswers): PalmReading {
  const shape = handElement(a.palm === "long" ? "long" : "square", a.fingers === "long" ? "long" : "short");
  const line = (k: PalmLineKey): PalmLine => {
    const q = PALM_QUESTIONS.find((x) => x.key === k)!;
    const o = q.options.find((x) => x.value === a[k]) ?? q.options[0];
    return { seen: o.seen, meaning: o.meaning };
  };
  return {
    shape,
    heart: line("heart"), head: line("head"), life: line("life"), fate: line("fate"),
    verdict: HAND[shape].about,
    tip: HAND[shape].tip,
  };
}

const isLine = (x: unknown): x is PalmLine =>
  typeof x === "object" && x !== null && typeof (x as PalmLine).seen === "string" && typeof (x as PalmLine).meaning === "string";

/** Checks a reading that came back from the server before it's shown or saved. */
export function isPalmReading(x: unknown): x is PalmReading {
  const r = x as PalmReading;
  return typeof r === "object" && r !== null && ["earth", "air", "fire", "water"].includes(r.shape)
    && isLine(r.heart) && isLine(r.head) && isLine(r.life) && isLine(r.fate)
    && typeof r.verdict === "string" && typeof r.tip === "string";
}
