// Pure checks for a claim: what was paid, what it buys, and who gets it. No network here.
import type { Sign } from "@kissmet/engine";
import { SIGN_CARD } from "../../aether/src/lib/card2027";
import { BADGES, drawExact, drawPull, seedFrom, tokenAmount, TIERS, type Pull, type Tier } from "../../aether/src/lib/gacha";
import { b58decode } from "../../aether/src/lib/solana";

/** Same price the app charges: $1 = 0.01 devnet SOL. */
export const LAMPORTS_PER_USD = 10_000_000;

export type Memo =
  | { kind: "pack"; sign: Sign; tier: Tier }
  | { kind: "gift"; sign: Sign; tier: Tier; gift: "sealed" | "exact" };

const SIGNS = Object.keys(SIGN_CARD) as Sign[];
const isSign = (s: string): s is Sign => (SIGNS as string[]).includes(s);
const isTier = (n: number): n is Tier => (TIERS as readonly number[]).includes(n);

/** Reads an Aether memo. The sign and pack size come from here, never from the request. */
export function parseMemo(m: string): Memo | null {
  const pack = /^aether:pack:([A-Za-z]+):(\d+):[0-9a-f]{12}$/.exec(m);
  if (pack) {
    const tier = Number(pack[2]);
    return isSign(pack[1]) && isTier(tier) ? { kind: "pack", sign: pack[1], tier } : null;
  }
  const gift = /^aether:gift:([A-Za-z]+):(\d+):(sealed|exact):[0-9a-f]{12}$/.exec(m);
  if (gift) {
    const tier = Number(gift[2]);
    return isSign(gift[1]) && isTier(tier) ? { kind: "gift", sign: gift[1], tier, gift: gift[3] as "sealed" | "exact" } : null;
  }
  return null;
}

/** The bits of a jsonParsed getTransaction result we read. */
export interface ParsedTx {
  meta: { err: unknown } | null;
  transaction: { message: { instructions: { program?: string; parsed?: unknown }[] } };
}

export type Paid = { ok: true; payer: string; lamports: number; memo: string; what: Memo } | { ok: false; reason: string };

/** Was this a confirmed payment of the full pack price to the treasury, with an Aether memo? */
export function readPayment(tx: ParsedTx | null, treasury: string): Paid {
  if (!tx) return { ok: false, reason: "That payment isn't on devnet yet. Wait a few seconds and try again." };
  if (tx.meta?.err) return { ok: false, reason: "That payment failed on chain." };
  const ins = tx.transaction.message.instructions;
  const memo = ins.find((i) => i.program === "spl-memo" && typeof i.parsed === "string")?.parsed as string | undefined;
  const what = memo ? parseMemo(memo) : null;
  if (!memo || !what) return { ok: false, reason: "That isn't an Aether pack payment." };
  const transfers = ins
    .filter((i) => i.program === "system" && (i.parsed as { type?: string })?.type === "transfer")
    .map((i) => (i.parsed as { info: { source: string; destination: string; lamports: number } }).info)
    .filter((t) => t.destination === treasury);
  if (!transfers.length) return { ok: false, reason: "That payment didn't go to the Aether treasury." };
  const lamports = transfers.reduce((s, t) => s + t.lamports, 0);
  if (lamports < what.tier * LAMPORTS_PER_USD) return { ok: false, reason: "It paid less than the pack price." };
  return { ok: true, payer: transfers[0].source, lamports, memo, what };
}

/** The same pull the app showed: it is worked out from the payment signature. */
export function pullFor(sig: string, what: Memo): Pull {
  const seed = seedFrom(b58decode(sig), what.sign, what.tier);
  return what.kind === "gift" && what.gift === "exact" ? drawExact(seed, what.sign, what.tier) : drawPull(seed, what.sign, what.tier);
}

export interface Mints { stocks: Record<string, string>; badges: Record<string, string> }
export interface Line { mint: string; symbol: string; amount: bigint; decimals: number }

/** What to mint: each stock at the demo price (6 decimals), plus 1 soulbound tarot badge. */
export function payoutLines(pull: Pull, mints: Mints): Line[] {
  const lines: Line[] = pull.items.map((it) => {
    const mint = mints.stocks[it.ticker];
    if (!mint) throw new Error(`No test mint for ${it.ticker}`);
    return { mint, symbol: it.ticker, amount: BigInt(tokenAmount(it.ticker, it.usd)), decimals: 6 };
  });
  const badge = mints.badges[pull.badge];
  if (badge) lines.push({ mint: badge, symbol: pull.badge, amount: 1n, decimals: 0 });
  return lines;
}


/** A Solana signature is 64 bytes in base58. */
export function isSig(s: unknown): s is string {
  if (typeof s !== "string" || s.length < 80 || s.length > 90) return false;
  try { return b58decode(s).length === 64; } catch { return false; }
}
