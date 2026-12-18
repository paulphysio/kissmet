// Beyond the stars: palm, face and tarot readings feeding into a match.
// The engine score stays the same (birth data only); this adds a second,
// blended score that moves when you've read both hands, both faces, or drawn
// cards about the two of you. Everything here is local and deterministic.
import type { Element } from "@kissmet/engine";
import { FACE, type FaceElement, type SavedFace } from "./face";
import { HAND, type SavedPalm } from "./palm";
import type { SavedProfile } from "./profiles";
import { decodeReading, summary, type Drawn, type Spread } from "./tarot";

export type BeyondId = "palm" | "face" | "tarot";
export interface BeyondPart {
  id: BeyondId;
  title: string;
  /** 0–100, or null when the reading is missing. */
  score: number | null;
  lines: string[];
  /** What to do to fill it in, when it's missing. */
  missing?: string;
}
export interface Beyond {
  parts: BeyondPart[];
  stars: number;
  /** Stars blended with whatever readings exist; equals stars when there are none. */
  blended: number;
  used: number;
}

/** A tarot reading about the two of them, already decoded. */
export interface TarotForPair { spread: Spread; cards: Drawn[]; at: string }

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(x)));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Same element fit the Western engine uses for Sun and Moon.
const HAND_FIT: Record<string, number> = {
  "fire-fire": 1, "earth-earth": 1, "air-air": 1, "water-water": 1,
  "fire-air": 1, "earth-water": 1, "fire-earth": -0.5, "fire-water": -0.7,
  "air-earth": -0.5, "air-water": -0.5,
};
const handFit = (x: Element, y: Element) => HAND_FIT[`${x}-${y}`] ?? HAND_FIT[`${y}-${x}`] ?? 0;
const HAND_PAIR: Record<string, string> = {
  same: "Matching hands: you work at the same speed and want the same things from a day.",
  easy: "Hands that feed each other: one sparks, the other keeps it going.",
  hard: "Hands that pull different ways: one wants to move, the other wants to settle. Name it and it gets easier.",
};

// Five-element cycle used in Chinese face reading: wood feeds fire, fire feeds earth...
const CYCLE: FaceElement[] = ["wood", "fire", "earth", "metal", "water"];
function faceFit(a: FaceElement, b: FaceElement): { score: number; line: string } {
  if (a === b) return { score: 72, line: "The same element: you recognise each other fast, and can get stubborn in the same places." };
  const ia = CYCLE.indexOf(a), ib = CYCLE.indexOf(b);
  if ((ia + 1) % 5 === ib) return { score: 88, line: `${cap(a)} feeds ${b}: one of you naturally builds the other up.` };
  if ((ib + 1) % 5 === ia) return { score: 88, line: `${cap(b)} feeds ${a}: one of you naturally builds the other up.` };
  return { score: 40, line: `${cap(a)} and ${b} check each other: real friction, but also honesty. Neither lets the other coast.` };
}

const sameName = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();

/** The saved profile for a person in the pair, matched on name and birth date. */
export function findProfile(profiles: SavedProfile[], name: string, date: string): SavedProfile | undefined {
  return profiles.find((p) => sameName(p.draft.name, name) && p.draft.date === date)
    ?? profiles.find((p) => sameName(p.draft.name, name));
}

function palmPart(A: string, B: string, a?: SavedPalm, b?: SavedPalm): BeyondPart {
  const title = "Your hands";
  if (!a || !b) {
    const who = !a && !b ? "both your palms" : !a ? `${A}'s palm` : `${B}'s palm`;
    return { id: "palm", title, score: null, lines: [], missing: `Read ${who} to add hands to the match.` };
  }
  const x = a.reading.shape, y = b.reading.shape;
  const fit = handFit(x, y);
  const kind = x === y ? "same" : fit > 0 ? "easy" : "hard";
  // Heart lines speak to love; same family of answers lifts the score a little.
  const heartBonus = a.reading.heart.seen === b.reading.heart.seen ? 6 : 0;
  return {
    id: "palm", title,
    score: clamp(55 + fit * 30 + heartBonus, 15, 95),
    lines: [
      `${A}: ${HAND[x].title}. ${B}: ${HAND[y].title}.`,
      HAND_PAIR[kind],
      `In love, ${A}: ${a.reading.heart.meaning.toLowerCase()}`,
      `${B}: ${b.reading.heart.meaning.toLowerCase()}`,
    ],
  };
}

function facePart(A: string, B: string, a?: SavedFace, b?: SavedFace): BeyondPart {
  const title = "Your faces";
  if (!a || !b) {
    const who = !a && !b ? "both your faces" : !a ? `${A}'s face` : `${B}'s face`;
    return { id: "face", title, score: null, lines: [], missing: `Read ${who} to add face reading to the match.` };
  }
  const x = a.reading.element, y = b.reading.element;
  const f = faceFit(x, y);
  return {
    id: "face", title, score: f.score,
    lines: [`${A}: ${FACE[x].title}. ${B}: ${FACE[y].title}.`, f.line],
  };
}

function tarotPart(B: string, t?: TarotForPair): BeyondPart {
  const title = "The cards";
  if (!t) return { id: "tarot", title, score: null, lines: [], missing: `Pull cards about you and ${B} to add them to the match.` };
  const n = t.cards.length;
  const up = t.cards.filter((d) => !d.reversed).length;
  const warm = t.cards.filter((d) => !d.reversed && d.card.lean === "yes").length;
  const hard = t.cards.filter((d) => d.card.lean === "no").length;
  const score = clamp(50 + (40 * (warm - hard)) / n + (10 * (up - (n - up))) / n, 10, 95);
  const sum = summary(t.spread, t.cards);
  const when = new Date(t.at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return {
    id: "tarot", title, score,
    lines: [`From your ${t.spread.name} reading on ${when}: ${sum.verdict}`, ...sum.lines.slice(0, 2)],
  };
}

/** Readings count for 30% at most, split between those that exist. */
export const BEYOND_SHARE = 0.3;

export function beyond(opts: {
  A: string; B: string; stars: number;
  palmA?: SavedPalm; palmB?: SavedPalm; faceA?: SavedFace; faceB?: SavedFace; tarot?: TarotForPair;
}): Beyond {
  const parts = [
    palmPart(opts.A, opts.B, opts.palmA, opts.palmB),
    facePart(opts.A, opts.B, opts.faceA, opts.faceB),
    tarotPart(opts.B, opts.tarot),
  ];
  const have = parts.filter((p) => p.score !== null).map((p) => p.score as number);
  // Each reading adds 10%, up to 30% for all three, so one reading can't swing it much.
  const share = (BEYOND_SHARE / 3) * have.length;
  const avg = have.length ? have.reduce((s, x) => s + x, 0) / have.length : opts.stars;
  return { parts, stars: opts.stars, blended: clamp(opts.stars * (1 - share) + avg * share), used: have.length };
}

/** Convenience for screens: pull the saved readings for a pair out of the profile list. */
export function readingsFor(profiles: SavedProfile[], a: { name: string; date: string }, b: { name: string; date: string }) {
  const pa = findProfile(profiles, a.name, a.date);
  const pb = findProfile(profiles, b.name, b.date);
  return { pa, pb, palmA: pa?.palm, palmB: pb?.palm, faceA: pa?.face, faceB: pb?.face };
}

/** The newest saved tarot reading about B from the last 30 days, decoded. */
export function latestTarotAbout(
  items: { spread: string; them?: string; cards: unknown; at: string }[],
  B: string,
  now = Date.now(),
): TarotForPair | undefined {
  const month = 30 * 24 * 3600 * 1000;
  for (const x of items) {
    if (!x.them || !sameName(x.them, B)) continue;
    if (now - Date.parse(x.at) > month) continue;
    const r = decodeReading(x.spread, x.cards);
    if (r) return { ...r, at: x.at };
  }
  return undefined;
}
