// Stock pack draws. A pull is fully decided by a 32-byte seed (from the
// payment's transaction signature), so anyone can re-run it and check it.
// Odds are the same for every sign; the sign only picks the stock pool.
import type { Sign } from "@kissmet/engine";
import { SIGN_CARD } from "./card2027";
import { hex, sha256, utf8 } from "./sha256";
import type { Pick } from "./basket";

export type Rarity = "Common" | "Rare" | "Epic" | "Legend";
export const TIERS = [10, 25, 50] as const;
export type Tier = (typeof TIERS)[number];

/** Odds and value ranges for a $10 pack; bigger packs scale the values. `k` skews values toward the low end. */
export const ODDS: { rarity: Rarity; p: number; lo: number; hi: number; k: number; items: [number, number] }[] = [
  { rarity: "Common", p: 0.72, lo: 4, hi: 7, k: 1, items: [1, 1] },
  { rarity: "Rare", p: 0.2, lo: 8, hi: 14, k: 1.5, items: [1, 2] },
  { rarity: "Epic", p: 0.07, lo: 14, hi: 40, k: 2, items: [2, 2] },
  { rarity: "Legend", p: 0.01, lo: 40, hi: 250, k: 3, items: [2, 3] },
];

/** Average payout per $1 spent: sum of p × mean value, where mean of lo + (hi-lo)·u^k is lo + (hi-lo)/(k+1). */
export const EV = ODDS.reduce((s, o) => s + o.p * (o.lo + (o.hi - o.lo) / (o.k + 1)), 0) / 10;
export const JACKPOT = (tier: Tier) => 250 * (tier / 10);

/** The deck's core xStocks plus the sign's own basket. */
const CORE = ["NVDA", "TSLA", "AAPL", "SPY"];
export function poolFor(sign: Sign): string[] {
  return [...new Set([...SIGN_CARD[sign].tickers, ...CORE])].map((t) => `${t}x`);
}

export const BADGES = [
  "The Fool", "The Magician", "The High Priestess", "The Empress", "The Emperor", "The Hierophant",
  "The Lovers", "The Chariot", "Strength", "The Hermit", "Wheel of Fortune", "Justice", "The Hanged Man",
  "Death", "Temperance", "The Devil", "The Tower", "The Star", "The Moon", "The Sun", "Judgement", "The World",
];

export interface PullItem { ticker: string; usd: number }
export interface Pull {
  rarity: Rarity;
  total: number;
  items: PullItem[];
  badge: string;
  /** Hex of the seed, for the Verify screen. */
  seed: string;
}

/** A deterministic stream of numbers in [0, 1) from a seed. */
function stream(seed: Uint8Array) {
  let block = seed;
  let i = 0;
  return () => {
    if (i + 4 > block.length) { block = sha256(block); i = 0; }
    const v = ((block[i] << 24) | (block[i + 1] << 16) | (block[i + 2] << 8) | block[i + 3]) >>> 0;
    i += 4;
    return v / 2 ** 32;
  };
}

/** The seed for a paid pull: sha256(signature bytes ‖ "aether:" ‖ sign ‖ ":" ‖ tier). */
export function seedFrom(sigBytes: Uint8Array, sign: Sign, tier: Tier): Uint8Array {
  const tag = utf8(`aether:${sign}:${tier}`);
  const all = new Uint8Array(sigBytes.length + tag.length);
  all.set(sigBytes);
  all.set(tag, sigBytes.length);
  return sha256(all);
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** A pull. With a pick (today's basket and lucky number), the stocks come from the basket and the badge is the day's card. */
export function drawPull(seed: Uint8Array, sign: Sign, tier: Tier, pick?: Pick | null): Pull {
  const r = stream(seed);
  const roll = r();
  let acc = 0;
  const o = ODDS.find((x) => (acc += x.p) > roll) ?? ODDS[0];
  const scale = tier / 10;
  const total = cents((o.lo + (o.hi - o.lo) * r() ** o.k) * scale);

  const pool = pick?.basket.length ? pick.basket : poolFor(sign);
  const n = o.items[0] + Math.floor(r() * (o.items[1] - o.items[0] + 1));
  const picks: string[] = [];
  while (picks.length < Math.min(n, pool.length)) {
    const t = pool[Math.floor(r() * pool.length)];
    if (!picks.includes(t)) picks.push(t);
  }
  // Split the total: the first stock gets the biggest share.
  const weights = picks.map((_, i) => (i === 0 ? 2 : 1) * (0.6 + r() * 0.4));
  const wsum = weights.reduce((a, b) => a + b, 0);
  const items = picks.map((ticker, i) => ({ ticker, usd: cents((total * weights[i]) / wsum) }));
  items[0].usd = cents(total - items.slice(1).reduce((s, x) => s + x.usd, 0));

  const drawn = BADGES[Math.floor(r() * BADGES.length)];
  return { rarity: o.rarity, total, items, badge: pick ? BADGES[pick.lucky] : drawn, seed: hex(seed) };
}

/** An exact-amount gift: no rarity roll, the full tier value in the sign's stocks. */
export function drawExact(seed: Uint8Array, sign: Sign, tier: Tier, pick?: Pick | null): Pull {
  const r = stream(seed);
  const pool = pick?.basket.length ? pick.basket : poolFor(sign);
  const a = pool[Math.floor(r() * pool.length)];
  let b = pool[Math.floor(r() * pool.length)];
  if (b === a) b = pool[(pool.indexOf(a) + 1) % pool.length];
  const first = cents(tier * 0.6);
  const drawn = BADGES[Math.floor(r() * BADGES.length)];
  const items = a === b ? [{ ticker: a, usd: tier }] : [{ ticker: a, usd: first }, { ticker: b, usd: cents(tier - first) }];
  return { rarity: "Common", total: tier, items, badge: pick ? BADGES[pick.lucky] : drawn, seed: hex(seed) };
}

export const CASH_OUT_FEE = 0.01;
export const cashOutValue = (usd: number) => cents(usd * (1 - CASH_OUT_FEE));

/** Quiet metallics: silver, steel, amethyst, champagne. */
export const RARITY_COLOR: Record<Rarity, string> = {
  Common: "#BDBCC4",
  Rare: "#8FB8DE",
  Epic: "#B9A0E6",
  Legend: "#E9C47A",
};

/** Every stock any sign's pool can draw. */
export const ALL_TICKERS = [...new Set(Object.values(SIGN_CARD).flatMap((c) => [...c.tickers, ...CORE]))].map((t) => `${t}x`).sort();

/** Demo share prices (USD), fixed so test-token amounts are stable. Not live market data. */
export const DEMO_PRICE: Record<string, number> = {
  AAPLx: 250, ABNBx: 140, AMDx: 160, AMZNx: 220, BKNGx: 5000, "BRK.Bx": 480, COINx: 300, COSTx: 950,
  CRWDx: 400, DISx: 115, GLDx: 270, GOOGLx: 190, HDx: 400, JNJx: 160, JPMx: 250, KOx: 70,
  LULUx: 330, METAx: 640, MSFTx: 440, MSTRx: 350, NFLXx: 950, NKEx: 75, NVDAx: 137.3, ORCLx: 180,
  PGx: 170, PLTRx: 75, QQQx: 520, RBLXx: 60, RKLBx: 25, SBUXx: 100, SPOTx: 600, SPYx: 728,
  TSLAx: 411, UBERx: 75, Vx: 340, XOMx: 115,
};

/** Token amount (6 decimals) for a dollar value of a stock, at the demo price. */
export const tokenAmount = (ticker: string, usd: number) => Math.max(1, Math.round((usd / (DEMO_PRICE[ticker] ?? 100)) * 1e6));
