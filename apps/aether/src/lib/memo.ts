// The memo on an Aether payment says what it bought. Shared by the app, the
// Verify page and the payout server, so all three read it the same way.
//   aether:pack:<Sign>:<tier>:<12 hex>[:<lucky 1–9>:<ticker,ticker,ticker>]
//   aether:gift:<Sign>:<tier>:<sealed|exact>:<12 hex>[:<lucky>:<tickers>]
import type { Sign } from "@kissmet/engine";
import { SIGN_CARD } from "./card2027";
import { TIERS, type Tier } from "./gacha";
import { pickTag, readPick, type Pick } from "./basket";

export type Memo =
  | { kind: "pack"; sign: Sign; tier: Tier; pick: Pick | null }
  | { kind: "gift"; sign: Sign; tier: Tier; gift: "sealed" | "exact"; pick: Pick | null };

const SIGNS = Object.keys(SIGN_CARD) as Sign[];
const isSign = (s: string): s is Sign => (SIGNS as string[]).includes(s);
const isTier = (n: number): n is Tier => (TIERS as readonly number[]).includes(n);

const PACK = /^aether:pack:([A-Za-z]+):(\d+):[0-9a-f]{12}(?::([1-9]):([A-Za-z.,]{1,40}))?$/;
const GIFT = /^aether:gift:([A-Za-z]+):(\d+):(sealed|exact):[0-9a-f]{12}(?::([1-9]):([A-Za-z.,]{1,40}))?$/;

/** Reads a memo. A basket that isn't 1–3 stocks from the sign's family makes the whole memo invalid. */
export function parseMemo(m: string): Memo | null {
  const pack = PACK.exec(m);
  if (pack) {
    const tier = Number(pack[2]);
    if (!isSign(pack[1]) || !isTier(tier)) return null;
    const pick = pack[3] ? readPick(pack[1], pack[3], pack[4]) : null;
    return pack[3] && !pick ? null : { kind: "pack", sign: pack[1], tier, pick };
  }
  const gift = GIFT.exec(m);
  if (gift) {
    const tier = Number(gift[2]);
    if (!isSign(gift[1]) || !isTier(tier)) return null;
    const pick = gift[4] ? readPick(gift[1], gift[4], gift[5]) : null;
    return gift[4] && !pick ? null : { kind: "gift", sign: gift[1], tier, gift: gift[3] as "sealed" | "exact", pick };
  }
  return null;
}

export const packMemo = (sign: Sign, tier: Tier, nonce: string, pick: Pick | null) => `aether:pack:${sign}:${tier}:${nonce}${pickTag(pick)}`;
export const giftMemo = (sign: Sign, tier: Tier, kind: "sealed" | "exact", nonce: string, pick: Pick | null) => `aether:gift:${sign}:${tier}:${kind}:${nonce}${pickTag(pick)}`;
