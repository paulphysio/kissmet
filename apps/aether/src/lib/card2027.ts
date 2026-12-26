// The free 2027 New Year card: a sign, a line for the year, and the "pull
// basket" theme that sign's stock pulls would draw from. Flavour only: no
// money, no prediction, every sign gets the same odds when pulls arrive.
import type { Sign } from "@kissmet/engine";
import { NUM, personalYear } from "./numbers";

export const YEAR = 2027;
export const SITE = "physionerdy-aether.expo.app";
export const CARD_W = 1080;
export const CARD_H = 1350;

export interface SignCard { title: string; line: string; basket: string; tickers: [string, string, string] }

export const SIGN_CARD: Record<Sign, SignCard> = {
  Aries: { title: "The Spark", line: "2027 rewards the first move. Start before you feel ready.", basket: "Fast movers", tickers: ["TSLA", "NVDA", "COIN"] },
  Taurus: { title: "The Keeper", line: "Build slowly, keep what you build, and let it grow.", basket: "Steady staples", tickers: ["KO", "COST", "GLD"] },
  Gemini: { title: "The Messenger", line: "Your words open doors this year. Say yes to more conversations.", basket: "Talk and tech", tickers: ["META", "GOOGL", "AMZN"] },
  Cancer: { title: "The Home", line: "Protect your circle and it grows around you.", basket: "Home and care", tickers: ["HD", "JNJ", "PG"] },
  Leo: { title: "The Spotlight", line: "Be seen. 2027 pays the ones who show up.", basket: "Brands everyone knows", tickers: ["AAPL", "NKE", "DIS"] },
  Virgo: { title: "The Craft", line: "Small fixes, done daily, add up to a big year.", basket: "Quiet engines", tickers: ["MSFT", "V", "ORCL"] },
  Libra: { title: "The Balance", line: "Partners carry you further than solo runs.", basket: "Taste and balance", tickers: ["SPY", "LULU", "SBUX"] },
  Scorpio: { title: "The Deep", line: "Go deep on one thing and it changes everything.", basket: "Deep tech", tickers: ["PLTR", "AMD", "CRWD"] },
  Sagittarius: { title: "The Voyager", line: "Say yes to the far-off plan. The road is the reward.", basket: "Travel and frontiers", tickers: ["ABNB", "BKNG", "UBER"] },
  Capricorn: { title: "The Summit", line: "Long climbs pay off in 2027. Keep going.", basket: "Blue chips", tickers: ["JPM", "BRK.B", "XOM"] },
  Aquarius: { title: "The Future", line: "Back the strange idea. You're early, not wrong.", basket: "Next wave", tickers: ["MSTR", "RKLB", "QQQ"] },
  Pisces: { title: "The Dreamer", line: "Make the dream visible and it finds its people.", basket: "Dreams and screens", tickers: ["NFLX", "SPOT", "RBLX"] },
};

export interface YearCardData extends SignCard {
  sign: Sign;
  name: string;
  /** Personal year number for 2027, when we know the birthday. */
  number?: number;
  numberName?: string;
}

/** Build the card. `date` is the birth date (YYYY-MM-DD), if known. */
export function yearCard(sign: Sign, name = "", date?: string): YearCardData {
  const base = SIGN_CARD[sign];
  const out: YearCardData = { ...base, sign, name: name.trim().slice(0, 24) };
  const m = date?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const n = personalYear(Number(m[2]), Number(m[3]), YEAR);
    out.number = n;
    out.numberName = NUM[n]?.name;
  }
  return out;
}

export const caption = (d: YearCardData) =>
  `My ${YEAR} card: ${d.sign}, ${d.title}. "${d.line}" Get yours at ${SITE}`;

export const fileName = (d: YearCardData) => `aether-${YEAR}-${d.sign.toLowerCase()}.png`;

/** Greedy word wrap with a measuring function; `max` caps the line count. */
export function wrap(text: string, width: number, measure: (s: string) => number, max = 4): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next) <= width || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > max) {
    const kept = lines.slice(0, max);
    kept[max - 1] = kept[max - 1].replace(/\s*\S*$/, "") + "…";
    return kept;
  }
  return lines;
}
