// Today's basket: the xStocks trending today, filtered by your zodiac sign and
// your lucky number, drawn as a tarot card. Pure functions, no network; the
// moves come from lib/trending.ts.
//
// - Sign → element (fire, earth, air, water). Each element's family is the
//   three signs' baskets together: 9 of the 36 xStocks.
// - Trending: the family ranked by today's 24-hour move, biggest first.
// - Lucky number: your numerology personal day (birthday + today). Each ticker
//   has a number too; stocks whose number is in harmony with yours (the
//   1·5·7, 2·4·8 and 3·6·9 triads) go first. The basket is the top three.
// - The card: Major Arcana number = your lucky number (7 → The Chariot).
import type { Sign } from "@kissmet/engine";
import { SIGN_CARD } from "./card2027";
import { letterValue, personalDay as dayOf, universalDay } from "./numbers";

export type Element = "Fire" | "Earth" | "Air" | "Water";
export const ELEMENT: Record<Sign, Element> = {
  Aries: "Fire", Leo: "Fire", Sagittarius: "Fire",
  Taurus: "Earth", Virgo: "Earth", Capricorn: "Earth",
  Gemini: "Air", Libra: "Air", Aquarius: "Air",
  Cancer: "Water", Scorpio: "Water", Pisces: "Water",
};
export const ELEMENT_GLYPH: Record<Element, string> = { Fire: "🜂", Earth: "🜃", Air: "🜁", Water: "🜄" };

const SIGNS = Object.keys(SIGN_CARD) as Sign[];

/** The 9 xStocks of a sign's element: its own three first, then its sister signs'. */
export function familyOf(sign: Sign): string[] {
  const el = ELEMENT[sign];
  const sisters = SIGNS.filter((s) => ELEMENT[s] === el && s !== sign);
  return [sign, ...sisters].flatMap((s) => SIGN_CARD[s].tickers.map((t) => `${t}x`));
}

/** Keeps digits apart, like numerology does: 1–9. */
const root = (n: number) => { while (n > 9) n = String(n).split("").reduce((a, c) => a + Number(c), 0); return n; };

/** A ticker's number: its letters (no "x", no dot) added up, Pythagorean style, down to 1–9. */
export function tickerNumber(ticker: string): number {
  const letters = ticker.replace(/x$/, "").replace(/[^A-Za-z]/g, "");
  return root(letters.split("").reduce((s, c) => s + letterValue(c), 0)) || 9;
}

const TRIAD = (n: number) => [[1, 5, 7], [2, 4, 8], [3, 6, 9]].find((t) => t.includes(n)) ?? [n];
export const inHarmony = (a: number, b: number) => TRIAD(a).includes(b);

/** Your personal day from a birthday and a date: the same number the Lucky days page uses. 1–9. */
export function personalDay(birthISO: string, todayISO: string): number {
  const [, bm, bd] = birthISO.split("-").map(Number);
  return root(dayOf(bm, bd, todayISO));
}

export interface Lucky { n: number; from: "birthday" | "today" }
export function luckyNumber(birthISO: string | null | undefined, todayISO: string): Lucky {
  return birthISO ? { n: personalDay(birthISO, todayISO), from: "birthday" } : { n: universalDay(todayISO), from: "today" };
}

/** The Major Arcana for 1–9, with a line for the day. Names match the soulbound badges. */
export const ARCANA: Record<number, { numeral: string; name: string; line: string }> = {
  1: { numeral: "I", name: "The Magician", line: "Begin. What you start today has your full power behind it." },
  2: { numeral: "II", name: "The High Priestess", line: "Trust the quiet signal. Wait, watch, then move." },
  3: { numeral: "III", name: "The Empress", line: "Growth comes from care. Plant, don’t force." },
  4: { numeral: "IV", name: "The Emperor", line: "Build structure. Steady hands win the day." },
  5: { numeral: "V", name: "The Hierophant", line: "Learn from what has lasted. Tradition has its reasons." },
  6: { numeral: "VI", name: "The Lovers", line: "Choose with your heart and your head together." },
  7: { numeral: "VII", name: "The Chariot", line: "Momentum is yours. Keep your direction." },
  8: { numeral: "VIII", name: "Strength", line: "Gentle courage. Hold steady through the swings." },
  9: { numeral: "IX", name: "The Hermit", line: "Step back and see the whole. Clarity before action." },
};

export interface Move { ticker: string; change: number }
export interface BasketRow { ticker: string; number: number; harmony: boolean; change: number | null }
export interface Basket { sign: Sign; element: Element; lucky: number; card: (typeof ARCANA)[number]; rows: BasketRow[]; tickers: string[]; trending: boolean }

/** Today's three, from the sign's family: in harmony with your number first, then by today's move. */
export function todaysBasket(sign: Sign, lucky: number, moves: Move[] | null): Basket {
  const change = new Map((moves ?? []).map((m) => [m.ticker, m.change]));
  const fam = familyOf(sign).map((ticker, i) => {
    const number = tickerNumber(ticker);
    return { ticker, number, harmony: inHarmony(lucky, number), change: change.has(ticker) ? change.get(ticker)! : null, i };
  });
  const trending = fam.some((r) => r.change !== null);
  fam.sort((a, b) =>
    Number(b.harmony) - Number(a.harmony) ||
    (trending ? Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0) : 0) ||
    a.i - b.i);
  const rows = fam.slice(0, 3).map(({ i: _i, ...r }) => r);
  return { sign, element: ELEMENT[sign], lucky, card: ARCANA[lucky] ?? ARCANA[9], rows, tickers: rows.map((r) => r.ticker), trending };
}

/** What a pull carries in its memo or gift link: the lucky number and the three tickers. */
export interface Pick { lucky: number; basket: string[] }

export const pickTag = (p: Pick | null | undefined) => (p ? `:${p.lucky}:${p.basket.join(",")}` : "");

/** Checks a lucky number and ticker list from a memo or link: 1–9, and 1–3 distinct stocks from the sign's family. */
export function readPick(sign: Sign, lucky: string | number | undefined, list: string | undefined): Pick | null {
  const n = Number(lucky);
  if (!Number.isInteger(n) || n < 1 || n > 9 || !list) return null;
  const basket = list.split(",");
  const fam = new Set(familyOf(sign));
  if (basket.length < 1 || basket.length > 3 || new Set(basket).size !== basket.length || !basket.every((t) => fam.has(t))) return null;
  return { lucky: n, basket };
}

/** The basket a pull was drawn from, rebuilt from what it carried (for the reveal and collection). */
export function basketFromPick(sign: Sign, pick: Pick, moves: Move[] | null): Basket {
  const change = new Map((moves ?? []).map((m) => [m.ticker, m.change]));
  const rows = pick.basket.map((ticker) => {
    const number = tickerNumber(ticker);
    return { ticker, number, harmony: inHarmony(pick.lucky, number), change: change.has(ticker) ? change.get(ticker)! : null };
  });
  return { sign, element: ELEMENT[sign], lucky: pick.lucky, card: ARCANA[pick.lucky] ?? ARCANA[9], rows, tickers: pick.basket, trending: rows.some((r) => r.change !== null) };
}
